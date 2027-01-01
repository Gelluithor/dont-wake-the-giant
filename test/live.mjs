// Two signed-out players in one room of the published game: node test/live.mjs
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] }), G = "https://patch.gg/play/gelluithor/dont-wake-the-giant";
const open = async (n, url) => { const c = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); p.setDefaultTimeout(20000); p.on("pageerror", (e) => console.log(n, "ERR", e.message)); p.on("console", (m) => m.type() === "error" && !/401/.test(m.text()) && console.log(n, "console", m.text().slice(0, 200))); await p.goto(url); let f; for (let i = 0; i < 60 && !f; i++) { await p.waitForTimeout(300); f = p.frames().find((f) => /patchusercontent/.test(f.url())); } await f.waitForFunction(() => !document.getElementById("loading")); return [p, f]; };
const [p, f] = await open("A", G); await p.screenshot({ path: "shots/live-menu.png" }); await f.click("#mFriends"); await f.waitForFunction(() => /code: [A-Z0-9]+/.test(document.getElementById("mCrew").innerText)); await p.screenshot({ path: "shots/live-room.png" });
const text = await f.$eval("#mCrew", (e) => e.innerText);
const code = text.match(/code: ([A-Z0-9]+)/)[1]; console.log("code", code);
const [q, h] = await open("B", `${G}?room=${code}`); await q.waitForTimeout(3000); await f.click("#mCrew .main"); await p.waitForTimeout(6000);
await Promise.all([p.screenshot({ path: "shots/live-a.png" }), q.screenshot({ path: "shots/live-b.png" })]);
await q.keyboard.down("KeyW"); await q.waitForTimeout(1200); await q.keyboard.up("KeyW"); await q.keyboard.press("Digit1"); await p.waitForTimeout(700); await p.screenshot({ path: "shots/live-a2.png" }); await b.close();
