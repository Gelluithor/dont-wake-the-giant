import test from "node:test";
import assert from "node:assert/strict";
import { createWorld, step, grab, sell, carriedBy, loadOf } from "../shared/rules.ts";
import type { GameEvent, Report } from "../shared/rules.ts";
import { EYE, NOISE, multiplierFor } from "../shared/config.ts";

const DT = 1 / 60;
const idle: Report = { id: "a", emit: 0, bump: 0, moving: false, prying: -1, out: false };
const run: Report = { ...idle, emit: NOISE.run, moving: true };
function until(w: any, r: Report, stop: () => boolean, max = 60) {
  const ev: GameEvent[] = [];
  for (let t = 0; t < max && !stop(); t += DT) step(w, DT, [r], ev, () => 0.5);
  return ev;
}

test("running wakes him, sneaking never does, resting quiets him", () => {
  const w = createWorld(["crumb"]);
  until(w, { ...idle, emit: NOISE.sneak, moving: true }, () => false, 60);
  assert.equal(w.noise, 0);
  until(w, run, () => w.eye === "warn", 30);
  assert.equal(w.eye, "warn");
  const w2 = createWorld(["crumb"]); w2.noise = 50;
  until(w2, idle, () => false, 5);
  assert.ok(w2.noise < 35);
});

test("moving under the open eye loses the loot, freezing keeps it", () => {
  for (const [r, kept] of [[run, 0], [idle, 1]] as const) {
    const w = createWorld(["crumb"]); const ev: GameEvent[] = [];
    grab(w, "a", 0, ev);
    assert.equal(carriedBy(w, "a").length, 1);
    w.noise = 100;
    const all = until(w, r, () => w.eye === "closing");
    assert.equal(carriedBy(w, "a").length, kept);
    assert.equal(all.filter((e) => e.k === "caught").length, kept ? 0 : 1);
    assert.equal(w.noise, NOISE.afterWake);
  }
});

test("warnings get shorter but never under the minimum", () => {
  const w = createWorld(["crumb"], { seconds: 999 }); const lens: number[] = [];
  for (let i = 0; i < 9; i++) {
    w.noise = 100;
    const ev = until(w, idle, () => w.eye === "open"); until(w, idle, () => w.eye === "sleep");
    lens.push((ev.find((e) => e.k === "warn") as any).len);
  }
  assert.equal(lens[0], EYE.warn);
  assert.ok(lens[1] < lens[0]);
  assert.equal(Math.min(...lens), EYE.warnMin);
});

test("the first lesson never punishes and does not count as a wake", () => {
  const w = createWorld(["crumb"], { tutorial: true }); const ev: GameEvent[] = [];
  grab(w, "a", 0, ev);
  const all = until(w, { ...run, emit: 0 }, () => w.eye === "closing");
  assert.ok(all.some((e) => e.k === "caught" && e.safe));
  assert.equal(carriedBy(w, "a").length, 1);
  assert.equal(w.wakes, 0);
});

test("prying keeps its progress; heavy loot one at a time; more loot pays more", () => {
  const w = createWorld(["tooth", "watch", "crumb"]); const ev: GameEvent[] = [];
  const pry = (n: number) => ({ ...idle, moving: true, prying: n });
  until(w, pry(0), () => false, 2);
  const half = w.loot[0].pry; assert.ok(half > 1.9 && half < 2.1);
  until(w, idle, () => false, 1); assert.equal(w.loot[0].pry, half);
  until(w, pry(0), () => w.loot[0].state === "carried", 5);
  assert.equal(w.loot[0].by, "a");
  until(w, pry(1), () => false, 4); assert.equal(w.loot[1].state, "there");
  grab(w, "a", 2, ev);
  assert.ok(loadOf(w, "a").speed < 0.6);
  sell(w, "a", ev);
  assert.equal(w.earned, Math.round(15 * 1.25));
  assert.equal(multiplierFor(1), 1); assert.equal(multiplierFor(50), 3);
});

test("sold small loot comes back, the round ends", () => {
  const w = createWorld(["crumb", "ring"], { seconds: 40 }); const ev: GameEvent[] = [];
  grab(w, "a", 0, ev); sell(w, "a", ev);
  until(w, idle, () => false, 30); assert.equal(w.loot[0].state, "there");
  const end = until(w, idle, () => w.over, 30);
  assert.ok(end.some((e) => e.k === "over")); assert.equal(w.left, 0);
});
