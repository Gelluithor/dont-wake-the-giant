// Every piece of loot on every giant can be reached from the burrow and carried back.
import test from "node:test";
import assert from "node:assert/strict";
import { SPOT_TYPES } from "../shared/config.ts";
import type { LootType } from "../shared/config.ts";
import { playNight } from "./bot.ts";
import { perksOf } from "../shared/perks.ts";
const giants = process.env.GIANT ? [Number(process.env.GIANT)] : [0, 1, 2, 3, 4, 5];
for (const giant of giants) SPOT_TYPES.forEach((type, i) => test(`giant ${giant + 1}, ${type} ${i}`, () => {
  let last = null;
  // Only this one thing is there tonight; the bot has to bring it home.
  for (let seed = 1; seed < 7; seed++) {
    const spots = SPOT_TYPES.map((t, k): LootType => (k === i ? t : "crumb"));
    last = playNight({ giant, seed, spots: type === "curio" ? SPOT_TYPES : spots, only: i, crown: type === "crown", seconds: 170, perks1: perksOf({ nerves: 20 }) });
    if (last.sold > 0) return;
  }
  assert.fail(`never got home: picked ${last!.picked}, stuck ${last!.stuck}`);
}));
// Once in six tries is luck. The crown decides everything, so nearly every try must get there.
for (const giant of giants) test(`giant ${giant + 1}, the crown nearly every time`, () => {
  let ok = 0; for (let seed = 1; seed <= 8; seed++) ok += playNight({ giant, seed, spots: SPOT_TYPES.map((t): LootType => (t === "crown" ? t : "crumb")), only: SPOT_TYPES.indexOf("crown"), crown: true, seconds: 170, perks1: perksOf({ nerves: 20 }) }).sold > 0 ? 1 : 0;
  assert.ok(ok >= 7, `${ok} of 8`);
});
