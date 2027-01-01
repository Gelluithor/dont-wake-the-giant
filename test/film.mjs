// node test/film.mjs <name> "<js>" "ms,ms,ms": several pictures of one run, glued by sheet.mjs
import { chromium } from "playwright";
const [name, js, times] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(25000);
p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.type(), m.text().slice(0, 900))); p.on("pageerror", (e) => console.log("ERR", e.stack.slice(0, 900)));
await p.goto("http://localhost:5180/"); await p.waitForFunction(() => window.game && window.game.view !== "load" && !document.getElementById("loading"));
const r = await p.evaluate(`(async()=>{const g=window.game;${js}})()`); if (r !== undefined) console.log(JSON.stringify(r));
const t0 = Date.now(); for (const [i, t] of times.split(",").entries()) { await p.waitForTimeout(Math.max(0, +t - (Date.now() - t0))); await p.screenshot({ path: `shots/${name}-${i}.png` }); }
console.log(name, await p.evaluate(() => ({ view: game.view, giant: game.save.giant, crowns: game.save.crowns, coins: game.save.coins, out: game.out })));
await b.close();
