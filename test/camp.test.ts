import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { CAMP } from "../shared/camp.ts";
import { Player } from "../src/player.ts";
import { setBody, setPose, worldSdf } from "../src/giant.ts";
import { MOVE } from "../shared/config.ts";
const drop = (x: number, z: number) => { const o = new THREE.Vector3(x, 34, z); for (let i = 0; i < 400; i++) { const d = worldSdf(o.x, o.y, o.z); if (d < 0.02) break; o.y -= Math.max(0.01, d * 0.6); } return o; };
test("every shortcut lands where it says, on all six giants, without going through him", () => {
  for (let g = 0; g < 6; g++) { setBody(g); setPose({ breath: 0, roll: 0, legL: 0, legR: 0 });
    for (const b of CAMP) {
      const a = drop(...b.from), c = drop(...b.to), p = new Player(); p.pos.copy(a).y += MOVE.radius; const v = c.clone(); v.y += MOVE.radius + 0.5; v.sub(p.pos).divideScalar(b.secs); v.y += (MOVE.gravity * b.secs) / 2; p.ride(v, b.secs);
      let inside = 0; for (let t = 0; t < b.secs + 1.5; t += 1 / 60) { p.step(1 / 60, { x: 0, y: 0, run: false, sneak: false, jump: false, yaw: 0 }, { speed: 1 }); if (t > 0.15 && t < b.secs - 0.1 && worldSdf(p.pos.x, p.pos.y, p.pos.z) < 0.1) inside++; }
      console.log(g + 1, b.name, "from", a.toArray().map((n) => n.toFixed(1)).join(), "to", c.toArray().map((n) => n.toFixed(1)).join(), "ended", p.pos.toArray().map((n) => n.toFixed(1)).join(), p.mode, "inside", inside);
      assert.ok(p.pos.distanceTo(c) < 3, `${g + 1} ${b.name}`); assert.equal(p.mode, "walk", `${g + 1} ${b.name} ${p.mode}`); assert.equal(inside, 0, `${g + 1} ${b.name} goes through him`);
    } }
});
