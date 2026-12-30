// Server-side merge for the mock engine. This is the part a real engine replaces.
//
// The server keeps, per record, a time and node for every field ("meta"), because a Task
// only has one updatedAt. An op's field is "concurrent" when someone else changed it on the
// server after this node last saw that record ("seen").
import { uid, now } from "./store.js";

const FIELDS = ["title", "status", "priority"];

// Higher ts wins; a tie goes to the higher nodeId.
export function incomingWins(incoming, current) {
  if (incoming.ts !== current.ts) return incoming.ts > current.ts;
  return incoming.nodeId > current.nodeId;
}

export function applyOp(server, op, seenForRecord = {}) {
  const id = op.recordId;
  const metas = (server.meta[id] ||= {});
  let rec = server.records[id];
  let receipt = null;

  if (op.kind === "create") {
    if (!rec) {
      rec = { id, ...op.patch, updatedAt: op.ts, updatedBy: op.nodeId };
      server.records[id] = rec;
      for (const f of Object.keys(op.patch)) metas[f] = { ts: op.ts, nodeId: op.nodeId, prev: null };
    }
    return { record: rec, receipt };
  }

  if (!rec) return { record: null, receipt }; // update for an unknown record: nothing to do

  const clashes = [];
  const changedHere = [];
  for (const f of Object.keys(op.patch)) {
    const m = metas[f];
    const cur = rec[f];
    const concurrent = m && m.nodeId !== op.nodeId && m.ts > (seenForRecord[f] || 0);
    if (concurrent && cur !== op.patch[f]) {
      const current = { value: cur, nodeId: m.nodeId, ts: m.ts };
      const incoming = { value: op.patch[f], nodeId: op.nodeId, ts: op.ts };
      const wins = incomingWins(incoming, current);
      clashes.push({
        field: f,
        oldValue: op.base?.[f],
        current,
        incoming,
        mergedValue: wins ? incoming.value : current.value,
        winnerNodeId: wins ? incoming.nodeId : current.nodeId,
      });
      if (wins) {
        metas[f] = { ts: op.ts, nodeId: op.nodeId, prev: cur };
        rec[f] = op.patch[f];
      }
    } else {
      changedHere.push({ field: f, before: m, cur });
      metas[f] = { ts: op.ts, nodeId: op.nodeId, prev: cur };
      rec[f] = op.patch[f];
    }
  }

  // Fields this op did not touch, but someone else changed since this node last saw the record.
  const otherChanges = FIELDS.filter(
    (f) => !(f in op.patch) && metas[f] && metas[f].nodeId !== op.nodeId && metas[f].ts > (seenForRecord[f] || 0)
  );

  if (clashes.length) {
    receipt = makeReceipt(op, rec, "same-field", clashes);
  } else if (otherChanges.length) {
    const fields = [];
    for (const c of changedHere) {
      fields.push({
        field: c.field,
        oldValue: op.base?.[c.field],
        current: { value: op.base?.[c.field], nodeId: c.before?.nodeId ?? "HQ", ts: c.before?.ts ?? 0 },
        incoming: { value: op.patch[c.field], nodeId: op.nodeId, ts: op.ts },
        mergedValue: op.patch[c.field],
      });
    }
    for (const f of otherChanges) {
      fields.push({
        field: f,
        oldValue: metas[f].prev,
        current: { value: rec[f], nodeId: metas[f].nodeId, ts: metas[f].ts },
        incoming: { value: metas[f].prev, nodeId: op.nodeId, ts: op.ts },
        mergedValue: rec[f],
      });
    }
    receipt = makeReceipt(op, rec, "clean-merge", fields);
  }

  // One updatedAt per task: the newest field change.
  let newest = null;
  for (const f of FIELDS) if (metas[f] && (!newest || metas[f].ts >= newest.ts)) newest = metas[f];
  if (newest) {
    rec.updatedAt = newest.ts;
    rec.updatedBy = newest.nodeId;
  }
  return { record: rec, receipt };
}

function makeReceipt(op, rec, type, fields) {
  return { id: uid("rcpt"), ts: now(), collection: op.collection, recordId: op.recordId, recordLabel: rec.title, type, fields };
}

// The ts of every field on a record, so a node can remember what it has seen.
export function metaTimes(metas = {}) {
  const out = {};
  for (const [f, m] of Object.entries(metas)) out[f] = m.ts;
  return out;
}

// Order edits will be sent: P0 -> P1 -> P2; same-record edits keep their order; a create goes first.
const RANK = { P0: 0, P1: 1, P2: 2 };
export function sendOrder(pending) {
  const bySeq = [...pending].sort((a, b) => a.seq - b.seq);
  const ranked = [...bySeq].sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.seq - b.seq);
  const out = [];
  const done = new Set();
  const emitOp = (op) => {
    if (done.has(op.opId)) return;
    for (const earlier of bySeq) {
      if (earlier.seq >= op.seq) break;
      if (earlier.recordId === op.recordId) emitOp(earlier); // earlier edits of the same record go first
    }
    done.add(op.opId);
    out.push(op);
  };
  ranked.forEach(emitOp);
  return out;
}
