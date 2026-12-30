// The chaos demo: two real engine nodes in their own namespace (never the live board).
// Every pass/fail below is computed from the nodes' actual state. Nothing is hard-coded to pass.
import { createEdgeNode } from "../engine/index.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const STEPS = [
  { id: "start", title: "Start two nodes", say: "Node A and Node B start online with the same four tasks.", dwell: 2200 },
  { id: "offline", title: "Both go offline", say: "The network drops for both nodes. Each keeps working on its own.", dwell: 1800 },
  { id: "clean", title: "Clean merge", say: "On “Fix server rack”, Node A changes the title and Node B changes the status.", dwell: 2600 },
  { id: "clash", title: "Same-field clash", say: "On “Update gateway firmware”, both change the status. Node B edits later than Node A.", dwell: 2800 },
  { id: "priority", title: "Priority", say: "Node A edits a P2 task first, then a P0 task. P0 must still go out first.", dwell: 2600 },
  { id: "reconnect", title: "Both reconnect", say: "Both come back online. Waiting edits are sent and merged.", dwell: 2400 },
  { id: "verify", title: "Check the results", say: "Compare what both nodes really hold.", dwell: 0 },
];

const stable = (records) =>
  JSON.stringify([...records].sort((a, b) => a.id.localeCompare(b.id)).map((r) => Object.fromEntries(Object.entries(r).sort())));

async function waitFor(label, cond, timeout = 9000) {
  const t0 = Date.now();
  while (!cond()) {
    if (Date.now() - t0 > timeout) throw new Error(`Timed out waiting for: ${label}`);
    await sleep(40);
  }
}

function purge(ns) {
  const doomed = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(`${ns}:`)) doomed.push(k);
  }
  doomed.forEach((k) => localStorage.removeItem(k));
}

// onUpdate({ steps, checks, finished, passed }) is called on every change.
export async function runChaos(onUpdate) {
  const ns = `edgekit-chaos-${Date.now().toString(36)}`;
  const state = {
    steps: STEPS.map((s) => ({ ...s, status: "waiting", error: null })),
    checks: [],
    finished: false,
    passed: null,
    startedAt: Date.now(),
    endedAt: null,
  };
  const push = () => onUpdate(structuredClone(state));
  const setStep = (id, patch) => { Object.assign(state.steps.find((s) => s.id === id), patch); push(); };
  push();

  const opts = { collection: "tasks", namespace: ns, sendDelayMs: 450, heartbeatMs: 1000 };
  let A = null, B = null;
  const sentA = []; // ops Node A actually sent, in the order they left its queue

  const run = async (id, fn) => {
    const step = STEPS.find((s) => s.id === id);
    setStep(id, { status: "running" });
    const t0 = Date.now();
    try {
      await fn();
      const rest = step.dwell - (Date.now() - t0);
      if (rest > 0) await sleep(rest);
      setStep(id, { status: "done" });
    } catch (e) {
      setStep(id, { status: "failed", error: e.message });
      throw e;
    }
  };

  const titleA = "Fix server rack (rack 4)";
  const A_STATUS = "In Progress";
  const B_STATUS = "Done";
  const records = (n) => n.getState().records;
  const task = (n, id) => records(n).find((r) => r.id === id);

  try {
    await run("start", async () => {
      A = createEdgeNode({ ...opts, nodeId: "Node-A" });
      B = createEdgeNode({ ...opts, nodeId: "Node-B" });
      await waitFor("both nodes online with 4 tasks", () =>
        [A, B].every((n) => n.getState().status.online && records(n).length === 4));
    });
    await run("offline", async () => {
      A.setOnline(false);
      B.setOnline(false);
      await waitFor("both offline", () => !A.getState().status.online && !B.getState().status.online);
    });
    await run("clean", async () => {
      await A.update("task-1", { title: titleA });
      await B.update("task-1", { status: "Done" });
    });
    await run("clash", async () => {
      await A.update("task-2", { status: A_STATUS });
      await sleep(120); // make sure Node B's edit is clearly later
      await B.update("task-2", { status: B_STATUS });
    });
    let queueOrder = [];
    await run("priority", async () => {
      await A.update("task-3", { title: "Order spare badge readers x2" }); // P2
      await A.update("task-4", { title: "Patch door controller (urgent)" }); // P0
      queueOrder = A.getState().status.pending.map((o) => o.priority);
    });
    await run("reconnect", async () => {
      let prev = A.getState().status.pending;
      const off = A.subscribe((s) => {
        const cur = s.status.pending;
        prev.filter((o) => !cur.some((c) => c.opId === o.opId)).forEach((o) => sentA.push(o));
        prev = cur;
      });
      try {
        A.setOnline(true);
        B.setOnline(true);
        await waitFor("everything sent and both nodes identical", () =>
          A.getState().status.pending.length === 0 && B.getState().status.pending.length === 0 &&
          stable(records(A)) === stable(records(B)));
      } finally { off(); }
    });

    // ---- the checks, from real state ----
    setStep("verify", { status: "running" });
    const addCheck = async (label, fn) => {
      let pass = false, detail = "";
      try { [pass, detail] = fn(); } catch (e) { detail = e.message; }
      state.checks.push({ label, pass: !!pass, detail });
      push();
      await sleep(450);
    };
    await addCheck("Both nodes hold identical records", () => {
      const same = stable(records(A)) === stable(records(B));
      return [same, same ? `${records(A).length} tasks, same on both` : "The two nodes disagree"];
    });
    await addCheck("Both Task 1 edits survived", () => {
      const ok = [A, B].every((n) => task(n, "task-1")?.title === titleA && task(n, "task-1")?.status === "Done");
      return [ok, `Title “${task(A, "task-1")?.title}”, status “${task(A, "task-1")?.status}”`];
    });
    await addCheck("Node B's status won on Task 2", () => {
      const ok = [A, B].every((n) => task(n, "task-2")?.status === B_STATUS);
      return [ok, `Task 2 status is “${task(A, "task-2")?.status}” on both`];
    });
    await addCheck("Node A's status is saved in a receipt", () => {
      const all = [...A.getState().receipts, ...B.getState().receipts];
      const found = all.some((r) => r.recordId === "task-2" && r.fields.some((f) =>
        f.field === "status" && [f.current, f.incoming].some((x) => x.nodeId === "Node-A" && x.value === A_STATUS)));
      return [found, found ? `Receipt keeps “${A_STATUS}” from Node A` : "No receipt holds Node A's value"];
    });
    await addCheck("Node A's P0 edit was sent before its P2 edit", () => {
      const p0 = sentA.findIndex((o) => o.recordId === "task-4");
      const p2 = sentA.findIndex((o) => o.recordId === "task-3");
      const ok = p0 >= 0 && p2 >= 0 && p0 < p2 && queueOrder[0] === "P0";
      return [ok, `Send order: ${sentA.map((o) => o.priority).join(", ") || "nothing sent"}`];
    });
    setStep("verify", { status: state.checks.every((c) => c.pass) ? "done" : "failed" });
  } catch (e) {
    state.error = e.message;
  } finally {
    A?.destroy();
    B?.destroy();
    purge(ns);
    state.finished = true;
    state.endedAt = Date.now();
    state.passed = !state.error && state.checks.length === 5 && state.checks.every((c) => c.pass);
    push();
  }
}
