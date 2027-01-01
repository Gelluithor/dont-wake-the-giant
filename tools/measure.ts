// node tools/measure.ts <giant 0-5> [nights] [card|old]: what the bot brings home in an ordinary round.
import { playNight } from "../test/bot.ts";
const g = Number(process.argv[2] ?? 0), nights = Number(process.argv[3] ?? 6);
const card = process.argv[4] ?? "";
const all = Array.from({ length: nights }, (_, i) => playNight({ giant: g, seed: i + 11, extras: card !== "old", card, curios: [0, 1, 2] }));
const mean = (f: (n: (typeof all)[0]) => number) => +(all.reduce((s, n) => s + f(n), 0) / all.length).toFixed(1);
const kinds: Record<string, number> = {}; for (const n of all) for (const p of n.picked) kinds[p] = (kinds[p] ?? 0) + 1;
console.log(`giant ${g + 1} ${card}: value ${mean((n) => n.value)} [${all.map((n) => Math.round(n.value)).join(" ")}] jobs ${mean((n) => n.jobs)} sold ${mean((n) => n.sold)} woken ${mean((n) => n.wakes)} caught ${mean((n) => n.caught)} stuck ${mean((n) => n.stuck)} tricks ${mean((n) => n.quirks)}`, JSON.stringify(kinds));
