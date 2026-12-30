import { launch, newWorld, check, expect, setNet, editTitle, results } from "./lib.mjs";

const browser = await launch();
const HQ_VIEW = { width: 1100, height: 900 };

async function trio() {
  const w = await newWorld(browser);
  const a = await w.open("/board?node=Node-A");
  const b = await w.open("/board?node=Node-B");
  const hq = await w.open("/hq", HQ_VIEW);
  await a.locator(".card-title", { hasText: "Fix server rack" }).first().waitFor();
  await b.locator(".card-title", { hasText: "Fix server rack" }).first().waitFor();
  return { w, a, b, hq };
}
const inCol = (p, col, text) => p.locator(`section.column[aria-label="${col}"]`).getByText(text, { exact: true });
const setStatus = (p, title, s) => p.getByLabel(`Status of ${title}`).selectOption(s);
async function waitEmptyQueue(p) { await p.getByText("0 edits waiting").waitFor({ timeout: 25000 }); }

await check("Node A offline does not affect Node B", async () => {
  const { w, a, b } = await trio();
  await setNet(a, false);
  await editTitle(b, "Patch door controller", "Patch door controller v2");
  await b.getByText("Synced").first().waitFor({ timeout: 15000 });
  expect((await b.getByText("0 edits waiting").count()) === 1, "B should have nothing waiting");
  expect((await b.getByLabel("Network (simulated)").getAttribute("aria-checked").catch(() => "true")) !== "false", "B stays online");
  await w.ctx.close();
});

await check("Different fields offline: both edits survive on both nodes + clean-merge receipt", async () => {
  const { w, a, b, hq } = await trio();
  await setNet(a, false); await setNet(b, false);
  await editTitle(a, "Fix server rack", "Fix server rack (rack 4)");
  await setStatus(b, "Fix server rack", "Done");
  await setNet(a, true); await setNet(b, true);
  await waitEmptyQueue(a); await waitEmptyQueue(b);
  for (const p of [a, b]) {
    await inCol(p, "Done", "Fix server rack (rack 4)").waitFor({ timeout: 25000 });
  }
  await hq.getByText("Clean merge").first().waitFor({ timeout: 5000 });
  await w.ctx.close();
});

await check("Same field offline: newer wins, older value kept in a receipt", async () => {
  const { w, a, b, hq } = await trio();
  await setNet(a, false); await setNet(b, false);
  await setStatus(a, "Update gateway firmware", "In Progress");
  await new Promise((r) => setTimeout(r, 150));
  await setStatus(b, "Update gateway firmware", "Done");
  await setNet(a, true); await setNet(b, true);
  await waitEmptyQueue(a); await waitEmptyQueue(b);
  for (const p of [a, b]) await inCol(p, "Done", "Update gateway firmware").waitFor({ timeout: 25000 });
  await hq.getByText("Both nodes changed Status. Node B's edit was newer, so it was kept. Node A's value (\"In Progress\") is saved here.").waitFor({ timeout: 5000 });
  await w.ctx.close();
});

await check("HQ shows an offline node's last report and age, not a live count", async () => {
  const { w, a, hq } = await trio();
  await hq.getByText("Node A").first().waitFor();
  await setNet(a, false);
  await editTitle(a, "Fix server rack", "Fix server rack X");
  await a.getByText("1 edit waiting").waitFor();
  await hq.getByText(/last reported 0 waiting, \d+ s ago/).waitFor({ timeout: 12000 });
  expect((await hq.getByText("1 edit waiting").count()) === 0, "HQ must not show the live count");
  await setNet(a, true);
  await hq.getByText(/waiting · replied/).first().waitFor({ timeout: 15000 });
  await w.ctx.close();
});

