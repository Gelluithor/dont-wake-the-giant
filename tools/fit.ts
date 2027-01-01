// node tools/fit.ts: finds ECONOMY.richer so that each giant takes the planned number of rounds.
import { ECONOMY } from "../shared/economy.ts";
import { simulate } from "./economy.ts";
const want = [35, 35, 31, 27, 25, 38], R = ECONOMY.richer as number[];
for (let pass = 0; pass < 5; pass++) for (let g = 1; g < 6; g++) { let lo = 0.5, hi = 40; for (let i = 0; i < 24; i++) { R[g] = Math.sqrt(lo * hi); if ((simulate(1).rounds[g] ?? 999) > want[g]) lo = R[g]; else hi = R[g]; } R[g] = hi; }
console.log(R.map((v) => +v.toFixed(2)).join(", ")); for (const r of [0.6, 1, 1.5]) { const s = simulate(r); console.log(r, s.total, s.rounds.join(" "), "gap", s.worst); }
