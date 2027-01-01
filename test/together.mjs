// Two (or more) real windows in one room of Patch's sandbox. First: pch dev ... dist-dev --port 5191 --players 12
//   node test/together.mjs play|drop|host|crown
import { chromium } from "playwright";
const name = process.argv[2] ?? "play", URL_ = process.env.URL ?? "http://localhost:5191/", off = { play: 0, drop: 2, host: 5, crown: 7 }[name];
const b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] }); let bad = 0;
const check = (what, ok, extra = "") => { if (!ok) bad++; console.log(`[${name}]`, ok ? "ok  " : "FAIL", what, extra); };
async function open(n, room) {
  const c = await b.newContext({ viewport: { width: 1000, height: 600 } }), p = await c.newPage(); p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => check(`page error ${n}`, false, e.stack.slice(0, 400))); p.on("response", (r) => r.status() >= 400 && !/leaderboards/.test(r.url()) && check(`http ${n}`, false, r.status() + " " + r.url().replace(/[?].*/, ""))); p.on("console", (m) => m.type() === "error" && !/favicon|Failed to load/.test(m.text()) && check(`console ${n}`, false, m.text().slice(0, 300)));
  await p.goto(`${URL_}?test=${n + off}${room ? `&room=${room}` : ""}`); await p.waitForFunction(() => window.game && window.game.view !== "load"); return p;
}
const ev = (p, f, a) => p.evaluate(f, a), until = (p, f, a) => p.waitForFunction(f, a, { timeout: 12000 }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = name === "play" ? 2 : 1, go = (p) => p.click(`#cards button:nth-child(${pick}):visible, #next:visible`);
const run = async () => {
  const a = await open(1); console.log("patch", await ev(a, async () => ({ has: ["rooms", "saves", "local_saves", "stats"].map((f) => [f, window.patch?.has(f)]), me: (await window.patch?.getPlayer())?.name })));
  const gear = name === "crown" ? { fence: 20, bag: 20, boots: 20 } : {};
  await ev(a, (levels) => window.game.set({ rounds: 9, giant: 1, crowns: 0, coins: 0, levels }), gear);
  await a.click('[data-tab=friends]'); await a.click('[data-do=create]'); await until(a, () => window.game.room); const code = await ev(a, () => window.game.room.room.code);
  const p2 = await open(2, code); await until(p2, () => window.game.room); await ev(p2, () => { const g = window.game; Object.assign(g.save, { rounds: 9, giant: 3, crowns: 2, coins: 0, levels: { fence: 5 } }); g.room.hello(); }); await wait(500);
  await until(p2, () => window.game.room); await until(a, () => window.game.room.room.players.length === 2); check("joined by link", true, code);
  await a.screenshot({ path: `shots/co-${name}-lobby.png` });
  check("only the host can start", await p2.evaluate(() => document.getElementById("next").disabled && !/Starting/.test(document.getElementById("next").textContent)), await p2.textContent("#next"));
  const card = await a.textContent(`#cards button:nth-child(${pick}) b`); await go(a); await until(a, () => game.view === "play"); await until(p2, () => game.view === "play"); check("both are in the night", true);
  const c = await Promise.all([a, p2].map((p) => ev(p, () => [game.world.card, game.world.job?.id, document.querySelector("#sub").textContent].join()))); check("the leader's card and wish count for both", c[0] === c[1] && c[0].split(",")[0] !== "" , `${card}: ${c[0]}`);
  const hood = await Promise.all([a, p2].map((p) => ev(p, () => [...game.others.values()][0].color !== game.save.color % 6))); check("nobody wears the same hood", hood[0] && hood[1]);
  // a walks, b watches
  await ev(a, () => game.look(0.3, 0.2)); await a.keyboard.down("KeyW"); await wait(900); await a.keyboard.up("KeyW"); await wait(450);
  const A = await ev(a, () => game.player.pos.toArray()), seen = await ev(p2, () => { const r = [...game.room.remotes.values()][0].now; return [r.x, r.y, r.z]; }); const gap = Math.hypot(...A.map((v, i) => v - seen[i])); check("the other window sees the same place", gap < 0.3 && A[2] < 24, `off by ${gap.toFixed(2)} m`);
  if (name === "play") {
    await ev(a, () => { const q = game.loot[0].pos; game.put(q.x, q.y + 0.6, q.z); }); await wait(500); await a.keyboard.press("KeyE"); await until(p2, () => game.world.loot[0].state === "carried"); check("loot is taken for both", await ev(a, () => game.world.loot[0].by === game.room.me));
    await ev(a, () => game.put(20, 1, 30)); await until(a, () => game.world.earned > 0); await until(p2, () => game.world.earned > 0); await wait(300);
    const pay = await Promise.all([a, p2].map((p) => ev(p, () => game.save.coins))); check("both are paid, each at their own giant", Math.abs(pay[1] / pay[0] - 25 * 1.5 * 1.41) < 0.3, pay.join(" and "));
    // he wakes: a stands, b runs
    await ev(a, () => { game.put(18, 1, 24); }); await ev(p2, () => { game.put(14, 1, 20); game.look(0, 0.2); });
    await p2.keyboard.down("ShiftLeft"); await p2.keyboard.down("KeyW"); let noise = 0; for (let i = 0; i < 90; i++) { noise = await ev(p2, () => { if (Math.hypot(game.player.pos.x - 14, game.player.pos.z - 20) > 3) game.put(14, 1, 20); return game.world.eye; }); if (noise === "open") break; await wait(150); }
    await until(p2, () => game.out > 0); await a.screenshot({ path: "shots/co-blown.png" }); await wait(250); await p2.screenshot({ path: "shots/co-blown2.png" }); await p2.keyboard.up("KeyW"); await p2.keyboard.up("ShiftLeft");
    check("the runner flies, the other one stays", await ev(a, () => game.out <= 0 && game.world.caught.length === 1)); await until(p2, () => game.out <= 0);
    await p2.keyboard.press("Digit3"); await until(a, () => [...document.querySelectorAll("#marks .emote")].some((e) => e.textContent === "Help!")); check("emote", true);
  }
  if (name === "drop") {
    await p2.context().setOffline(true); await wait(2500); await p2.context().setOffline(false); await wait(2500); await p2.keyboard.press("KeyW", { delay: 400 }); await wait(600);
    check("back after a short drop", await ev(p2, () => game.room?.room.status === "connected" && game.view === "play")); await p2.close(); await until(a, () => game.room.remotes.size === 0).catch(() => {}); check("a closed window leaves the night", await ev(a, () => game.room.remotes.size === 0 && game.view === "play"));
    const late = await open(3, code); await until(late, () => game.view === "play"); check("joining in the middle of a night", await ev(late, () => game.world.time > 3)); await late.screenshot({ path: "shots/co-late.png" });
  }
  if (name === "host") {
    await a.close(); await until(p2, () => game.room.room.isHost); check("somebody else leads now", true); const t = await ev(p2, () => game.world.left); await wait(1200); check("the night goes on", (await ev(p2, () => game.world.left)) < t - 0.8);
    await p2.keyboard.press("Escape"); await p2.click("#home"); await until(p2, () => game.view === "shop"); check("home alone", await ev(p2, () => !game.room)); await go(p2).catch(() => {}); await wait(600); await go(p2).catch(() => {}); await until(p2, () => game.view === "play"); check("and on alone", true);
  }
  if (name === "crown") {
    await ev(a, () => { const q = game.loot[30].pos; game.put(q.x, q.y + 1, q.z); }); await wait(300); await a.keyboard.down("KeyE");
    for (let i = 0; i < 90; i++) { const s = await ev(a, () => ({ l: game.world.loot[30].state, e: game.world.eye })); if (s.l === "carried") break; if (s.e === "warn" || s.e === "open") await a.keyboard.up("KeyE"); else await a.keyboard.down("KeyE"); await wait(120); }
    await a.keyboard.up("KeyE"); await ev(a, () => game.put(20, 1, 30)); await until(a, () => game.view === "story"); await until(p2, () => game.view === "shop"); check("the crown counts for the one who earned it", (await ev(a, () => game.save.giant)) === 2 && (await ev(p2, () => game.save.giant)) === 3);
    await a.click("#skip"); await until(a, () => game.view === "shop"); await wait(500); await go(a); await wait(800); await p2.screenshot({ path: "shots/co-next.png" }); await until(p2, () => game.view === "play"); await until(a, () => game.view === "play"); check("next night with the second giant", (await ev(p2, () => game.world.giant)) === 1);
  }
};
await run().catch((e) => check("finished", false, e.message.slice(0, 500))); await b.close(); process.exit(bad ? 1 : 0);
