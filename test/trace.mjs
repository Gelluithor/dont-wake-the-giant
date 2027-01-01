// What one host sees between "start" and the night: node test/trace.mjs
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] }), p = await b.newPage(); p.setDefaultTimeout(12000);
p.on("pageerror", (e) => console.log("ERR", e.stack.slice(0, 500))); p.on("console", (m) => console.log(m.type(), m.text().slice(0, 300)));
p.on("response", (r) => r.status() >= 400 && console.log(r.status(), r.url().replace(/[?].*/, "")));
await p.goto("http://localhost:5190/?test=4"); await p.waitForFunction(() => window.game && window.game.view !== "load");
await p.evaluate(() => game.set({ rounds: 9, giant: 1, crowns: 0, coins: 0, levels: {} }));
await p.click("[data-tab=friends]"); await p.click("[data-do=create]"); await p.waitForFunction(() => game.room);
const see = () => p.evaluate(() => ({ view: game.view, status: game.room?.room.status, host: game.room?.room.isHost, next: document.getElementById("next").textContent, off: document.getElementById("next").disabled, lobby: game.room && Object.fromEntries(Object.entries(game.room).filter(([, v]) => ["string", "number", "boolean"].includes(typeof v))) }));
console.log(JSON.stringify(await see())); await p.click("#next").catch((e) => console.log("click", e.message.slice(0, 200)));
for (let i = 0; i < 4; i++) { await p.waitForTimeout(1200); console.log(JSON.stringify(await see())); }
await p.screenshot({ path: "shots/trace.png" }); await b.close();
