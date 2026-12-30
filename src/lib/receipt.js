import { fieldLabel, nodeLabel } from "./format.js";

const q = (v) => `"${v}"`;

// Plain sentences for a conflict receipt, one per field (or one for a clean merge).
export function describeReceipt(r) {
  if (r.type === "same-field") {
    return r.fields.map((f) => {
      const loser = f.winnerNodeId === f.incoming.nodeId ? f.current : f.incoming;
      const winner = f.winnerNodeId === f.incoming.nodeId ? f.incoming : f.current;
      const why = f.current.ts === f.incoming.ts
        ? `Both edits had the same time, so the higher node name (${nodeLabel(winner.nodeId)}) won`
        : `${nodeLabel(winner.nodeId)}'s edit was newer, so it was kept`;
      return `Both nodes changed ${fieldLabel(f.field)}. ${why}. ${nodeLabel(loser.nodeId)}'s value (${q(loser.value)}) is saved here.`;
    });
  }
  // clean merge: say who changed what, from the data itself
  const parts = r.fields.map((f) => {
    const incomingChanged = f.incoming.value !== f.oldValue;
    const who = incomingChanged ? f.incoming.nodeId : f.current.nodeId;
    return `${nodeLabel(who)} changed ${fieldLabel(f.field)}`;
  });
  return [`${parts.join(". ")}. They touched different fields, so both changes were kept.`];
}

export function receiptNodes(r) {
  const ids = new Set();
  r.fields.forEach((f) => { ids.add(f.current.nodeId); ids.add(f.incoming.nodeId); });
  return [...ids];
}

// Side-by-side view of a receipt: Old, each node's value, and the value that was kept.
export function receiptView(r) {
  const same = r.type === "same-field";
  const nodes = new Set();
  r.fields.forEach((f) => {
    nodes.add(f.incoming.nodeId);
    if (same || f.current.value !== f.oldValue) nodes.add(f.current.nodeId);
  });
  const cols = [...nodes].sort();
  const rows = r.fields.map((f) => {
    const cells = cols.map((n) => {
      let value = f.oldValue, changed = false;
      if (n === f.incoming.nodeId && (same || f.incoming.value !== f.oldValue)) { value = f.incoming.value; changed = true; }
      else if (n === f.current.nodeId && (same || f.current.value !== f.oldValue)) { value = f.current.value; changed = true; }
      const kept = changed && value === f.mergedValue && (!same || n === f.winnerNodeId);
      return { node: n, value, changed, kept };
    });
    return { field: f.field, old: f.oldValue, cells, kept: f.mergedValue };
  });
  return { cols, rows };
}
