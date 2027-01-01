import test from "node:test";
import assert from "node:assert/strict";
import { Lesson, STEPS } from "../src/lesson.ts";
import type { Facts } from "../src/lesson.ts";
import { createWorld } from "../shared/rules.ts";

const dt = 1 / 60, idle: Facts = { yaw: 0, speed: 0, sneaking: false, height: 0, toLoot: 99 };
const run = (l: Lesson, w = createWorld({ tutorial: true }), f: Partial<Facts> = {}, secs = 1) => { for (let i = 0; i < secs * 60; i++) { if (l.update(dt, { ...idle, ...f }, w)) return true; if (l.wake) return false; } return false; };
const at = (id: string) => { const l = new Lesson(); l.at = STEPS.findIndex((s) => s.id === id); return l; };
const sell = (count: number) => ({ k: "sell", id: "me", count } as never);

test("nothing is learnt by standing still", () => { const l = new Lesson(); run(l, undefined, {}, 30); assert.equal(l.at, 0); });
test("every step passes by doing it, in order", () => {
  const l = new Lesson(), w = createWorld({ tutorial: true }), seen: string[] = [l.step.id];
  const next = (ok: boolean) => { assert.ok(ok, l.step.id); if (!l.done) seen.push(l.step.id); };
  run(l, w, { yaw: 0 }, dt); next(run(l, w, { yaw: 1 })); next(run(l, w, { toLoot: 2 }));
  l.event({ k: "pick", id: "me" } as never, "me"); next(run(l, w));
  assert.equal(run(l, w, { speed: 4 }, 3), false); assert.ok(l.wake, "walking wakes him"); l.event({ k: "open" } as never, "me"); l.event({ k: "close" } as never, "me"); next(run(l, w));
  l.event(sell(1), "me"); next(run(l, w)); next(run(l, w, { height: 3 })); next(run(l, w, { sneaking: true, speed: 1 }, 3)); l.event(sell(2), "me"); next(run(l, w));
  assert.ok(l.done); assert.deepEqual(seen, STEPS.map((s) => s.id));
});
test("moving under the open eye means trying again", () => {
  const l = at("freeze"), w = createWorld({ tutorial: true }); run(l, w, { speed: 4 }, 3); l.event({ k: "open" } as never, "me"); l.event({ k: "caught", id: "me" } as never, "me"); l.event({ k: "close" } as never, "me");
  assert.equal(run(l, w), false); assert.ok(l.hint); assert.equal(run(l, w, { speed: 4 }, 3), false); assert.ok(l.wake);
});
test("somebody else's practice does not count for who only stood there", () => {
  const l = at("freeze"); l.event({ k: "open" } as never, "me"); l.event({ k: "close" } as never, "me"); assert.equal(run(l), false); assert.equal(l.step.id, "freeze");
});
test("two at once has to happen in its own step", () => { const l = at("sneak"); l.event(sell(2), "me"); run(l, undefined, { sneaking: true, speed: 1 }, 3); assert.equal(l.step.id, "haul"); assert.equal(run(l), false); });
