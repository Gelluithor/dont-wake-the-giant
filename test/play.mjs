// Plays the real game with real key presses, one short scenario per run:
//   node test/play.mjs lesson|heavy|blow|head|end|mouse|fps
import { chromium } from "playwright";
const name = process.argv[2] ?? "lesson";
const b = await chromium.launch({ channel: name === "mouse" ? "chromium" : undefined, args: ["--use-angle=metal", "--enable-gpu", "--mute-audio"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.setDefaultTimeout(8000);
let bad = 0;
const check = (what, ok, extra = "") => { if (!ok) bad++; console.log(`[${name}]`, ok ? "ok  " : "FAIL", what, extra); };
p.on("console", (m) => { if (["error", "warning"].includes(m.type())) check(`console ${m.type()}`, false, m.text()); });
p.on("pageerror", (e) => check("page error", false, e.message));
await p.goto(process.env.URL ?? "http://localhost:5180/");
await p.waitForFunction(() => window.game);
await p.waitForTimeout(400);
const state = () => p.evaluate(() => { const g = window.game, w = g.world; return {
  eye: w.eye, noise: Math.round(w.noise), left: +w.left.toFixed(1), earned: w.earned, over: w.over, out: g.out, wakes: w.wakes,
  pos: g.player.pos.toArray().map((v) => +v.toFixed(1)), carry: w.loot.filter((l) => l.state === "carried").map((l) => l.type), paused: g.paused }; });
const shot = (n) => p.screenshot({ path: `shots/${n}.png` }).catch(() => p.screenshot({ path: `shots/${n}.png` }));
const key = (k, on) => on ? p.keyboard.down(k) : p.keyboard.up(k);
const eye = (e) => p.waitForFunction((x) => window.game.world.eye === x, e, { timeout: 20000 });
const LAIR = [19, 0, 31];
async function goTo(target, { how = "", secs = 25, near = 1.3 } = {}) {
  await key("KeyW", true); if (how) await key(how, true);
  const t0 = Date.now(); let held = true, s;
  while (Date.now() - t0 < secs * 1000) {
    s = await p.evaluate(([t, i]) => { const g = window.game, q = i === null ? { x: t[0], y: t[1], z: t[2] } : g.loot[i].pos, P = g.player.pos;
      g.look(Math.atan2(P.x - q.x, P.z - q.z), 0.35); return { d: Math.hypot(P.x - q.x, i === null ? 0 : P.y - q.y, P.z - q.z), eye: g.world.eye }; },
      typeof target === "number" ? [null, target] : [target, null]);
    if (s.d < near) break;
    const stop = s.eye === "warn" || s.eye === "open";
    if (stop === held) { held = !stop; await key("KeyW", held); }
    await p.waitForTimeout(16);
  }
  await key("KeyW", false); if (how) await key(how, false);
  return `${((Date.now() - t0) / 1000).toFixed(1)}s`;
}
/** Skips the lesson and puts the thief somewhere. */
const jumpTo = async (i, dy = 1.2) => {
  await p.evaluate(([i, dy]) => { const g = window.game; g.world.tutorialAt = -1; const q = g.loot[i].pos; g.put(q.x, q.y + dy, q.z); }, [i, dy]);
  await p.keyboard.press("KeyW", { delay: 40 }); await p.waitForTimeout(300);
};
const hold = async (type) => { // like a careful player: lets go when he stirs
  await key("KeyE", true); let on = true;
  for (let t = 0; t < 700; t++) {
    const s = await state(); if (s.carry.includes(type)) break;
    const stop = s.eye === "warn" || s.eye === "open"; if (stop === on) { on = !stop; await key("KeyE", on); }
    await p.waitForTimeout(16);
  }
  await key("KeyE", false); return (await state()).carry.includes(type);
};
const run = {
  async lesson() {
    await shot("1-start");
    const t = await goTo(0); await p.keyboard.press("KeyE"); await p.waitForTimeout(100);
    check("first crumb", (await state()).carry.length === 1, t);
    await key("KeyW", true); await eye("warn"); await p.waitForTimeout(500); await shot("2-warn");
    await eye("open"); await p.waitForTimeout(700); await shot("3-open"); await key("KeyW", false);
    let s = await state(); check("the lesson does not punish", s.carry.length === 1 && s.out <= 0);
    await eye("sleep"); await goTo(LAIR, { near: 2 }); await p.waitForTimeout(150); s = await state();
    check("sold at the burrow", s.earned === 1 && !s.carry.length, `${s.left}s left`);
  },
  async heavy() {
    await jumpTo(17); check("watch pried off", await hold("watch")); await p.waitForTimeout(300); await shot("4-heavy");
    await p.evaluate(() => window.game.put(13.8, 3.4, 8)); // the last stretch: off his hand and home
    const t = await goTo(LAIR, { near: 2, secs: 20 }); await p.waitForTimeout(150);
    const s = await state(); check("watch carried home solo", s.earned === 18, `${t}, woke him ${s.wakes}x`);
  },
  async blow() {
    await jumpTo(8); await p.keyboard.press("KeyE"); await p.waitForTimeout(100);
    check("button taken", (await state()).carry.length === 1);
    await p.evaluate(() => { window.game.world.noise = 97; });
    await key("ShiftLeft", true); await key("KeyW", true); await eye("open"); await p.waitForTimeout(650); await shot("5-blown");
    const s = await state(); check("blown away, loot lost", s.out > 0 && !s.carry.length);
    await p.waitForTimeout(700); await shot("6-flying"); await key("KeyW", false); await key("ShiftLeft", false);
    await p.waitForTimeout(2400); const e = await state();
    check("back at the burrow after 3s", e.out <= 0 && Math.hypot(e.pos[0] - 18.4, e.pos[2] - 27.5) < 1.5, e.pos.join());
    await p.evaluate(() => { window.game.world.noise = 100; window.game.world.eye = "sleep"; }); await p.keyboard.press("Space"); await eye("open"); await p.waitForTimeout(900);
    const f = await state(); check("standing still is safe", f.out <= 0);
  },
  async head() {
    await jumpTo(16, 0.6); check("tooth", await hold("tooth")); await shot("7-tooth");
    await p.evaluate(() => { window.game.put(3, 20, -18); window.game.look(0.3, 0.1); window.game.world.eye = "sleep"; window.game.world.noise = 100; });
    await p.keyboard.press("Space"); await eye("open"); await p.waitForTimeout(600); await shot("8-eye-close");
    const url = await p.evaluate(() => { const g = window.game, c = g.camera.clone(); c.position.set(7, 23, 3); c.lookAt(0, 15, -24); g.renderer.render(g.scene, c); return g.renderer.domElement.toDataURL("image/png"); });
    (await import("node:fs")).writeFileSync("shots/9-eye.png", Buffer.from(url.split(",")[1], "base64"));
  },
  async end() {
    await p.keyboard.press("KeyW", { delay: 60 }); await p.evaluate(() => { window.game.world.left = 1; });
    await p.waitForFunction(() => window.game.world.over); await p.waitForTimeout(200); await shot("10-results");
    const t = Date.now(); await p.keyboard.press("Enter"); await p.waitForFunction(() => !window.game.world.over);
    check("next round under 3s", Date.now() - t < 3000, `${Date.now() - t}ms`);
    await p.keyboard.press("Escape"); await p.waitForTimeout(150); await shot("11-pause"); check("pause stops", (await state()).paused);
    await p.click("#resume"); await p.waitForTimeout(200); check("resume", !(await state()).paused);
    await p.setViewportSize({ width: 900, height: 600 }); await p.waitForTimeout(200); await shot("12-small");
  },
  async mouse() {
    await p.mouse.move(640, 360); await p.mouse.click(640, 360); await p.waitForTimeout(300);
    check("a click locks the mouse", await p.evaluate(() => document.pointerLockElement?.id === "view"));
    const a = await p.evaluate(() => window.game.yaw); await p.mouse.move(760, 360, { steps: 6 }); await p.waitForTimeout(100);
    const c = await p.evaluate(() => window.game.yaw); check("the mouse turns the camera", c < a - 0.1, `${a.toFixed(2)} -> ${c.toFixed(2)}`);
    await p.evaluate(() => document.exitPointerLock()); await p.waitForTimeout(200);
    check("letting go of the mouse pauses", (await state()).paused);
  },
  async fps() { // on its own, nothing else running
    await p.setViewportSize({ width: 1920, height: 1080 });
    await p.evaluate(() => { window.f = []; let l = performance.now(); const k = (n) => { window.f.push(n - l); l = n; requestAnimationFrame(k); }; requestAnimationFrame(k); });
    await goTo(0); await p.keyboard.press("KeyE"); await key("KeyW", true); await eye("open"); await p.waitForTimeout(1500); await key("KeyW", false); await goTo(10, { secs: 6 });
    const r = await p.evaluate(() => { const a = window.f.slice(5).sort((x, y) => x - y); return { fps: +(1000 / (a.reduce((x, y) => x + y) / a.length)).toFixed(1), p99: +a[Math.floor(a.length * 0.99)].toFixed(1), worst: +a.at(-1).toFixed(1), frames: a.length }; });
    check("60 fps at 1080p", r.fps > 57 && r.worst < 60, JSON.stringify(r));
  },
};
await run[name](); await b.close(); process.exit(bad ? 1 : 0);
