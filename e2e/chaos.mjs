// Usage: node e2e/chaos.mjs            -> chaos demo must pass twice and leave the live data unchanged
//        EXPECT=fail node e2e/chaos.mjs -> run while the mock's merge is deliberately broken; must report failure
import { launch, newWorld, check, expect, results } from "./lib.mjs";

const expectFail = process.env.EXPECT === "fail";
const browser = await launch();

const liveSnapshot = (p) => p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem("edgekit-demo:server") || "null");
  const keys = Object.keys(localStorage).filter((k) => !k.includes("edgekit-demo")).sort();
  return JSON.stringify({ records: s?.records, receipts: s?.receipts, events: s?.events, commands: s?.commands, otherKeys: keys });
});

await check(expectFail ? "Chaos demo reports a failure when merge is broken" : "Chaos demo passes twice and leaves the live board unchanged", async () => {
  const w = await newWorld(browser);
  const a = await w.open("/board?node=Node-A");
  await a.locator(".card-title", { hasText: "Fix server rack" }).first().waitFor();
  const hq = await w.open("/hq", { width: 1100, height: 1000 });
  await hq.bringToFront();
  await hq.getByText("Node A").first().waitFor({ timeout: 5000 });
  const before = await liveSnapshot(hq);
  const boardBefore = await a.locator(".columns").innerText();

  for (let run = 1; run <= (expectFail ? 1 : 2); run++) {
    const t0 = Date.now();
    await hq.getByRole("button", { name: /Run chaos demo|Run it again/ }).click();
    const result = hq.locator(".chaos-result");
    await result.waitFor({ timeout: 45000 });
    const secs = (Date.now() - t0) / 1000;
    const text = await result.innerText();
    console.log(`      run ${run}: ${secs.toFixed(1)} s -> ${text}`);
    if (expectFail) expect(/FAILED/.test(text), "should report FAILED, got: " + text);
    else {
      expect(/All 5 checks passed/.test(text), "should pass, got: " + text);
      expect(secs >= 13 && secs <= 24, `duration ${secs.toFixed(1)} s should be about 15-20 s`);
    }
    if (run === 1) console.log("      " + (await hq.locator(".checks").innerText()).replace(/\n+/g, " | "));
  }
  const after = await liveSnapshot(hq);
  expect(before === after, "live demo data changed while chaos ran");
  expect((await a.locator(".columns").innerText()) === boardBefore, "live board changed");
  const leftovers = await hq.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("edgekit-chaos-")));
  expect(leftovers.length === 0, "chaos storage not cleaned up: " + leftovers.join(","));
  expect(w.consoleErrors.length === 0, "console errors: " + w.consoleErrors.join("; "));
  await w.ctx.close();
});

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `${failed} FAILED` : "ALL PASSED");
process.exit(failed ? 1 : 0);
