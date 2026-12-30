# EdgeKit shared contract (Person 1 <-> Person 2)

Agreed between the engine (`edgekit/`, Person 1) and the demo app + HQ (`src/`, Person 2).
Do not add, rename or remove data fields without telling the other side.

## Exports from `edgekit/index.js`

```jsx
<EdgeSyncProvider nodeId="Node-A" enabled={true}>…</EdgeSyncProvider>

const {
  records,                             // Task[]
  create,                              // async ({ title, status, priority }) => Task
  update,                              // async (id, patch) => void, changed fields only
  status,                              // NodeStatus, for this node
  setOnline,                           // (boolean) => void, simulated, this node only
} = useEdgeSync("tasks");

const {
  nodes,                               // NodeReport[]
  receipts,                            // Receipt[], newest first
  events,                              // SyncEvent[], newest first
  commands,                            // Command[], newest first
  sendCommand,                         // (target, type, value) => void
  reset,                               // () => Promise<void>, clears demo data
} = useControlPlane();

// The same engine without React. The hook wraps this. Used by the chaos demo.
const node = createEdgeNode({ nodeId, collection, namespace });
// node.create, node.update, node.setOnline, node.getState(), node.subscribe(fn), node.destroy()
// getState() => { records, status, receipts }
```

## Data shapes

```js
// Agreed with Person 1. Do not add, rename or remove fields.
Task = {
  id: "task-1",
  title: "Fix server rack",
  status: "In Progress",               // "To Do" | "In Progress" | "Done"
  priority: "P0",                      // "P0" | "P1" | "P2"
  updatedAt: 1735560000000,            // epoch ms
  updatedBy: "Node-A"                  // nodeId
}

Op = {                                 // one queued edit
  opId, nodeId, seq, collection, recordId,
  kind,                                // "create" | "update"
  patch,                               // changed fields only
  base,                                // those fields' values before the edit
  priority,                            // copied from the task when the edit is made
  ts
}

NodeStatus = {
  nodeId, enabled, online,
  pending: Op[],                       // in the order they will be sent
  lastSyncAt,
  paused, lowBandwidth, banner,        // banner: string | null
  stats: { fullBytes, deltaBytes }     // JSON payload bytes actually sent
}

NodeReport = {                         // what HQ last heard from a node
  nodeId, online, lastSeen, pendingCount,
  paused, lowBandwidth, stats
}

Receipt = {
  id, ts, collection, recordId, recordLabel,
  type,                                // "clean-merge" | "same-field"
  fields: [{
    field, oldValue,
    current:  { value, nodeId, ts },
    incoming: { value, nodeId, ts },
    mergedValue, winnerNodeId          // winnerNodeId only for "same-field"
  }]
}

SyncEvent = { id, ts, nodeId, opId, recordId, recordLabel, priority, fullBytes, deltaBytes }

Command = {
  id, target,                          // "all" or a nodeId
  type,                                // "banner" | "lowBandwidth" | "pauseWrites"
  value, issuedAt,
  ackedBy                              // { [nodeId]: epoch ms }
}
```

## Behaviour both sides rely on

- Node identity comes from the URL (`/board?node=Node-A`). Tabs of one browser share localStorage and IndexedDB, so every stored key must include the node ID.
- The online/offline choice survives a refresh, per node.
- An offline node sends HQ nothing. HQ keeps the last report and shows its age. It learns about queued edits only when the node reconnects. The one exception is a single final report with `online: false`, sent just before the node disconnects ("going offline").
- **Presence (ping / reply).** Do not rely on a node's own timer: Chrome throttles timers in covered and background windows, so heartbeats stop. Instead `useControlPlane()` sends a ping over the namespace's BroadcastChannel (`{ type: "ping" }`, channel `edgekit:<namespace>`) on mount and every 2 s. A node that is online and enabled replies at once by saving a fresh NodeReport (`lastSeen = Date.now()`). A node that is simulated offline, unplugged or closed does not reply. Message handlers are not throttled the way timers are.
- **Reports are stored one key per node** (`<namespace>:report:<nodeId>`), never inside a shared blob, because two nodes answering the same ping at the same instant would overwrite each other's update.
- HQ derives three states from the last NodeReport: **Online** (`online: true` and `lastSeen` within 6 s), **Offline** (`online: false`: the node said it went offline) and **Not responding** (`online: true` but no reply for over 6 s, e.g. a closed window). HQ never shows a live pending count for an Offline or Not responding node.
- Priority order: an edit takes its task's priority. If the edit changes the priority, it uses the new one. Send P0, then P1, then P2. Edits to the same record keep their original order, and a record's create always goes before its updates, even if that means promoting the create.
- Merging: different fields both survive. For the same field, the newer `ts` wins and a tie goes to the higher nodeId. The losing value is always kept in a receipt. A task has only one `updatedAt`, which is not enough to merge by field, so the engine keeps a time and node per field in its own storage, outside the Task record.
- `enabled={false}` bypasses the engine: writes go straight to the shared store, and offline writes reject with `error.code === "OFFLINE"`. Nothing is queued or saved locally.
- Low bandwidth: only P0 edits are sent; P1 and P2 wait until it is turned off. Pause writes: the node becomes read-only.
- Commands reach online nodes at once and offline nodes when they reconnect. Each node then adds itself to `ackedBy`.
- New task IDs must be unique across offline nodes. Seeded tasks use `task-1`, `task-2` and so on. Tasks created later use `task-` plus a random ID, because two offline nodes counting upwards would both create the same `task-5`.
