// Nights in a row with real keys from an empty save: picks cards, robs, sells, buys, and goes again. node test/marathon.mjs [minutes] [speed-free]
import { chromium } from "playwright";
const mins = +(process.argv[2] ?? 4), from = process.argv[3] ? JSON.parse(process.argv[3]) : null, tag = process.argv[4] ?? "new", b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.setDefaultTimeout(15000);
let bad = 0; const note = (t) => console.log(`[${tag}]`, t), fail = (t) => { bad++; note("FAIL " + t); };
p.on("console", (m) => ["error", "warning"].includes(m.type()) && fail(m.text().slice(0, 300))); p.on("pageerror", (e) => fail(e.stack.slice(0, 400)));
await p.goto(process.env.URL ?? "http://localhost:5180/"); await p.waitForFunction(() => window.game && game.view !== "load" && !document.getElementById("loading")); if (!from) { await p.click("#mPlay"); await p.waitForFunction(() => game.view === "play"); await p.waitForTimeout(400); await p.keyboard.press("Escape"); await p.click("#home"); await p.waitForFunction(() => game.view === "shop"); } if (from) await p.evaluate((o) => game.set(o), from);
const down = new Set(), key = async (k, on) => { if (on === down.has(k)) return; on ? down.add(k) : down.delete(k); await (on ? p.keyboard.down(k) : p.keyboard.up(k)); }, free = async () => { for (const k of [...down]) await key(k, false); };
const t0 = Date.now(); let nights = 0, skip = {}, goal = -1, best = 99, since = 0, side = 0, mem = null, log = {}, turns = 0; const stat = { caught: 0, stuck: 0, rides: 0 }; let out = false, aloft = false;
while (Date.now() - t0 < mins * 60000) {
  const s = await p.evaluate(({ skip, goal }) => {
    if (game.view !== "play") return { view: game.view };
    const w = game.world, P = game.player.pos, mine = w.loot.filter((l) => l.state === "carried"), heavy = mine.some((l) => ["tooth", "watch", "crown"].includes(l.type)), home = Math.hypot(P.x - 19, P.z - 31), full = mine.length >= 4 || heavy || (w.left < 25 && mine.length);
    let g = full ? -1 : goal; if (g >= 0 && (w.loot[g].state !== "there" || skip[g] > w.time)) g = -1;
    if (!full && g < 0) { let top = 0; for (const l of w.loot) if (l.state === "there" && !(skip[l.id] > w.time)) { const d = game.stage.posOf(l.id).distanceTo(P), v = { crumb: 1, button: 2, coin: 3, earring: 5, ring: 7, tooth: 9, watch: 12, crown: 60, sack: 9, curio: 9 }[l.type] / (d + 6); if (v > top) { top = v; g = l.id; } } }
    const q = full || g < 0 ? { x: 19, y: 0.5, z: 31 } : game.stage.posOf(g); let tx = q.x, tz = q.z;
    if (!full && g >= 0 && q.z < -15 && q.y > 15 && P.y < 10) { tx = 3; tz = -13; }
    game.look(Math.atan2(P.x - tx, P.z - tz), 0.3);
    return { view: "play", goal: full ? -1 : g, d: full ? home : Math.hypot(P.x - q.x, P.y - q.y, P.z - q.z), eye: w.eye, noise: w.noise, left: w.left, time: w.time, out: game.out > 0, aloft: game.player.aloft > 0, night: game.save.rounds, earned: w.earned, wakes: w.wakes, pry: g >= 0 && ["ring", "earring", "tooth", "watch", "crown"].includes(w.loot[g].type), y: P.y, inside: game.sdf(P.x, P.y, P.z) };
  }, { skip, goal });
  if (s.view === "play") {
    mem = s; if (s.out && !out) stat.caught++; out = s.out; if (s.aloft && !aloft) stat.rides++; aloft = s.aloft; if (s.inside < 0.05) fail(`inside him ${s.inside}`);
    if (s.goal !== goal) { goal = s.goal; best = 99; since = Date.now(); } const stop = s.eye === "warn" || s.eye === "open", near = s.goal >= 0 && s.d < 1.9;
    if (stop) { await free(); since = Date.now(); } else if (near) { await key("KeyW", false); await key("KeyD", false); if (s.pry) await key("KeyE", s.noise < 85); else await p.keyboard.press("KeyE"); if (Date.now() - since > 9000) { skip[goal] = s.time + 40; stat.stuck++; } }
    else { await key("KeyE", false); await key("ShiftLeft", s.noise < 35 && s.wakes < 5); await key("KeyC", s.noise > 72); await key("KeyW", s.noise < 94);
      if (s.d < best - 0.2) { best = s.d; since = Date.now(); } else if (Date.now() - since > 1300) { side = Date.now() + 500; since = Date.now(); best = s.d + 2; if (++turns > 9 && goal >= 0) { skip[goal] = s.time + 40; turns = 0; stat.stuck++; } await p.keyboard.press("Space"); } await key("KeyD", Date.now() < side); }
  } else if (s.view === "shop") {
    await free(); if (mem) nights++; if (mem) note(`night ${mem?.night + 1}: value ${mem?.earned.toFixed(0)}, woken ${mem?.wakes}, ${JSON.stringify(stat)}`); stat.caught = stat.stuck = stat.rides = 0; skip = {}; goal = -1;
    await p.waitForTimeout(500); let n = 0; while (n < 30 && await p.$("#page [data-buy]:not([aria-disabled=true])")) { const before = await p.evaluate(() => game.save.coins); await p.evaluate(() => { const b = [...document.querySelectorAll("#page [data-buy]:not([aria-disabled=true])")]; window.__b = b.length; }); await p.click("#page [data-buy]:not([aria-disabled=true])"); if (await p.evaluate(() => game.save.coins) === before) break; n++; }
    const c = await p.$$eval("#cards button b", (x) => x.map((e) => e.textContent)), k = Math.floor(Math.random() * 3); note(`  bought ${n}, coins left ${await p.evaluate(() => Math.round(game.save.coins))}, ${c.length ? "card " + c[k] : "no cards"}, gear ${await p.evaluate(() => Object.values(game.save.levels).reduce((a, b) => a + b, 0))}, giant ${await p.evaluate(() => game.save.giant)}`);
    if (c.length) await p.keyboard.press(`Digit${k + 1}`); else await p.click("#next"); const ok = await p.waitForFunction(() => game.view === "play", null, { timeout: 6000 }).catch(() => null); if (!ok) { fail("the next night did not start"); await p.screenshot({ path: `shots/marathon-${tag}.png` }); break; }
  } else if (s.view === "story") { note("the crown! story"); await p.waitForTimeout(3000); await p.click("#skip"); await p.waitForFunction(() => game.view === "shop"); }
  await p.waitForTimeout(25);
}
const heap = await p.evaluate(() => [Math.round(performance.memory.usedJSHeapSize / 1e6), game.renderer.info.memory.geometries, game.renderer.info.memory.textures]); note(`${nights} nights, heap ${heap[0]} MB, geometries ${heap[1]}, textures ${heap[2]}, ${bad} problems`); await b.close(); process.exit(bad ? 1 : 0);
