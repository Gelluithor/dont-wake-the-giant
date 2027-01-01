// A wild thief runs, jumps and turns at random on every giant, through all his tricks: never inside him, never stuck, never lost.
import test from "node:test";
import assert from "node:assert/strict";
import { createWorld, poseOf, step } from "../shared/rules.ts";
import { MOVE } from "../shared/config.ts";
import { breathCurve, setBody, setPose, worldSdf } from "../src/giant.ts";
import { Player } from "../src/player.ts";
const giants = process.env.GIANT ? [Number(process.env.GIANT)] : [0, 1, 2, 3, 4, 5];
for (const g of giants) test(`giant ${g + 1}`, () => {
  let squeezed = 0, leaps = 0;
  for (let s = 1; s <= 12; s++) {
    setBody(g); let r = s * 7919 + g; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const w = createWorld({ giant: g, seed: s, extras: true }), p = new Player(); let yaw = rnd() * 6, run = true, jump = false; p.pos.set((rnd() - 0.5) * 12, 26, (rnd() - 0.5) * 40); p.mode = "air";
    for (let i = 0; i < 60 * 90; i++) {
      step(w, 1 / 60, [], []); const q = poseOf(w); setPose({ breath: breathCurve(w.breath), roll: q.roll, legL: q.legL, legR: q.legR });
      if (i % 40 === 0) { yaw += (rnd() - 0.5) * 3; run = rnd() > 0.3; jump = rnd() > 0.6; }
      const was = p.pos.clone(); p.step(1 / 60, { x: 0, y: 1, run, sneak: false, jump: jump && i % 40 === 0, yaw }, { speed: 1 });
      const d = worldSdf(p.pos.x, p.pos.y, p.pos.z); assert.ok(d > 0.03, `inside at ${p.pos.toArray().map((v) => v.toFixed(1))} seed ${s} step ${i}: ${d.toFixed(2)}`); if (d < MOVE.radius * 0.6) squeezed++;
      if (p.pos.distanceTo(was) > 1.2) leaps++; assert.ok(p.pos.y < 60 && p.pos.y > -3);
    }
  }
  console.log(`giant ${g + 1}: squeezed ${squeezed} of 64800 steps, sudden leaps ${leaps}`); assert.ok(squeezed < 200 && leaps < 30);
});
