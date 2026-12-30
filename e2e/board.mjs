import { launch, newWorld, check, expect, setNet, setPlug, editTitle, net, plug, results } from "./lib.mjs";

const browser = await launch();

await check("Unplugged + offline: Save shows an error, typed edit stays, refresh loses it", async () => {
  const w = await newWorld(browser);
  const a = await w.open("/board?node=Node-A");
  await a.locator(".card-title", { hasText: "Fix server rack" }).first().waitFor();
  await setPlug(a, false);
  await setNet(a, false);
  await a.getByRole("button", { name: "Edit Fix server rack" }).click();
  await a.getByLabel("Title").fill("Fix server rack NOW");
  await a.getByRole("button", { name: "Save", exact: true }).click();
  const alert = a.getByRole("alert").filter({ hasText: "Not saved" });
  await alert.waitFor({ timeout: 3000 });
  expect((await a.getByLabel("Title").inputValue()) === "Fix server rack NOW", "typed edit should stay in the form");
  await a.reload();
  await a.getByText("No tasks to show").waitFor({ timeout: 3000 });
  expect(!(await a.content()).includes("NOW"), "typed edit must be gone after refresh");
  expect(w.consoleErrors.length === 0, "console errors: " + w.consoleErrors.join("; "));
  await w.ctx.close();
});

await check("Plugged in + offline: Save succeeds, survives refresh, syncs on reconnect", async () => {
  const w = await newWorld(browser);
  const a = await w.open("/board?node=Node-A");
  await a.locator(".card-title", { hasText: "Fix server rack" }).first().waitFor();
  await setNet(a, false);
  await editTitle(a, "Fix server rack", "Fix server rack (rack 4)");
  await a.getByText("Waiting to sync").first().waitFor({ timeout: 3000 });
  await a.reload();
  await a.locator(".card-title", { hasText: "Fix server rack (rack 4)" }).waitFor();
  await a.getByText("Waiting to sync").first().waitFor();
  expect((await net(a).getAttribute("aria-checked")) === "false", "offline choice should survive refresh");
  await setNet(a, true);
  await a.getByText("0 edits waiting").waitFor({ timeout: 6000 });
  await w.ctx.close();
});

await check("Cannot unplug while edits are waiting", async () => {
  const w = await newWorld(browser);
  const a = await w.open("/board?node=Node-A");
  await a.locator(".card-title", { hasText: "Fix server rack" }).first().waitFor();
  await setNet(a, false);
  await editTitle(a, "Fix server rack", "Fix server rack 2");
  await a.getByText("Waiting to sync").first().waitFor();
  await plug(a).click();
  await a.getByText("Unplugging now would lose them").waitFor({ timeout: 2000 });
  expect((await plug(a).getAttribute("aria-checked")) === "true", "must stay plugged in");
  await w.ctx.close();
});

await check("Missing node in URL goes to launcher", async () => {
  const w = await newWorld(browser);
  const a = await w.open("/board");
  await a.getByRole("heading", { name: "EdgeKit", exact: true }).waitFor();
  expect(new URL(a.url()).pathname === "/", "should be on /");
  await w.ctx.close();
});

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `${failed} FAILED` : "ALL PASSED");
process.exit(failed ? 1 : 0);
