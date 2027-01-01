// node tools/progress.ts <giant 0-5> [nights] [careless]: what the bot brings home at the start, middle and end of a giant, with the gear a player has by then.
import { playNight } from "../test/bot.ts";
import { UPGRADES } from "../shared/economy.ts";
import { perksOf } from "../shared/perks.ts";
const careless = process.argv[4] === "careless";
const g = Number(process.argv[2] ?? 0), n = Number(process.argv[3] ?? 8);
for (const [when, own] of [["start", 0], ["middle", 7], ["crown", 13]] as const) {
  const levels = Object.fromEntries(UPGRADES.filter((u) => u.giant <= g + 1).map((u) => [u.id, u.giant <= g ? 13 : own]));
  const all = Array.from({ length: n }, (_, i) => playNight({ giant: g, seed: i * 13 + 5, extras: true, careless, curios: [0, 1, 2], perks1: perksOf(levels) }));
  const mean = (f: (x: (typeof all)[0]) => number) => (all.reduce((s, x) => s + f(x), 0) / n).toFixed(1);
  console.log(`giant ${g + 1} ${when.padEnd(6)} value ${mean((x) => x.value)} sold ${mean((x) => x.sold)} woken ${mean((x) => x.wakes)} caught ${mean((x) => x.caught)} wishes ${mean((x) => x.jobs)}`);
}
