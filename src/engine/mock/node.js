// createEdgeNode: the mock engine without React. A node keeps a local copy of the tasks, queues
// edits while offline (or while paused by low bandwidth) and sends them to the shared "server".
import { SEED_TASKS } from "../../seed.js";
import { applyOp, metaTimes, sendOrder } from "./merge.js";
import {
  DEFAULT_NAMESPACE, readJSON, writeJSON, now, uid, sleep, jsonBytes,
  listen, loadServer, saveServer, writeReport,
} from "./store.js";

const FIELDS = ["title", "status", "priority"];

function engineError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

export function createEdgeNode({
  nodeId,
  collection = "tasks",
  namespace = DEFAULT_NAMESPACE,
  enabled = true,
  seed = SEED_TASKS,
  sendDelayMs = 350, // simulated time to send one edit, so it is visible on screen
}) {
  const ns = namespace;
  const localKey = `${ns}:node:${nodeId}:${collection}`;
  const onlineKey = `${ns}:pref:${nodeId}:online`;
  const listeners = new Set();
  let destroyed = false;
  let flushing = false;
  let online = readJSON(onlineKey, true);
  let snapshot = null;

  // ---------- local state (engine path) ----------
  const freshLocal = () => ({
    records: Object.fromEntries(seed.map((t) => [t.id, { ...t }])),
    pending: [], seq: 0, lastSyncAt: null,
    banner: null, paused: false, lowBandwidth: false,
    seen: {}, receipts: [], stats: { fullBytes: 0, deltaBytes: 0 },
  });
  let local = enabled ? readJSON(localKey, null) || freshLocal() : freshLocal();

  // ---------- direct state (enabled=false: no engine, nothing stored on this device) ----------
  let direct = [];

  const persist = () => { if (enabled) writeJSON(localKey, local); };

  function build() {
    if (!enabled) {
      return {
        records: direct,
        status: {
          nodeId, enabled: false, online, pending: [], lastSyncAt: null,
          paused: false, lowBandwidth: false, banner: null, stats: { fullBytes: 0, deltaBytes: 0 },
        },
        receipts: [],
      };
    }
    return {
      records: Object.values(local.records),
      status: {
        nodeId, enabled: true, online,
        pending: sendOrder(local.pending),
        lastSyncAt: local.lastSyncAt,
        paused: local.paused, lowBandwidth: local.lowBandwidth, banner: local.banner,
        stats: { ...local.stats },
      },
      receipts: local.receipts,
    };
  }
  function notify() {
    snapshot = build();
    listeners.forEach((fn) => fn(snapshot));
  }

  // ---------- reporting to HQ ----------
  function report(over = {}) {
    return {
      nodeId, online, lastSeen: Date.now(), pendingCount: local.pending.length,
      paused: local.paused, lowBandwidth: local.lowBandwidth, stats: { ...local.stats }, ...over,
    };
  }
  function sendReport(over) {
    writeReport(ns, report(over));
  }

  // ---------- pulling from the server ----------
  function pull() {
    if (destroyed) return;
    if (!enabled) {
      if (online) direct = Object.values(loadServer(ns, seed).records).map((r) => ({ ...r }));
      notify();
      return;
    }
    if (!online) return;
    const s = loadServer(ns, seed);
    const busy = new Set(local.pending.map((o) => o.recordId));
    for (const [id, rec] of Object.entries(s.records)) {
      if (busy.has(id)) continue; // keep our own unsent edits on top
      local.records[id] = { ...rec };
      local.seen[id] = metaTimes(s.meta[id]);
    }
    local.receipts = s.receipts.filter((r) => r.fields.some((f) => f.current.nodeId === nodeId || f.incoming.nodeId === nodeId));
    if (applyCommands(s)) saveServer(ns, s, "data");
    local.lastSyncAt = Date.now();
    persist();
    notify();
  }

  // Commands from HQ: apply the ones we have not acknowledged yet, oldest first.
  function applyCommands(s) {
    let changed = false;
    const mine = s.commands.filter((c) => c.target === "all" || c.target === nodeId)
      .sort((a, b) => a.issuedAt - b.issuedAt);
    for (const c of mine) {
      if (c.ackedBy[nodeId]) continue;
      if (c.type === "banner") local.banner = c.value ? String(c.value) : null;
      if (c.type === "lowBandwidth") local.lowBandwidth = !!c.value;
      if (c.type === "pauseWrites") local.paused = !!c.value;
      c.ackedBy[nodeId] = Date.now();
      changed = true;
    }
    return changed;
  }

  // ---------- sending ----------
  const canSend = () => enabled && online && !destroyed;

  // In low bandwidth only P0 edits go, plus earlier edits of the same record they depend on.
  function nextOp() {
    const ordered = sendOrder(local.pending);
    if (!local.lowBandwidth) return ordered[0];
    return ordered.find((op) => op.priority === "P0" || ordered.some((o) => o.recordId === op.recordId && o.seq > op.seq && o.priority === "P0"));
  }

  async function flush() {
    if (flushing || !canSend()) return;
    flushing = true;
    try {
      while (canSend() && nextOp()) {
        await sleep(sendDelayMs);
        if (!canSend()) break;
        const op = nextOp();
        if (op) sendOp(op);
      }
    } finally {
      flushing = false;
    }
    if (canSend()) {
      pull();
      if (nextOp()) flush();
    }
  }

  function sendOp(op) {
    const s = loadServer(ns, seed);
    const { record, receipt } = applyOp(s, op, local.seen[op.recordId]);
    if (receipt) s.receipts.unshift(receipt);
    const fullBytes = jsonBytes(record || op.patch);
    const deltaBytes = jsonBytes({ id: op.recordId, patch: op.patch });
    s.events.unshift({
      id: uid("evt"), ts: Date.now(), nodeId, opId: op.opId, recordId: op.recordId,
      recordLabel: record?.title ?? op.recordId, priority: op.priority, fullBytes, deltaBytes,
    });
    s.events.length = Math.min(s.events.length, 100);
    s.receipts.length = Math.min(s.receipts.length, 100);

    local.pending = local.pending.filter((o) => o.opId !== op.opId);
    local.stats.fullBytes += fullBytes;
    local.stats.deltaBytes += deltaBytes;
    local.lastSyncAt = Date.now();
    if (record) {
      local.seen[op.recordId] = metaTimes(s.meta[op.recordId]);
      local.records[op.recordId] = overlay({ ...record }, op.recordId);
    }
    saveServer(ns, s, "data");
    sendReport();
    persist();
    notify();
  }

  // Our own unsent edits to a record, applied on top of a base copy.
  function overlay(rec, recordId) {
    for (const o of [...local.pending].sort((a, b) => a.seq - b.seq)) {
      if (o.recordId === recordId) Object.assign(rec, o.patch, { updatedAt: o.ts, updatedBy: nodeId });
    }
    return rec;
  }

  // ---------- public API ----------
  async function create({ title, status = "To Do", priority = "P1" }) {
    if (!enabled) {
      if (!online) throw engineError("OFFLINE", "You are offline.");
      const s = loadServer(ns, seed);
      const task = { id: uid("task"), title, status, priority, updatedAt: Date.now(), updatedBy: nodeId };
      s.records[task.id] = task;
      saveServer(ns, s, "data");
      return task;
    }
    if (local.paused) throw engineError("PAUSED", "HQ has paused writes on this node.");
    const ts = now();
    const task = { id: uid("task"), title, status, priority, updatedAt: ts, updatedBy: nodeId };
    local.records[task.id] = task;
    local.pending.push({
      opId: uid("op"), nodeId, seq: ++local.seq, collection, recordId: task.id, kind: "create",
      patch: { title, status, priority }, base: {}, priority, ts,
    });
    persist();
    notify();
    flush();
    return task;
  }

  async function update(id, patch) {
    if (!enabled) {
      if (!online) throw engineError("OFFLINE", "You are offline.");
      const s = loadServer(ns, seed);
      if (!s.records[id]) throw engineError("NOT_FOUND", "Task not found.");
      Object.assign(s.records[id], patch, { updatedAt: Date.now(), updatedBy: nodeId });
      saveServer(ns, s, "data");
      return;
    }
    if (local.paused) throw engineError("PAUSED", "HQ has paused writes on this node.");
    const rec = local.records[id];
    if (!rec) throw engineError("NOT_FOUND", "Task not found.");
    const changed = FIELDS.filter((f) => f in patch && patch[f] !== rec[f]);
    if (!changed.length) return;
    const ts = now();
    const op = {
      opId: uid("op"), nodeId, seq: ++local.seq, collection, recordId: id, kind: "update",
      patch: Object.fromEntries(changed.map((f) => [f, patch[f]])),
      base: Object.fromEntries(changed.map((f) => [f, rec[f]])),
      priority: changed.includes("priority") ? patch.priority : rec.priority,
      ts,
    };
    Object.assign(rec, op.patch, { updatedAt: ts, updatedBy: nodeId });
    local.pending.push(op);
    persist();
    notify();
    flush();
  }

  function setOnline(value) {
    value = !!value;
    if (value === online || destroyed) return;
    if (enabled && !value) sendReport({ online: false }); // last word before the link drops
    online = value;
    writeJSON(onlineKey, online);
    if (enabled && online) sendReport();
    pull();
    notify();
    if (online) flush();
  }

  const getState = () => snapshot || (snapshot = build());
  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  // ---------- start up ----------
  const unlisten = listen(ns, (msg) => {
    if (destroyed || msg.type === "report") return;
    // HQ asks "who is there?". Only a node that is really online answers, and it answers at once.
    // This is a message, not a timer, so a covered or background window still replies on time.
    if (msg.type === "ping") {
      if (enabled && online) sendReport();
      return;
    }
    if (msg.type === "reset") {
      local = freshLocal();
      direct = [];
      snapshot = null;
      persist();
      if (online) { if (enabled) sendReport(); pull(); }
      notify();
      return;
    }
    pull();
    flush();
  });
  if (online) {
    if (enabled) sendReport();
    pull();
    flush();
  } else {
    notify();
  }

  return {
    nodeId, create, update, setOnline, getState, subscribe,
    destroy() {
      destroyed = true;
      unlisten();
      listeners.clear();
    },
  };
}