await check("Command to an offline node stays Pending, then Applied after reconnect", async () => {
  const { w, a, hq } = await trio();
  await setNet(a, false);
  await hq.getByLabel("Send to").selectOption("Node-A");
  await hq.getByLabel("Banner text").fill("Fire drill at 3pm");
  await hq.getByRole("button", { name: "Send banner" }).click();
  await hq.getByText("Node A: Pending").waitFor({ timeout: 3000 });
  await a.waitForTimeout(2500);
  expect((await a.getByText("Fire drill at 3pm").count()) === 0, "offline node must not show the banner yet");
  await setNet(a, true);
  await hq.getByText("Node A: Applied").waitFor({ timeout: 15000 });
  await a.getByText("Fire drill at 3pm").waitFor({ timeout: 3000 });
  await w.ctx.close();
});

await check("Low bandwidth sends only P0; pause makes the board read-only", async () => {
  const { w, a, hq } = await trio();
  await hq.getByLabel("Send to").selectOption("Node-A");
  await hq.getByRole("button", { name: "Turn on" }).first().click(); // low bandwidth
  await a.getByText("Low bandwidth mode").waitFor({ timeout: 12000 });
  await editTitle(a, "Update gateway firmware", "Update gateway firmware v2"); // P1
  await editTitle(a, "Patch door controller", "Patch door controller v2");     // P0
  await a.locator(".card.is-waiting", { hasText: "Update gateway firmware v2" }).waitFor();
  await a.locator(".card.just-synced, .card:not(.is-waiting)", { hasText: "Patch door controller v2" }).first().waitFor({ timeout: 5000 });
  await a.waitForTimeout(1500);
  expect((await a.locator(".card.is-waiting", { hasText: "Update gateway firmware v2" }).count()) === 1, "P1 must keep waiting");
  await hq.getByRole("button", { name: "Turn on" }).nth(1).click(); // pause writes
  await a.getByText("Editing is paused by HQ").waitFor({ timeout: 12000 });
  expect(await a.getByRole("button", { name: "New task" }).isDisabled(), "New task disabled when paused");
  await w.ctx.close();
});

await check("Both nodes create a task offline: both exist after reconnect", async () => {
  const { w, a, b } = await trio();
  await setNet(a, false); await setNet(b, false);
  for (const [p, name] of [[a, "Alpha from A"], [b, "Beta from B"]]) {
    await p.getByRole("button", { name: "New task" }).click();
    await p.getByLabel("Title").fill(name);
    await p.getByRole("button", { name: "Save", exact: true }).click();
    await p.getByText("Waiting to sync").first().waitFor();
  }
  await setNet(a, true); await setNet(b, true);
  await waitEmptyQueue(a); await waitEmptyQueue(b);
  for (const p of [a, b]) {
    await p.locator(".card-title", { hasText: "Alpha from A" }).waitFor({ timeout: 25000 });
    await p.locator(".card-title", { hasText: "Beta from B" }).waitFor({ timeout: 25000 });
  }
  await w.ctx.close();
});

await check("Priority: P0 leaves the queue before P2 (queue order shown on board)", async () => {
  const { w, a } = await trio();
  await setNet(a, false);
  await editTitle(a, "Order spare badge readers", "Order spare badge readers x2"); // P2
  await editTitle(a, "Patch door controller", "Patch door controller x2");           // P0
  const items = await a.locator(".queue ol li .q-text").allTextContents();
  expect(items[0].includes("Patch door controller") && items[1].includes("Order spare"), "P0 should be listed first: " + items.join(" | "));
  await w.ctx.close();
});

await check("HQ shows three states: Online, Offline (went offline), Not responding (window closed)", async () => {
  const { w, a, b, hq } = await trio();
  const row = (n) => hq.locator(".fleet-row", { hasText: n });
  await row("Node A").getByText("Online", { exact: true }).waitFor({ timeout: 5000 });
  await setNet(a, false);
  await row("Node A").getByText("Offline", { exact: true }).waitFor({ timeout: 5000 });
  await b.close(); // window closed while online
  await row("Node B").getByText("Not responding").waitFor({ timeout: 12000 });
  expect((await row("Node A").getByText("Not responding").count()) === 0, "a node that went offline is Offline, not Not responding");
  await w.ctx.close();
});

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `${failed} FAILED` : "ALL PASSED");
process.exit(failed ? 1 : 0);
