// Every piece of loot can be walked and climbed to from the burrow, and carried back.
import test from "node:test";
import assert from "node:assert/strict";
import type * as THREE from "three";
import { MOVE } from "../shared/config.ts";
import { LAIR, LAIR_R, SPOTS, breathCurve, headToWorld, placeSpots, setBreath, worldSdf } from "../src/giant.ts";
import { Player } from "../src/player.ts";

const placed = placeSpots();
// The straight line to the earring ends under his jaw: the way up is over the beard and the cheek.
const VIA: Record<string, THREE.Vector3[]> = { earring: [headToWorld(3.6, -7, 8), headToWorld(4.8, -1.5, 6.5)] };
function travel(p: Player, to: { x: number; y: number; z: number }, near: number, flat: boolean, seed: number) {
  let best = 1e9, since = 0, detour = 0, side = 1, rnd = seed;
  for (let t = 0; t < 45; t += 1 / 60) {
    setBreath(breathCurve((t / 5) % 1));
    const d = Math.hypot(p.pos.x - to.x, flat ? 0 : p.pos.y - to.y, p.pos.z - to.z);
    if (d < near) return t;
    if (d < best - 0.05) { best = d; since = 0; } else since += 1 / 60;
    if (since > 1.2 && detour <= 0) { rnd = (rnd * 16807) % 2147483647; side = rnd % 2 ? 1 : -1; detour = 0.6 + (rnd % 100) / 40; since = 0; best = d + 3; }
    detour -= 1 / 60;
    const yaw = Math.atan2(p.pos.x - to.x, p.pos.z - to.z);
    p.step(1 / 60, { x: detour > 0 ? side : 0, y: detour > 0 ? 0.35 : 1, run: false, sneak: false, jump: false, yaw }, { speed: 1 });
    assert.ok(worldSdf(p.pos.x, p.pos.y, p.pos.z) > 0.1 && Number.isFinite(p.pos.x), "never inside the giant");
  }
  return Infinity;
}
SPOTS.forEach((s, i) => test(`${i} ${s.type}`, (t) => {
  let there = Infinity, back = Infinity;
  for (let seed = 1; seed < 8 && back === Infinity; seed++) {
    const p = new Player();
    there = 0;
    for (const v of VIA[s.type] ?? []) there += travel(p, v, 2, false, seed * 31);
    there += travel(p, placed[i].pos, MOVE.reach - 0.1, false, seed * 7919);
    if (there < Infinity) back = travel(p, LAIR, LAIR_R - 0.5, true, seed * 104729);
  }
  t.diagnostic(`there ${there.toFixed(1)}s, back ${back.toFixed(1)}s`);
  assert.ok(there < 60 && back < 60);
}));
