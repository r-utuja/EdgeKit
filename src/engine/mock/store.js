// Storage + cross-tab messaging for the mock engine.
// Everything lives in localStorage under "<namespace>:...". Every per-node key includes the node ID.

export const DEFAULT_NAMESPACE = "edgekit-demo";

export function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}
export function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// Timestamps that never repeat inside one tab, so "later" is always well defined.
let lastTs = 0;
export function now() {
  lastTs = Math.max(Date.now(), lastTs + 1);
  return lastTs;
}

export function uid(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function jsonBytes(value) {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

// ---- messaging: same tab (direct call) + other tabs (BroadcastChannel) ----
const buses = new Map(); // namespace -> { channel, listeners }

function getBus(ns) {
  let bus = buses.get(ns);
  if (!bus) {
    bus = { listeners: new Set(), channel: null };
    if (typeof BroadcastChannel !== "undefined") {
      bus.channel = new BroadcastChannel(`edgekit:${ns}`);
      bus.channel.onmessage = (e) => bus.listeners.forEach((fn) => fn(e.data));
    }
    // A BroadcastChannel message can arrive before another tab's localStorage write is visible here.
    // The "storage" event fires once the new value can be read, so pull again on it.
    if (typeof window !== "undefined") {
      bus.onStorage = (e) => {
        if (!e.key) return;
        // Only the shared server and reports matter. A node's own local copy must not wake the others.
        const type = e.key === serverKey(ns) ? "data" : e.key.startsWith(`${ns}:report:`) ? "report" : null;
        if (!type) return;
        bus.listeners.forEach((fn) => fn({ type, fromStorage: true }));
      };
      window.addEventListener("storage", bus.onStorage);
    }
    buses.set(ns, bus);
  }
  return bus;
}

export function listen(ns, fn) {
  const bus = getBus(ns);
  bus.listeners.add(fn);
  return () => {
    bus.listeners.delete(fn);
    if (bus.listeners.size === 0 && bus.channel) {
      bus.channel.close();
    }
    if (bus.listeners.size === 0) {
      if (bus.onStorage) window.removeEventListener("storage", bus.onStorage);
      buses.delete(ns);
    }
  };
}

// type: "data" (records, commands, receipts changed) | "report" (a node reported to HQ) | "ping" (HQ asks nodes to report) | "reset"
export function emit(ns, type) {
  const bus = getBus(ns);
  const msg = { type };
  bus.channel?.postMessage(msg);
  queueMicrotask(() => bus.listeners.forEach((fn) => fn(msg)));
}

// ---- node reports: one key per node ----
// Two nodes answering a ping at the same instant must not overwrite each other, so a report is
// never stored inside the shared server blob.
const reportKey = (ns, nodeId) => `${ns}:report:${nodeId}`;
export function writeReport(ns, report) {
  writeJSON(reportKey(ns, report.nodeId), report);
  emit(ns, "report");
}
export function readReports(ns) {
  const out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(`${ns}:report:`)) {
      const r = readJSON(k, null);
      if (r) out.push(r);
    }
  }
  return out;
}

// ---- the shared "server" ----
const serverKey = (ns) => `${ns}:server`;

function emptyServer() {
  return { seeded: false, records: {}, meta: {}, receipts: [], events: [], commands: [] };
}

export function loadServer(ns, seed) {
  const s = readJSON(serverKey(ns), null) || emptyServer();
  if (seed && !s.seeded) {
    for (const t of seed) s.records[t.id] = { ...t };
    s.seeded = true;
    writeJSON(serverKey(ns), s);
  }
  return s;
}

export function saveServer(ns, s, type = "data") {
  writeJSON(serverKey(ns), s);
  emit(ns, type);
}

// Clears all demo data for a namespace. Online/offline preferences are kept.
export function resetNamespace(ns) {
  const doomed = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(`${ns}:`) && !k.includes(":pref:")) doomed.push(k);
  }
  doomed.forEach((k) => localStorage.removeItem(k));
  emit(ns, "reset");
}

// Removes everything in a namespace (used by the chaos demo cleanup).
export function destroyNamespace(ns) {
  const doomed = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(`${ns}:`)) doomed.push(k);
  }
  doomed.forEach((k) => localStorage.removeItem(k));
}
