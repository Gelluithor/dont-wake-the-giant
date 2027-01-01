// node test/snap.mjs <name> "<js run in the page>" [ms] [WxH] [touch]: one picture of the real game
import { chromium } from "playwright";
const [name, js = "", ms = "600", size = "1280x720", touch] = process.argv.slice(2), [width, height] = size.split("x").map(Number);
const b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] });
const c = await b.newContext({ viewport: { width, height }, hasTouch: !!touch, isMobile: !!touch }), p = await c.newPage(); p.setDefaultTimeout(25000);
p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.type(), m.text().slice(0, 900))); p.on("pageerror", (e) => console.log("ERR", e.stack.slice(0, 900)));
await p.goto(process.env.URL ?? "http://localhost:5180/"); await p.waitForFunction(() => window.game && window.game.view !== "load" && !document.getElementById("loading"));
if (js) { const r = await p.evaluate(`(async()=>{const g=window.game;${js}})()`); if (r !== undefined) console.log(JSON.stringify(r)); }
await p.waitForTimeout(+ms); await p.screenshot({ path: `shots/${name}.png` }); await b.close();
