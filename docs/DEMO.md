# EdgeKit demo: two-minute script

Set up before the call: `npm install`, `npm run dev`, open `http://localhost:5173/`, press
**Open Node A**, **Open Node B** and **Open HQ**. Put the two boards side by side and HQ where everyone can see it.
Press **Reset demo data** in HQ for a clean start. (Allow pop-ups for the page if the buttons open nothing.)

## Script

**0:00 The problem (Node A, Unplugged).**
On Node A flip **EdgeKit** to *Unplugged*, then flip **Network (simulated)** to *Offline*.
Edit "Fix server rack", press **Save**. A red error appears and the typed text stays on screen.
Refresh: the edit is gone and the board is empty. *"Without EdgeKit, offline means lost work."*

**0:30 The fix (Node A, Plugged in).**
Flip **EdgeKit** back to *Plugged in* (still offline). Edit the same task and press **Save**. It saves at once, the card says
*Waiting to sync*, and the edit shows in the **Waiting to sync** list. Refresh: it is still there.

**0:50 Offline on both, a real conflict.**
Take Node B offline too. Change the **status** of "Update gateway firmware" on A (to *In Progress*), then on B (to *Done*).
On A also change the title of "Fix server rack"; on B change its status. HQ shows both nodes as *Offline: last reported 0 waiting, N s ago*, never a live count.

**1:10 Reconnect.**
Switch both to *Online*. Edits leave the waiting lists in priority order. In HQ **Conflict receipts**:
*"Both nodes changed Status. Node B's edit was newer, so it was kept. Node A's value is saved here."* and a *Clean merge* for the two different fields.
Both boards now show identical tasks. **Data saved** shows the JSON payload saved by sending only changes.

**1:35 Central control.**
In HQ pick **Node A**, put Node A offline, send the banner "Fire drill at 3 pm". It shows *Node A: Pending*. Bring Node A online: *Applied*, and the banner appears on the board.
Optionally turn on **Low bandwidth** (only P0 edits go) or **Pause writes** (board becomes read-only).

**1:50 Proof.**
Press **Run chaos demo** in HQ. A timeline of about 17 s runs two real nodes through offline edits, a clash and a priority test, and ends with five checks computed from real state. It never touches the live boards.

## Swapping in the real engine (one file)

Everything in the UI imports the engine from `src/engine/index.js`. To use Person 1's engine, replace that file's contents with:

```js
export { EdgeSyncProvider, useEdgeSync, useControlPlane, createEdgeNode } from "../../edgekit/index.js";
export const isMockEngine = false; // hides the "Mock engine" strip
```

Things the real engine must also do, because the demo relies on them (the mock does all of them):

- `createEdgeNode` accepts `enabled` and `sendDelayMs` options as optional extras (`enabled` is also the provider prop). The demo only strictly needs `{ nodeId, collection, namespace }`; unknown options can be ignored, but the chaos demo then runs at the engine's own speed.
- The first node to start in a namespace seeds the four tasks `task-1` … `task-4` (the demo's seed is in `src/seed.js`). The chaos demo expects exactly four tasks on both nodes.
- Storage for a namespace uses keys starting with `"<namespace>:"` so the chaos demo can clean up (`localStorage` keys are removed; remove IndexedDB databases yourself in `src/chaos/runChaos.js` `purge()` if the engine uses them).
- Presence works by ping and reply, not heartbeat timers: see the "Presence" bullets in CONTRACT.md. `useControlPlane` pings every 2 s, online nodes reply with a report, a node going offline sends one last `online: false` report, and reports are stored one key per node.
- `useControlPlane` must work without a provider and may take an optional namespace argument.
- `node.getState().status.pending` is in send order and each op's `priority` is set as in CONTRACT.md. The chaos demo watches `pending` shrink to see the real send order.
