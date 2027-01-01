// Start and frame times on a processor slowed 1x, 4x or 6x: node test/slow.mjs <rate> [url]. The graphics card is not slowed.
import { chromium } from "playwright";
const rate = +(process.argv[2] ?? 4), b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] }), p = await b.newPage({ viewport: { width: 1366, height: 768 } }); p.setDefaultTimeout(40000);
p.on("pageerror", (e) => console.log("ERR", e.message));
const c = await p.context().newCDPSession(p); await c.send("Emulation.setCPUThrottlingRate", { rate });
await p.addInitScript(() => { window.long = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: "longtask", buffered: true }); });
await c.send("Profiler.enable"); await c.send("Profiler.start"); const t = Date.now();
await p.goto(process.argv[3] ?? "http://localhost:4180/"); await p.waitForFunction(() => !document.getElementById("loading")); const ready = Date.now() - t;
const { profile } = await c.send("Profiler.stop"), self = {}; const dt = profile.timeDeltas, idx = Object.fromEntries(profile.nodes.map((n) => [n.id, n])); profile.samples.forEach((s, i) => { const f = idx[s].callFrame, k = `${f.functionName || "(anon)"}:${f.lineNumber}:${f.columnNumber}`; self[k] = (self[k] ?? 0) + dt[i] / 1000; });
const r = await p.evaluate(() => new Promise((ok) => { const t = []; let l = performance.now(); const f = (n) => { t.push(n - l); l = n; if (t.length < 200) requestAnimationFrame(f); else { t.shift(); t.sort((a, b) => a - b); ok([t[100], t[189], t.at(-1)].map((v) => +v.toFixed(1))); } }; requestAnimationFrame(f); }));
console.log(`${rate}x: ready in ${ready} ms, long tasks ${JSON.stringify(await p.evaluate(() => long.sort((a, b) => b[1] - a[1]).slice(0, 5)))}, frames middle/95%/worst ${r}`);
console.log(Object.entries(self).sort((a, b) => b[1] - a[1]).filter(([k]) => !/idle|program/.test(k)).slice(0, 9).map(([k, v]) => `  ${v.toFixed(0)} ms ${k}`).join("\n")); await b.close();
