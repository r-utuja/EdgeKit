// Real Chrome: Node A and Node B sit in background tabs (hidden, so throttled exactly like covered windows) while HQ is the visible tab.
// Raw CDP only (no Playwright emulation), so Chrome throttles the covered windows like it does for a user.
// Usage: MINUTES=6 BASE=http://localhost:4173 node e2e/realchrome.mjs
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.env.BASE || "http://localhost:4173";
const MIN = Number(process.env.MINUTES || 6);
const PORT = 9333;
const dir = mkdtempSync(join(tmpdir(), "edgekit-chrome-"));
const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe",
  [`--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--disable-features=CalculateNativeWinOcclusion", "--no-first-run", "--no-default-browser-check", "about:blank"], { stdio: "ignore" });

import { execSync } from "node:child_process";
// Windows only lets a process take the foreground right after a key press; an Alt tap grants that.
const allowFront = () => { try { execSync(`powershell -NoProfile -Command "(New-Object -ComObject WScript.Shell).SendKeys('%')"`); } catch {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  try { wsUrl = (await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl; } catch { await sleep(200); }
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}, sessionId) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
const open = async (url, b) => {
  const { result } = await send("Target.createTarget", { url });
  const targetId = result.targetId;
  const { result: s } = await send("Target.attachToTarget", { targetId, flatten: true });
  return { targetId, sessionId: s.sessionId };
};
const evalIn = async (t, expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, t.sessionId)).result?.result?.value;

const left = [0, 0, 760, 800], right = [770, 0, 760, 800];
const A = await open(`${BASE}/board?node=Node-A`, left);
const B = await open(`${BASE}/board?node=Node-B`, left);
const HQ = await open(`${BASE}/hq`, right);
await sleep(1500);
await send("Target.activateTarget", { targetId: HQ.targetId }); // HQ stays visible, beside the covered boards
await sleep(1500);
console.log("A visibility:", await evalIn(A, "document.visibilityState"), "| B:", await evalIn(B, "document.visibilityState"), "| HQ:", await evalIn(HQ, "document.visibilityState"));

const INSTALL = "window.__p=[];new BroadcastChannel('edgekit:edgekit-demo').addEventListener('message',e=>{if(e.data.type==='ping')__p.push(Date.now())});1";
for (const t of [A, B]) await evalIn(t, INSTALL);
const GAPS = "JSON.stringify(__p.slice(1).map((t,i)=>t-__p[i]))";
const state = `JSON.stringify({ rows: [...document.querySelectorAll('.fleet-row')].map(r => r.querySelector('h3').innerText + ': ' + r.querySelector('.state').innerText.trim()),
  ages: Object.keys(localStorage).filter(k => k.startsWith('edgekit-demo:report:')).map(k => JSON.parse(localStorage.getItem(k))).map(r => r.nodeId + ' ' + (Date.now()-r.lastSeen) + 'ms') })`;
const t0 = Date.now(); let last = 0, bad = 0, samples = 0;
while (Date.now() - t0 < MIN * 60000) {
  await sleep(1000);
  const s = JSON.parse(await evalIn(HQ, state) || "{}");
  samples++;
  const notOnline = (s.rows || []).filter((r) => !r.endsWith("Online"));
  if (notOnline.length || (s.rows || []).length < 2) bad++;
  if (Date.now() - last > 30000 || notOnline.length) { last = Date.now(); console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s`, JSON.stringify(s)); }
}
console.log(`samples=${samples} samples-with-a-node-not-Online=${bad}`);
if (process.env.DIAG) { console.log("ping gaps A:", await evalIn(A, GAPS)); console.log("ping gaps B:", await evalIn(B, GAPS)); }
console.log("A visibility at end:", await evalIn(A, "document.visibilityState"));
console.log("A body:", JSON.stringify((await evalIn(A, "document.body.innerText") || "").slice(0, 160)), "url:", await evalIn(A, "location.href"));
chrome.kill();
process.exit(0);
