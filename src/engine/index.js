// The ONLY file the UI imports the engine from.
// To use Person 1's real engine, replace the two lines below with:
//   export { EdgeSyncProvider, useEdgeSync, useControlPlane, createEdgeNode } from "../../edgekit/index.js";
//   export const isMockEngine = false;
// (and see docs/DEMO.md for the small helpers the real engine must also provide).
export * from "./mock/index.js";
export const isMockEngine = true;
