// What the fence asks for tonight. One wish after another, each worth more than the last.
import type { LootType } from "./config.ts";
export interface Job { id: string; goal: number; have: number; n: number; of: LootType | null }
export const JOB_PAY = [8, 12, 18];
interface Kind { id: string; goal: number; text: (j: Job) => string; of?: LootType[]; needs?: "extras" | "early" }
const many: Partial<Record<LootType, string>> = { crumb: "beard crumbs", button: "shirt buttons", coin: "coins", earring: "earring", ring: "ring" };
export const KINDS: Kind[] = [
  { id: "trip", goal: 5, text: (j) => `Bring ${j.goal} pieces home in one trip` },
  { id: "kind", goal: 3, of: ["crumb", "button", "coin"], text: (j) => `Bring home ${j.goal} ${many[j.of!]}` },
  { id: "shiny", goal: 1, of: ["earring", "ring"], text: (j) => `Bring home an ${many[j.of!]}`.replace("an ring", "a ring") },
  { id: "heavy", goal: 1, text: () => "Bring home a tooth or a pocket watch" },
  { id: "perfect", goal: 1, text: () => "Freeze at the very last moment" },
  { id: "early", goal: 4, needs: "early", text: (j) => `Sell ${j.goal} pieces in the first minute` },
  { id: "quiet", goal: 5, text: (j) => `Sell ${j.goal} pieces without waking him` },
  { id: "sack", goal: 1, text: () => "Find the mystery sack and sell it" },
  { id: "cookie", goal: 1, text: () => "Find the dream cookie and eat it" },
  { id: "dawn", goal: 4, text: (j) => `Sell ${j.goal} pieces in the dawn rush` },
];
export const jobText = (j: Job) => KINDS.find((k) => k.id === j.id)?.text(j) ?? "";
