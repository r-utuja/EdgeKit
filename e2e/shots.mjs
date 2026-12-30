// Screenshots of every screen. Usage: OUT=e2e/out/before node e2e/shots.mjs
import { launch, newWorld, setNet, setPlug } from "./lib.mjs";
import { mkdirSync } from "node:fs";
const OUT = process.env.OUT || "e2e/out/shots";
mkdirSync(OUT, { recursive: true });
const browser = await launch();
const w = await newWorld(browser);
const shot = (p, name, full = false) => p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });

const launcher = await w.open("/", { width: 1280, height: 800 });
await shot(launcher, "01-launcher");

const a = await w.open("/board?node=Node-A", { width: 640, height: 1000 });
const b = await w.open("/board?node=Node-B", { width: 640, height: 1000 });
const hq = await w.open("/hq", { width: 1600, height: 900 });
await a.locator(".card-title").first().waitFor();
await b.locator(".card-title").first().waitFor();
await hq.locator(".fleet-row").nth(1).waitFor({ timeout: 10000 });
await hq.waitForTimeout(600);
await shot(hq, "02-hq-empty-1600x900", false);
await shot(a, "03-board-online");

// offline with waiting edits, then a same-field clash for the receipt
await setNet(a, false); await setNet(b, false);
await a.getByLabel("Status of Update gateway firmware").selectOption("In Progress");
await a.waitForTimeout(150);
await b.getByLabel("Status of Update gateway firmware").selectOption("Done");
await a.getByRole("button", { name: "Edit Fix server rack" }).click();
await a.getByLabel("Title").fill("Fix server rack (rack 4)");
await a.getByRole("button", { name: "Save", exact: true }).click();
await a.waitForTimeout(500);
await shot(a, "04-board-offline-waiting");
await setNet(a, true); await setNet(b, true);
await a.getByText("0 edits waiting").waitFor({ timeout: 30000 });
await b.getByText("0 edits waiting").waitFor({ timeout: 30000 });
await hq.bringToFront();
await hq.locator(".rc").first().waitFor({ timeout: 15000 });
await hq.waitForTimeout(600);
await shot(hq, "05-hq-receipt", false);

// unplugged + offline save error, on a third node
const c = await w.open("/board?node=Node-C", { width: 640, height: 1000 });
await c.locator(".card-title").first().waitFor();
await setPlug(c, false); await setNet(c, false);
await c.getByRole("button", { name: "Edit Fix server rack" }).click();
await c.getByLabel("Title").fill("Fix server rack NOW");
await c.getByRole("button", { name: "Save", exact: true }).click();
await c.getByRole("alert").filter({ hasText: "Not saved" }).waitFor();
await shot(c, "06-board-unplugged-save-error");

// finished chaos demo
await hq.bringToFront();
await hq.getByRole("button", { name: /Run chaos demo|Run it again/ }).click();
await hq.locator(".chaos-result").waitFor({ timeout: 60000 });
await hq.waitForTimeout(500);
await hq.setViewportSize({ width: 1600, height: 1000 }); await shot(hq, "07-hq-chaos-finished");
await browser.close();
