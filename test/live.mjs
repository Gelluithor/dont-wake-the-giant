// Two signed-out players in one room of the published game: node test/live.mjs
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] }), G = "https://patch.gg/play/gelluithor/dont-wake-the-giant";
const open = async (n, url) => { const c = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); p.setDefaultTimeout(20000); p.on("pageerror", (e) => console.log(n, "ERR", e.message)); p.on("console", (m) => m.type() === "error" && !/401/.test(m.text()) && console.log(n, "console", m.text().slice(0, 200))); await p.goto(url); let f; for (let i = 0; i < 60 && !f; i++) { await p.waitForTimeout(300); f = p.frames().find((f) => /patchusercontent/.test(f.url())); } await f.waitForFunction(() => !document.getElementById("loading")); return [p, f]; };
const [p, f] = await open("A", G); await p.mouse.click(640, 400); await p.keyboard.press("KeyW", { delay: 200 }); await p.waitForTimeout(500);
await p.keyboard.press("KeyP"); await f.click("#home"); await f.click("[data-tab=friends]"); await f.click("[data-do=create]"); await p.waitForTimeout(3000);
const text = await f.$eval("#page", (e) => e.innerText), html = await f.$eval("#page", (e) => e.innerHTML); console.log(text.slice(0, 300)); await p.screenshot({ path: "shots/live-room.png" });
const code = text.match(/room=([A-Z0-9]+)/)[1]; console.log("code", code);
const [q, h] = await open("B", `${G}?room=${code}`); await q.waitForTimeout(3000); await f.click("#next, #cards button >> visible=true").catch(async () => { await f.click("#next"); }); await p.waitForTimeout(6000);
await Promise.all([p.screenshot({ path: "shots/live-a.png" }), q.screenshot({ path: "shots/live-b.png" })]);
await q.keyboard.down("KeyW"); await q.waitForTimeout(1200); await q.keyboard.up("KeyW"); await q.keyboard.press("Digit1"); await p.waitForTimeout(700); await p.screenshot({ path: "shots/live-a2.png" }); await b.close();
