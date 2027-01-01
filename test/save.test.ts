import test from "node:test";
import assert from "node:assert/strict";
import { NewerSave, clean, fresh, merge } from "../src/save.ts";
test("rubbish never breaks a save", () => {
  for (const x of [null, 5, "x", [], {}, { v: "1" }]) assert.equal(clean(x), null);
  const s = clean({ v: 1, coins: NaN, giant: 99, levels: { fence: 400, hack: 9, bag: -3, feet: "7" }, curios: [1, 1, 99, "a"], best: null, told: 4 })!;
  assert.equal(s.coins, 0); assert.equal(s.giant, 6); assert.equal(s.levels.fence, 20); assert.equal(s.levels.hack, undefined); assert.equal(s.levels.bag, undefined); assert.deepEqual(s.curios, [1]); assert.deepEqual(s.told, []);
  assert.deepEqual(clean(JSON.parse(JSON.stringify(fresh()))), fresh()); assert.throws(() => clean({ v: 2 }), NewerSave);
});
test("the save that got further wins, coins are never doubled, the collection is joined", () => {
  const a = { ...fresh(), coins: 500, rounds: 3, curios: [1] }, b = { ...fresh(), coins: 20, rounds: 9, levels: { fence: 4 }, curios: [2], best: { night: 7, endless: 3, daily: { day: 5, score: 9 } } };
  const m = merge(a, b)!; assert.equal(m.coins, 20); assert.deepEqual(m.levels, { fence: 4 }); assert.deepEqual([...m.curios].sort(), [1, 2]); assert.deepEqual(merge(b, a), { ...m, curios: merge(b, a)!.curios }); assert.equal(merge(null, a), a); assert.equal(m.best.daily.score, 9);
});
