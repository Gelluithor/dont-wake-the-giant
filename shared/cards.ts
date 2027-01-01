// Every night is different: before a raid the thief (or the one who leads the crew) picks one of three.
import type { LootType } from "./config.ts";
import { levelOf } from "./economy.ts";
import type { Levels } from "./economy.ts";
export interface Mods {
  decay: number; noise: number; warn: number; pay: number; seconds: number; speed: number; gravity: number;
  crumb: number; crumbBack: number; gold: number; weight: number; big: number; small: number; stack: number;
  /** How much his snore hides in its loud half, and betrays in its quiet half. */
  loud: number; hush: number;
  /** Seconds between hiccups, seconds before loot slips away, seconds lost to every catch. 0: does not happen. */
  hiccup: number; slip: number; cost: number; curios: number;
}
export const PLAIN: Mods = { decay: 1, noise: 1, warn: 0, pay: 1, seconds: 0, speed: 1, gravity: 1, crumb: 1, crumbBack: 1, gold: 1, weight: 1, big: 1, small: 1, stack: 1, loud: 0.6, hush: 1.2, hiccup: 0, slip: 0, cost: 0, curios: 0 };
export interface Card { id: string; name: string; text: string; tag: "calm" | "greed" | "move" | "nerve"; risk: 0 | 1 | 2; from: number; color: string; likes: string[]; mod: Partial<Mods> }
const c = (id: string, name: string, text: string, tag: Card["tag"], risk: Card["risk"], from: number, color: string, likes: string, mod: Partial<Mods>): Card => ({ id, name, text, tag, risk, from, color, likes: likes.split(" "), mod });
export const CARDS: Card[] = [
  c("tea", "Sleepy Tea", "Noise fades fast and he wakes slowly. Pays a little less.", "calm", 0, 0, "#3f8f86", "lullaby nerves warning", { decay: 1.6, warn: 0.5, pay: 0.85 }),
  c("crumbs", "Crumb Storm", "Crumbs are worth triple and fall again in seconds.", "greed", 0, 0, "#c9822f", "bag boots pocket", { crumb: 3, crumbBack: 0.3 }),
  c("light", "Light Sleeper", "Everything is louder tonight. Everything pays 60% more.", "nerve", 2, 0, "#b5382e", "boots padding cloak", { noise: 1.45, pay: 1.6 }),
  c("moon", "Moon Walk", "You weigh almost nothing. Jump high, land softly.", "move", 0, 3, "#5a63b8", "double glider hook", { gravity: 0.42 }),
  c("big", "Big Ones Only", "Earrings, rings, teeth and watches pay double. Small loot pays half.", "greed", 1, 3, "#8a4a9c", "crowbar arms lift", { big: 2, small: 0.5 }),
  c("sprint", "Short Night", "Ninety seconds. You run like the wind and everything pays 80% more.", "move", 2, 4, "#d0612c", "feet throw cart", { seconds: 90, speed: 1.35, pay: 1.8 }),
  c("snores", "Mighty Snores", "While he snores in, nobody hears you. Between snores he hears everything.", "calm", 1, 5, "#2f6f9c", "nerves gloves rats", { loud: 0.05, hush: 1.9, pay: 1.15 }),
  c("gold", "Gold Fever", "Golden loot is three times as likely. All of it weighs more.", "greed", 1, 6, "#c79a1e", "pocket arms touch", { gold: 3, weight: 1.5 }),
  c("allin", "All In", "Every extra piece counts twice for the multiplier. Get caught and dawn comes 45 seconds sooner.", "nerve", 2, 7, "#a02a5a", "bag chance king", { stack: 2, cost: 45 }),
  c("hiccups", "Hiccups", "Every few seconds he throws you in the air. Ride it. Pays 30% more.", "move", 1, 8, "#4f9a4a", "gloves glider double", { hiccup: 11, pay: 1.3 }),
  c("potato", "Hot Potato", "Loot pays double, but slips out of your bag after 40 seconds.", "nerve", 2, 10, "#c2452f", "feet hook throw", { slip: 40, pay: 2 }),
  c("map", "Treasure Map", "A curio for your shelf is out there for certain. Pays a little less.", "calm", 0, 6, "#9a7440", "collector appraiser market", { curios: 2, pay: 0.9 }),
];
export const CARD = Object.fromEntries(CARDS.map((x) => [x.id, x])) as Record<string, Card>;
const full = Object.fromEntries(CARDS.map((x) => [x.id, { ...PLAIN, ...x.mod }])) as Record<string, Mods>;
export const modsOf = (id: string) => full[id] ?? PLAIN;
/** Gear that suits a card pays 10% each once it is level 5, three at most. */
export const suits = (card: Card, l: Levels) => Math.min(3, card.likes.filter((id) => levelOf(l, id) >= 5).length);
export const SUIT = 0.1;
/** Three different cards for this night: always a safe one and a daring one. The same night always offers the same. */
export function deal(night: number, last: string, curiosLeft: boolean): Card[] {
  let s = (Math.imul(night + 11, 2654435761) ^ 0x5bd1e995) >>> 0; const dice = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pool = CARDS.filter((x) => x.from <= night && x.id !== last && (x.id !== "map" || curiosLeft)), out: Card[] = [];
  const draw = (ok: (x: Card) => boolean) => { const p = pool.filter((x) => !out.includes(x) && ok(x)); if (p.length) out.push(p[Math.floor(dice() * p.length)]); };
  const fresh = (x: Card) => !out.some((o) => o.tag === x.tag);
  draw((x) => x.risk === 0); draw((x) => x.risk === 2 && fresh(x)); draw(fresh); while (out.length < 3 && out.length < pool.length) draw(() => true);
  return out;
}
/** The daily giant has one card for the whole world. */
export const dailyCard = (day: number) => { const p = CARDS.filter((x) => x.id !== "map"); return p[(Math.imul(day, 7919) >>> 3) % p.length].id; };
export const isBig = (t: LootType) => t === "earring" || t === "ring" || t === "tooth" || t === "watch";
