// Tiny helpers for the browser checks. Uses the system Chrome, so nothing is downloaded.
import { chromium } from "playwright-core";

export const BASE = process.env.BASE || "http://localhost:5173";
export const results = [];
export async function launch() {
  return chromium.launch({ channel: "chrome", headless: true });
}
export async function newWorld(browser) {
  const ctx = await browser.newContext({ viewport: { width: 700, height: 900 } });
  const consoleErrors = [];
  const open = async (path, viewport) => {
    const page = await ctx.newPage();
    if (viewport) await page.setViewportSize(viewport);
    page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(`${path}: ${m.text()}`); });
    page.on("pageerror", (e) => consoleErrors.push(`${path}: ${e.message}`));
    await page.goto(BASE + path);
    return page;
  };
  return { ctx, open, consoleErrors };
}
export async function check(name, fn) {
  const t = Date.now();
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS  ${name} (${Date.now() - t} ms)`);
  } catch (e) {
    results.push({ name, ok: false, err: e.message });
    console.log(`FAIL  ${name}\n      ${String(e.message).split("\n").slice(0, 4).join("\n      ")}`);
  }
}
export function expect(cond, msg) { if (!cond) throw new Error(msg); }

export const net = (p) => p.getByRole("switch", { name: "Network (simulated)" });
export const plug = (p) => p.getByRole("switch", { name: "EdgeKit" });
export async function setNet(p, online) {
  if ((await net(p).getAttribute("aria-checked")) !== String(online)) await net(p).click();
}
export async function setPlug(p, plugged) {
  if ((await plug(p).getAttribute("aria-checked")) !== String(plugged)) await plug(p).click();
}
export async function editTitle(p, oldTitle, newTitle) {
  await p.getByRole("button", { name: `Edit ${oldTitle}` }).click();
  await p.getByLabel("Title").fill(newTitle);
  await p.getByRole("button", { name: "Save", exact: true }).click();
}
