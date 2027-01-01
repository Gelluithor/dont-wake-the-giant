// Plays the real game with real key presses and clicks. The mouse's share (where to look) goes through game.look.
//   node test/play.mjs first|blown|shop|tricks|modes|camp|fps
import { chromium } from "playwright";
const name = process.argv[2] ?? "first", [width, height] = name === "fps" ? [1920, 1080] : [1280, 720];
const b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] });
const p = await b.newPage({ viewport: { width, height } }); p.setDefaultTimeout(25000);
let bad = 0; const check = (what, ok, extra = "") => { if (!ok) bad++; console.log(`[${name}]`, ok ? "ok  " : "FAIL", what, extra); };
p.on("console", (m) => { if (["error", "warning"].includes(m.type())) check(`console ${m.type()}`, false, m.text().slice(0, 400)); });
p.on("pageerror", (e) => check("page error", false, e.stack.slice(0, 500)));
const open = async () => { await p.goto(process.env.URL ?? "http://localhost:5180/"); await p.waitForFunction(() => window.game && game.view !== "load" && !document.getElementById("loading")); };
await open();
const shot = (n) => p.screenshot({ path: `shots/p-${name}-${n}.png` });
const S = () => p.evaluate(() => { const w = game.world; return { view: game.view, eye: w.eye, noise: w.noise, left: w.left, earned: w.earned, sold: w.sold, over: w.over, out: game.out, pos: game.player.pos.toArray(), mode: game.player.mode, aloft: game.player.aloft, carry: w.loot.filter((l) => l.state === "carried").map((l) => l.type), card: w.card, dream: w.dream, rounds: game.save.rounds, coins: game.save.coins, levels: { ...game.save.levels } }; });
const until = (f, a, ms = 25000) => p.waitForFunction(f, a, { timeout: ms, polling: 16 });
const text = (id) => p.textContent(id);
/** Steers with the look and holds W, letting go whenever he stirs, as a careful player does. */
async function goTo(t, { near = 1.3, secs = 40, flat = false, brave = false, how = "" } = {}) {
  const t0 = Date.now(); let held = false, d = 99, since = Date.now(), best = 99; if (how) await p.keyboard.down(how);
  while (Date.now() - t0 < secs * 1000) {
    const s = await p.evaluate((t) => { const P = game.player.pos, q = typeof t === "number" ? game.stage.posOf(t) : { x: t[0], y: t[1], z: t[2] }; game.look(Math.atan2(P.x - q.x, P.z - q.z), 0.3); return { f: Math.hypot(P.x - q.x, P.z - q.z), h: P.y - q.y, eye: game.world.eye, view: game.view, noise: game.world.noise, aloft: game.player.aloft > 0 }; }, t);
    d = flat ? s.f : Math.hypot(s.f, s.h); if (d < near || s.view !== "play" || s.aloft) break;
    const go = brave || !(s.eye === "warn" || s.eye === "open" || s.noise > 88); if (go !== held) { held = go; await (go ? p.keyboard.down("KeyW") : p.keyboard.up("KeyW")); }
    if (d < best - 0.3 || !go) { best = Math.min(best, d); since = Date.now(); } else if (Date.now() - since > 1200) { await p.keyboard.down("KeyD"); await p.keyboard.press("Space"); await p.waitForTimeout(450); await p.keyboard.up("KeyD"); since = Date.now(); best = d + 2; }
    await p.waitForTimeout(16);
  }
  await p.keyboard.up("KeyW"); if (how) await p.keyboard.up(how); return d < near;
}
const HOME = [19, 0, 31];
const nearest = (types) => p.evaluate((types) => { const P = game.player.pos; return game.world.loot.filter((l) => l.state === "there" && types.includes(l.type)).sort((a, b) => game.stage.posOf(a.id).distanceTo(P) - game.stage.posOf(b.id).distanceTo(P))[0]?.id ?? -1; }, types);
const night = async (set, card = "", g = 0, mode = "night") => { await p.evaluate(async ([set, card, g, mode]) => { game.set(set); await game.start(g, mode, card); }, [set, card, g, mode]); await until(() => game.view === "play"); };
const step = async () => { await p.keyboard.press("KeyW", { delay: 60 }); };
const run = {
  async first() {
    const step_ = () => p.evaluate(() => game.lesson?.done ? "done" : game.lesson?.step.id ?? ""), learnt = (from) => until((f) => !game.lesson || game.lesson.done || game.lesson.step.id !== f, from, 20000).then(() => check(`learnt: ${from}`, true), () => check(`learnt: ${from}`, false));
    check("the game opens on the title", (await S()).view === "menu" && (await text("#mPlay")) === "Play"); await shot("0-menu");
    await p.keyboard.press("ArrowDown"); check("arrows move through the menu", await p.evaluate(() => document.activeElement.id === "mFriends")); await p.click("#mSettings"); check("settings open", await p.isVisible("#pause") && !(await p.isVisible("#home"))); await p.keyboard.press("Escape"); check("and close", !(await p.isVisible("#pause")));
    await p.click("#mPlay"); await until(() => game.view === "play"); let s = await S(); const left = s.left; check("the tutorial starts with looking", await step_() === "look"); await p.waitForTimeout(600); await shot("1");
    await p.mouse.move(600, 400); await p.mouse.down(); for (let i = 1; i < 30; i++) await p.mouse.move(600 + i * 14, 400); await p.mouse.up(); await learnt("look");
    const aim = () => p.evaluate(() => { const P = game.player.pos; return game.world.loot.filter((l) => l.state === "there" && ["crumb", "button", "coin"].includes(l.type)).sort((a, b) => game.stage.posOf(a.id).distanceTo(P) - game.stage.posOf(b.id).distanceTo(P))[0].id; });
    await goTo(0); await learnt("walk"); await p.keyboard.press("KeyE"); await learnt("steal"); await p.waitForTimeout(400); await shot("2-freeze");
    await p.evaluate(() => game.look(0.3, 0.2)); await p.keyboard.down("KeyW"); await until(() => game.world.eye === "open"); await p.waitForTimeout(700); await p.keyboard.up("KeyW"); s = await S(); check("moving under the first eye costs nothing", s.out <= 0 && s.carry.length === 1 && await step_() === "freeze"); await shot("3-eye");
    await until(() => game.world.eye === "sleep"); check("and is explained", /Once more/.test(await text("#lesson")), await text("#lesson p"));
    await p.keyboard.down("KeyS"); await until(() => game.world.eye === "warn"); await p.keyboard.up("KeyS"); await learnt("freeze"); await until(() => game.world.eye === "sleep");
    await goTo(HOME, { flat: true, near: 2 }); await learnt("sell"); await p.waitForTimeout(300); await shot("4-climb");
    const up = await p.evaluate(() => { const P = game.player.pos; return game.world.loot.filter((l) => l.state === "there" && ["crumb", "button", "coin"].includes(l.type) && game.stage.posOf(l.id).y > 2.5).sort((a, b) => game.stage.posOf(a.id).distanceTo(P) - game.stage.posOf(b.id).distanceTo(P))[0].id; });
    await goTo(up); await learnt("climb"); await shot("5-sneak"); await p.evaluate(() => game.look(game.yaw + 3.14, 0.2)); await p.keyboard.down("KeyC"); await p.keyboard.down("KeyW"); await learnt("sneak"); await p.keyboard.up("KeyW"); await p.keyboard.up("KeyC");
    for (let n = 0; n < 6 && (await S()).carry.length < 2; n++) { await goTo(await aim(), { secs: 20 }); await p.keyboard.press("KeyE"); await p.waitForTimeout(200); } s = await S(); check("two things in the bag", s.carry.length >= 2, s.carry.join()); await shot("6-haul");
    for (let n = 0; n < 3 && await step_() === "haul"; n++) await goTo(HOME, { flat: true, near: 2, secs: 25 }); s = await S(); check("no clock in the tutorial", s.left === left); await learnt("haul"); await p.waitForTimeout(500); await shot("7-done");
    await until(() => game.view === "shop"); await p.waitForTimeout(500); s = await S(); await shot("8-shop"); check("it pays for the first upgrade and counts as the first night", s.coins >= 15 && s.coins <= 40 && s.rounds === 1, `${s.coins}`); check("the burrow points at the upgrade", await p.evaluate(() => document.getElementById("shop").classList.contains("buyfirst")));
    await p.click("[data-buy=fence]"); s = await S(); check("bought", s.levels.fence === 1 && await p.evaluate(() => document.getElementById("shop").classList.contains("gofirst"))); await p.waitForTimeout(400);
    await p.click("#next"); await until(() => game.view === "play"); s = await S(); check("then a real night: clock, a wish, no card", s.left > 170 && s.card === "" && (await text("#job")).length > 5 && !(await p.isVisible("#lesson")), await text("#job")); await shot("9");
    await p.keyboard.press("Escape"); await p.click("#home"); await until(() => game.view === "shop"); await p.waitForTimeout(450); await p.keyboard.press("Escape"); check("Esc goes to the title", (await S()).view === "menu" && (await text("#mPlay")) === "Continue", await text("#mWhere"));
    const c = (await S()).coins; await p.click("#mLearn"); await until(() => game.view === "play"); check("the tutorial can be played again", await step_() === "look"); await p.waitForTimeout(400); await p.keyboard.press("Escape"); await p.waitForSelector("#home", { state: "visible" }); check("and skipped", /Skip/.test(await text("#home"))); await p.click("#home"); await until(() => game.view === "menu"); s = await S(); check("without changing progress", s.coins === c && s.rounds === 2, `${c} ${s.coins} ${s.rounds}`);
  },
  async blown() {
    await night({ rounds: 9, crowns: 0, giant: 1 }); await step(); const id = await nearest(["button", "coin", "crumb"]);
    await p.evaluate((i) => { const q = game.stage.posOf(i); game.put(q.x, q.y + 0.8, q.z); }, id); await p.waitForTimeout(500); await p.keyboard.press("KeyE"); await p.waitForTimeout(200); let s = await S(); check("carrying", s.carry.length === 1);
    await p.evaluate(() => { game.world.noise = 100; }); await p.keyboard.down("KeyW"); await until(() => game.out > 0); await p.waitForTimeout(500); await shot("1"); await p.keyboard.up("KeyW"); s = await S(); check("blown away without the loot", s.carry.length === 0);
    const t = Date.now(); await until(() => game.out <= 0); s = await S(); check("back at the burrow in about 3 s", Date.now() - t < 3200 && Math.hypot(s.pos[0] - 19, s.pos[2] - 31) < 8);
    await until(() => game.world.eye === "sleep"); s = await S(); check("it is quiet afterwards", s.noise < 32, s.noise.toFixed(0));
    // The perfect freeze: run through the warning, let go just before the eye opens.
    await until(() => !(game.world.rest > 0)); await p.keyboard.down("KeyW"); await p.evaluate(() => { game.world.noise = 99.9; }); await until(() => game.world.eye === "warn" && game.world.eyeLen - game.world.eyeT < 0.25); await p.keyboard.up("KeyW");
    await until(() => game.world.nice?.me >= 1 || game.world.eye === "sleep"); check("letting go at the last moment is a perfect freeze", await p.evaluate(() => !!game.world.combo && Object.values(game.world.combo).some((v) => v >= 1)), await text("#shout")); await shot("2-perfect");
  },
  async shop() {
    await p.evaluate(() => game.set({ rounds: 5, giant: 1, crowns: 0, coins: 5000, levels: {} })); await p.waitForTimeout(500);
    await p.click("[data-buy=fence]"); let s = await S(); check("x1 buys one", s.levels.fence === 1);
    await p.click("#amount [data-n='5']"); await p.click("[data-buy=fence]"); s = await S(); check("x5 buys five", s.levels.fence === 6);
    await p.click("#amount [data-n=max]"); await p.click("[data-buy=bag]"); s = await S(); check("MAX spends what it can", s.levels.bag > 8 && s.coins >= 0, `bag ${s.levels.bag}, ${s.coins.toFixed(0)} left`); await shot("1");
    const before = await S(); await p.waitForTimeout(600); await open(); await p.click("#mPlay"); await until(() => game.view === "shop"); s = await S(); check("a reload keeps everything", JSON.stringify(s.levels) === JSON.stringify(before.levels) && Math.abs(s.coins - before.coins) < 1, s.view); await p.waitForTimeout(400);
    const cards = await p.$$("#cards button"); check("three cards", cards.length === 3); const t = Date.now(); await cards[1].click(); await until(() => game.view === "play"); s = await S(); check("a card starts the night at once", Date.now() - t < 3000 && !!s.card, `${Date.now() - t} ms, ${s.card}`); await shot("2");
    await p.keyboard.press("Escape"); await p.waitForTimeout(150); const l1 = (await S()).left; await p.waitForTimeout(600); check("Esc pauses", (await S()).left === l1 && await p.isVisible("#pause")); await shot("3-pause"); await p.click("#home"); await until(() => game.view === "shop"); check("go home", true);
    await p.waitForTimeout(450); await p.keyboard.press("Digit3"); await until(() => game.view === "play"); check("key 3 picks a card too", !!(await S()).card);
    for (const t of ["shelf", "friends"]) { await step(); await p.evaluate(() => { game.world.left = 0.01; }); await until(() => game.view === "shop"); await p.click(`[data-tab=${t}]`); await p.waitForTimeout(300); await shot(t); if (t === "shelf") { await p.click("[data-tab=gear]").catch(() => {}); await p.waitForTimeout(300); await p.click("#cards button"); await until(() => game.view === "play"); } }
  },
  async tricks() {
    const all = Object.fromEntries("fence bag boots feet gloves cloth pocket padding arms double rats nerves lullaby hook crowbar appraiser cart glider sheep return collector market throw lift warning touch king powder chance cloak".split(" ").map((k) => [k, 20]));
    await night({ rounds: 30, giant: 6, crowns: 5, levels: all }); await step(); await p.waitForTimeout(400); await shot("1");
    await p.keyboard.press("KeyF"); await p.waitForTimeout(250); check("F puts down a sheep", await p.evaluate(() => !!game.world.sheep)); await p.keyboard.press("KeyG"); await p.waitForTimeout(250); check("G throws powder", await p.evaluate(() => JSON.stringify(game.world).includes("powder")));
    await p.evaluate(() => { game.put(17.8, 1, 25.4); game.look(0.3, 0.16); }); await p.waitForTimeout(500); let y = (await S()).pos[1]; const q0 = (await S()).pos; let s; for (const a of [0.16, 0.05, -0.05, 0.3]) { await p.evaluate((a) => game.look(0.3, a), a); await p.waitForTimeout(120); if (await p.isVisible("#aim")) break; } await p.keyboard.press("KeyQ"); await p.waitForTimeout(900); s = await S(); check("Q pulls you to where it caught", Math.hypot(s.pos[0] - q0[0], s.pos[1] - q0[1], s.pos[2] - q0[2]) > 4 && s.pos[1] > y + 1, `${q0.map((v) => v.toFixed(1))} to ${s.pos.map((v) => v.toFixed(1))}`); await shot("2");
    await p.evaluate(() => game.put(3, 20, 3)); await p.waitForTimeout(150); await p.keyboard.down("Space"); await p.waitForTimeout(450); y = (await S()).pos[1]; await p.waitForTimeout(400); s = await S(); check("holding space glides", y - s.pos[1] < 2.2, (y - s.pos[1]).toFixed(1)); await shot("3"); await p.keyboard.up("Space"); await p.waitForTimeout(1500);
    const id = await nearest(["crumb", "button", "coin"]); await p.evaluate((i) => { const q = game.stage.posOf(i); game.put(q.x, q.y + 0.8, q.z); }, id); await p.waitForTimeout(500); await p.keyboard.press("KeyE"); await p.waitForTimeout(200); const had = (await S()).carry.length; await p.keyboard.press("KeyR"); await p.waitForTimeout(300); check("R throws loot", had >= 1 && (await S()).carry.length < had, `${had}`);
    // The dream cookie and the sack.
    await p.evaluate(() => { const c = game.world.cookie; if (c) c.at = game.world.time; }); await p.evaluate(() => { if (game.world.cookie) game.world.cookie.there = true; const q = game.stage.posOf(game.world.cookie.spot); game.put(q.x, q.y + 0.8, q.z); }); await until(() => game.world.dream > 0); check("walking into the cookie starts the dream", true); await p.waitForTimeout(700); await shot("4-dream");
    const sack = await nearest(["sack"]); if (sack >= 0) { await p.evaluate((i) => { const q = game.stage.posOf(i); game.put(q.x, q.y + 0.8, q.z); }, sack); await p.waitForTimeout(500); await shot("5-sack"); await p.keyboard.press("KeyE"); await p.waitForTimeout(300); check("the sack is in the bag", (await S()).carry.includes("sack")); await p.evaluate(() => game.put(19, 1, 31)); await until(() => !game.world.loot.some((l) => l.type === "sack" && l.state === "carried")); await p.waitForTimeout(1100); check("it opens at home", /JACKPOT|purse|spoon|sock|lunch/.test(await text("#shout")), await text("#shout")); await shot("6"); }
    await p.evaluate(() => { game.world.left = 30.2; }); await until(() => game.world.left < 29.5); await p.waitForTimeout(600); check("dawn rush", await p.evaluate(() => document.getElementById("top").classList.contains("dawn"))); await p.evaluate(() => { game.world.left = 5; }); await p.waitForTimeout(1500); await shot("7-dawn");
  },
  async camp() {
    const L = { fence: 20, bag: 20, boots: 10 }; await night({ rounds: 9, giant: 1, crowns: 0, levels: L }); await step();
    const pads = [[19.4, 14], [-1, 8.6], [14.6, 30.4], [11.5, -15]], to = [[3.5, 1], [17.6, 26.4], [1.5, -10.5], [17.8, 27]];
    for (let i = 0; i < 4; i++) {


      await p.evaluate((i) => { const q = game.campAt(i); game.put(q.x + (i === 3 ? -2.2 : 2.2), q.y + 1.5, q.z + 0.3); }, i); await p.waitForTimeout(700); if (i < 2) await shot(`${i}`);
      const q = await p.evaluate((i) => game.campAt(i).toArray(), i); await goTo(q, { near: 0.9, secs: 5, brave: true }); await until(() => game.player.aloft > 0, null, 4000).then(() => check(`shortcut ${i + 1} takes you`, true), () => check(`shortcut ${i + 1} takes you`, false));
      await p.waitForTimeout(700); if (i > 1) await shot(`${i}`); await until(() => game.player.aloft <= 0 && game.player.mode === "walk", null, 6000).catch(() => {}); const s = await S(); check("and puts you down where it says", Math.hypot(s.pos[0] - to[i][0], s.pos[2] - to[i][1]) < 3.5, s.pos.map((v) => v.toFixed(1)).join()); check("nobody woke up", s.eye === "sleep");
    }
  },
  async modes() {
    await p.evaluate(() => game.set({ rounds: 90, giant: 6, crowns: 6, finale: true, levels: { fence: 20 } })); await p.waitForTimeout(500);
    await p.click("#nights [data-mode=daily]"); await p.waitForTimeout(150); await p.click("#next"); await until(() => game.view === "play"); let s = await S(); check("daily: one card for everybody", !!s.card, s.card); await shot("daily"); await step(); await p.evaluate(() => { game.world.left = 0.01; }); await until(() => game.view === "shop"); await p.waitForTimeout(450);
    await p.click("#nights [data-mode=endless]"); await p.waitForTimeout(150); await p.click("#next"); await until(() => game.view === "play"); s = await S(); check("endless: no card", s.card === ""); await shot("endless"); await p.keyboard.press("Escape"); await p.click("#home"); await until(() => game.view === "shop");
    // Every crown, one after another, and the finale.
    const ids = await p.evaluate(() => game.upgrades.map((u) => [u.id, u.giant]));
    for (let g = 1; g <= 6; g++) {
      const levels = Object.fromEntries(ids.filter(([, k]) => k <= g).map(([id]) => [id, 13])); await night({ rounds: 20 * g, giant: g, crowns: g - 1, finale: false, levels }, "", g - 1); await step();
      const c = await p.evaluate(() => { const l = game.world.loot.find((l) => l.type === "crown"); const q = game.stage.posOf(l.id); game.put(q.x, q.y + 1.2, q.z + 0.5); return l.id; }); await p.keyboard.down("KeyE"); await until((c) => game.world.loot[c].state === "carried", c, 30000).catch(() => {}); await p.keyboard.up("KeyE"); s = await S(); check(`crown ${g} taken`, s.carry.includes("crown"), s.eye);
      await p.evaluate(() => game.put(19, 1, 31)); await until(() => game.world.crown); await p.evaluate(() => { game.world.left = Math.min(game.world.left, 0.01); }); await until(() => game.view === "story", null, 15000); await p.waitForTimeout(2500); await shot(`crown${g}`);
      await p.click("#skip"); await until(() => game.view === "shop"); const v = await p.evaluate(() => [game.save.giant, game.save.crowns, game.save.coins, !!game.save.finale]); check(`after crown ${g}`, v[1] === g && (g < 6 ? v[0] === g + 1 && v[2] === 0 : v[3]), v.join()); await p.waitForTimeout(450);
    }
  },
  async fps() {
    for (const g of [0, 2, 5]) { await night({ rounds: 90, giant: 6, crowns: 6, levels: { fence: 20, bag: 20, boots: 10 } }, "crumbs", g); await p.evaluate(() => game.look(0.3, 0.1)); await p.waitForTimeout(1500);
      const r = await p.evaluate(() => new Promise((ok) => { const t = []; let l = performance.now(); const f = (n) => { t.push(n - l); l = n; if (t.length < 300) requestAnimationFrame(f); else { t.shift(); t.sort((a, b) => a - b); ok({ mid: t[150], p95: t[284], worst: t.at(-1), calls: game.renderer?.info.render.calls, tris: game.renderer?.info.render.triangles }); } }; requestAnimationFrame(f); }));
      check(`giant ${g + 1} at 1080p`, r.mid < 17.5, `middle ${r.mid.toFixed(1)} ms, 95% ${r.p95.toFixed(1)}, worst ${r.worst.toFixed(0)}, ${r.calls} calls, ${r.tris} triangles`); }
  },
};
try { await run[name](); } catch (e) { check("finished", false, e.message.slice(0, 500)); await shot("fail").catch(() => {}); }
await b.close(); console.log(`[${name}]`, bad ? `${bad} problems` : "all good"); process.exit(bad ? 1 : 0);
