// node test/shot.mjs <name> "<js>" camx,camy,camz lookx,looky,lookz [fov] [ms]: one picture from a camera of your own
import { chromium } from "playwright";
const [name, js, from, to, fov = "50", ms = "1500"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(25000);
p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.type(), m.text().slice(0, 600))); p.on("pageerror", (e) => console.log("ERR", e.stack.slice(0, 600)));
await p.goto("http://localhost:5180/"); await p.waitForFunction(() => window.game && window.game.view !== "load" && !document.getElementById("loading"));
await p.evaluate(`(async()=>{const g=window.game;${js};g.view0={from:[${from}],to:[${to}],fov:${fov}}})()`); await p.addStyleTag({ content: "#hud{display:none}" });
await p.waitForTimeout(+ms); await p.screenshot({ path: `shots/${name}.png` }); await b.close();
