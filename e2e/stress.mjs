// Worst-case data through the same storage boundary the demo data uses. Checks for overflow and prints screenshots.
import { launch, newWorld, expect } from "./lib.mjs";
import { mkdirSync } from "node:fs";
const OUT = process.env.OUT || "e2e/out/stress"; mkdirSync(OUT, { recursive: true });
const browser = await launch();
const w = await newWorld(browser);
const long200 = "Replace the failing redundant power supply unit in the north data hall, rack 14, then re-run the full failover test and file the maintenance report before the Friday change freeze begins".slice(0, 200);
await w.ctx.addInitScript(({ long200 }) => {
  if (localStorage.getItem("edgekit-demo:server")) return;
  const P = ["P0", "P1", "P2"], S = ["To Do", "In Progress", "Done"];
  const records = {};
  const titles = [long200, "operations-oncall-handover@northwind-industries-holdings.example.com", "A", "Wiśniewska-Kowalczyk: renew certificate 日本語のタイトル", "Fix server rack"];
  for (let i = 1; i <= 60; i++) records["task-" + i] = { id: "task-" + i, title: titles[i % titles.length] + (i > 5 ? " #" + i : ""), status: S[i % 3], priority: P[i % 3], updatedAt: 1735560000000, updatedBy: i % 4 ? "HQ" : "Node-Bartholomew-Fitzgerald" };
  const receipts = [];
  for (let i = 0; i < 14; i++) receipts.push({ id: "r" + i, ts: Date.now() - i * 1000, collection: "tasks", recordId: "task-" + (i + 1), recordLabel: titles[i % 5],
    type: i % 3 ? "same-field" : "clean-merge", fields: [{ field: "title", oldValue: long200.slice(0, 60), current: { value: long200, nodeId: "Node-A", ts: 2 }, incoming: { value: "operations-oncall-handover@northwind-industries-holdings.example.com", nodeId: "Node-B", ts: 3 }, mergedValue: "operations-oncall-handover@northwind-industries-holdings.example.com", winnerNodeId: "Node-B" }] });
  localStorage.setItem("edgekit-demo:server", JSON.stringify({ seeded: true, records, meta: {}, receipts, events: [], commands: [] }));
}, { long200 });
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const a = await w.open("/board?node=Node-A", { width: 640, height: 1000 });
await a.locator(".card-title").first().waitFor();
const ob = await overflow(a);
console.log("board 640px horizontal overflow px:", ob, "| cards:", await a.locator(".card").count());
await a.screenshot({ path: OUT + "/board-640.png" });
const hq = await w.open("/hq", { width: 900, height: 1000 });
await hq.locator(".rc").first().waitFor();
const oh = await overflow(hq);
console.log("HQ 900px horizontal overflow px:", oh, "| receipts shown:", await hq.locator(".rc").count());
await hq.screenshot({ path: OUT + "/hq-900.png" });
await browser.close();
expect(ob <= 0 && oh <= 0, "horizontal overflow");
