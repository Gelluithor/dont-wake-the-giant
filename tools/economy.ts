// node tools/economy.ts: 600 levels played out at 0.6x, 1x and 1.5x of the expected pay.
import { ECONOMY, UPGRADES, coinsFor, giantLevels, price } from "../shared/economy.ts";
import type { Levels } from "../shared/economy.ts";
/** Buys the cheapest thing on offer and goes for the crown as soon as it may. */
export function simulate(rate: number) {
  const levels: Levels = {}, rounds: number[] = [];
  let coins = 0, gap = 0, worst = 0, giant = 1, total = 0, bought = 0;
  const skill = () => UPGRADES.reduce((m, u) => ("CDE".includes(u.tier) ? m * (1 + ECONOMY.skillPerLevel * (levels[u.id] ?? 0)) : m), 1);
  const offer = () => UPGRADES.filter((u) => u.giant <= giant && (levels[u.id] ?? 0) < ECONOMY.maxLevel).map((u) => ({ u, cost: price(u, levels[u.id] ?? 0) })).sort((a, b) => a.cost - b.cost)[0];
  while (bought < 600 && total < 2000) {
    total++; rounds[giant - 1] = (rounds[giant - 1] ?? 0) + 1;
    coins += ECONOMY.firstRound * rate * coinsFor(levels, giant) * skill();
    if (total === 1) coins = Math.max(coins, ECONOMY.firstRoundMinimum);
    let some = false;
    for (let o = offer(); o && o.cost <= coins; o = offer()) { coins -= o.cost; levels[o.u.id] = (levels[o.u.id] ?? 0) + 1; bought++; some = true; }
    gap = some ? 0 : gap + 1; worst = Math.max(worst, gap);
    if (giant < 6 && giantLevels(levels, giant) >= ECONOMY.crownLevels) { giant++; coins = 0; }
  }
  return { rate, total, worst, rounds, bought };
}
if (process.argv[1]?.endsWith("economy.ts")) for (const r of [0.6, 1, 1.5]) { const s = simulate(r); console.log(`${r}x: ${s.bought} levels in ${s.total} rounds, per giant ${s.rounds.join(" ")}, most rounds without a purchase ${s.worst}`); }
