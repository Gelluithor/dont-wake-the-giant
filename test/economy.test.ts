import test from "node:test";
import assert from "node:assert/strict";
import { ECONOMY, UPGRADES, UPGRADE, price, quote, short } from "../shared/economy.ts";
import { perksOf } from "../shared/perks.ts";
import { simulate } from "../tools/economy.ts";
test("30 upgrades, five a giant, in the order the plan gives", () => {
  assert.equal(UPGRADES.length, 30); for (let g = 1; g <= 6; g++) assert.equal(UPGRADES.filter((u) => u.giant === g).map((u) => u.tier).join(""), "ABCDE");
  assert.equal(price(UPGRADE.fence, 0), 15); assert.equal(price(UPGRADE.gloves, 1), Math.round(15 * 6 * 1.2)); assert.equal(price(UPGRADE.cloth, 0), 900);
  assert.ok(UPGRADES.every((u) => u.milestones.length === 4 && new Set(u.milestones).size === 4));
});
test("600 levels in about 190 rounds, never more than 2 rounds without a purchase", () => {
  for (const r of [0.6, 1, 1.5]) { const s = simulate(r); assert.equal(s.bought, 600); assert.ok(s.worst <= 2, `${r}x: ${s.worst}`); }
  const s = simulate(1); assert.ok(s.total > 175 && s.total < 205, String(s.total)); assert.ok(s.rounds[0] > 33 && s.rounds[0] < 43);
});
test("buying one, five and as many as possible", () => {
  const f = UPGRADE.fence; assert.deepEqual(quote(f, 0, 15, 1), { count: 1, cost: 15, ok: true }); assert.equal(quote(f, 0, 14, 1).ok, false);
  assert.equal(quote(f, 18, 1e9, 5).count, 2); const m = quote(f, 0, 100, "max"); assert.ok(m.ok && m.cost <= 100 && m.cost + price(f, m.count) > 100);
  assert.equal(quote(f, ECONOMY.maxLevel, 1e9, "max").ok, false); assert.deepEqual([999, 1200, 3400000, 5.6e9, 15000].map(short), ["999", "1.2K", "3.4M", "5.6B", "15K"]);
});
test("every upgrade changes something at every milestone or shows on screen", () => {
  const a = JSON.stringify(perksOf({})); const play = UPGRADES.filter((u) => JSON.stringify(perksOf({ [u.id]: 20 })) !== a).map((u) => u.id);
  for (const id of ["bag", "boots", "feet", "gloves", "pocket", "padding", "arms", "double", "nerves", "lullaby", "hook", "crowbar", "appraiser", "cart", "glider", "sheep", "return", "collector", "market", "throw", "lift", "warning", "powder", "chance", "cloak"]) assert.ok(play.includes(id), id);
});
