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
