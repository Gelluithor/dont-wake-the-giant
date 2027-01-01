// The rules of a night: noise, the eye, loot and every giant's trick. No DOM, no three.js and
// plain data only: the same code runs on the page (solo) and in patch's game server (co-op).
import {
  BREATH_SECONDS, COINS_PER_VALUE, CREW_PAY, DAWN, LIGHTER, DREAM, ENDLESS, EYE, GOLD, LOOT, LOST_RESPAWN, MOVE, MULTIPLIER, NOISE,
  PERFECT, PLACES, QUIRK, REST, ROUND_SECONDS, SACK, SPOT_TYPES, TEAM_REACH,
} from "./config.ts";
import type { LootType } from "./config.ts";
import { CARD, SUIT, isBig, modsOf } from "./cards.ts";
import { GIANTS } from "./giants.ts";
import { JOB_PAY, KINDS } from "./jobs.ts";
import type { Job } from "./jobs.ts";
import { NO_PERKS } from "./perks.ts";
import type { Perks } from "./perks.ts";

export type EyeState = "sleep" | "warn" | "open" | "closing";
export type Mode = "night" | "daily" | "endless";

export interface Loot {
  id: number;
  type: LootType;
  state: "there" | "carried" | "air" | "gone";
  by: string | null;
  gold: boolean;
  /** Which piece of the collection, or -1. */
  curio: number;
  /** Seconds of prying done. It stays when you let go. */
  pry: number;
  /** Seconds until it is back (or lands, in the air). -1: not coming back. */
  back: number;
  /** Where it lies when somebody threw it, instead of its own spot. */
  at: [number, number, number] | null;
  /** World time when it slips out of the bag (Hot Potato), or 0. */
  until: number;
}

export interface World {
  mode: Mode;
  giant: number;
  time: number;
  left: number;
  over: boolean;
  noise: number;
  eye: EyeState;
  eyeT: number;
  eyeLen: number;
  wakes: number;
  safeEye: boolean;
  /** In the tutorial: when he wakes for practice. -1 in every real night. */
  tutorialAt: number;
  breath: number;
  caught: string[];
  loot: Loot[];
  /** Loot value brought home, already multiplied. Everyone turns it into their own coins. */
  earned: number;
  sold: number;
  best: number;
  crown: boolean;
  lives: number;
  heat: number;
  wanted: LootType[];
  /** His trick: what it is doing, for how long, and when the next one comes. */
  quirk: { on: "" | "build" | "act"; t: number; next: number; side: number; hush: number };
  dog: { x: number; z: number; to: number; alert: number; bark: number; dir: number } | null;
  peek: { x: number; z: number } | null;
  sheep: { x: number; y: number; z: number; left: number; safe: number } | null;
  /** How long the crew is safe under this opening of the eye. */
  cover: number;
  safe: Record<string, number>;
  creep: Record<string, number>;
  chances: Record<string, number>;
  cool: Record<string, { sheep: number[]; powder: number[] }>;
  perks: Record<string, Perks>;
  rng: number;
  /** Tonight's card, and how many pieces of the picker's gear suit it. */
  card: string;
  suited: number;
  /** Jobs, sack, cookie, rhythm, dawn: everything after the very first night. */
  extras: boolean;
  job: Job | null;
  jobs: string[];
  /** The dream cookie lies at this spot; `at`: world time when it turns up. */
  cookie: { spot: number; at: number; there: boolean } | null;
  dream: number;
  rest: number;
  hic: number;
  moved: Record<string, number>;
  combo: Record<string, number>;
  judged: boolean;
  nice: boolean;
  /** Sacks since the last jackpot. */
  pity: number;
}

/** What each thief did since the last step. */
export interface Report {
  id: string;
  x: number; y: number; z: number;
  /** Noise per second from moving. */
  emit: number;
  /** One-off noise from jumps and landings. */
  bump: number;
  moving: boolean;
  sneaking: boolean;
  /** Standing on the ground rather than on the giant. */
  ground: boolean;
  /** Loot being pried, or -1. */
  prying: number;
  /** Flying through the air: cannot be caught again. */
  out: boolean;
}

export type Act =
  | { k: "grab"; loot: number }
  | { k: "sell"; at: "home" | "cart" }
  | { k: "throw"; from: [number, number, number]; to: [number, number, number]; secs: number; all: boolean }
  | { k: "sheep"; x: number; y: number; z: number }
  | { k: "powder" }
  | { k: "cookie" };

export type GameEvent =
  | { k: "warn"; len: number }
  | { k: "open"; safe: boolean; sheep: boolean }
  | { k: "close" }
  | { k: "caught"; id: string; safe: boolean; lost: number }
  | { k: "dodge"; id: string; left: number }
  | { k: "pick"; id: string; loot: number; type: LootType; count: number; gold: boolean; curio: number }
  | { k: "sell"; id: string; count: number; mult: number; value: number; curios: number[]; cart: boolean; gold: boolean; sack: number }
  | { k: "throw"; id: string; loot: number[]; from: [number, number, number]; to: [number, number, number]; secs: number }
  | { k: "land"; loot: number }
  | { k: "back"; loot: number }
  | { k: "quirk"; what: "build" | "act" | "end"; side: number }
  | { k: "stomp"; side: number }
  | { k: "bark"; x: number; z: number }
  | { k: "sheep"; x: number; y: number; z: number }
  | { k: "sheepGone"; blown: boolean }
  | { k: "powder"; id: string }
  | { k: "crown"; id: string }
  | { k: "perfect"; id: string; n: number }
  | { k: "job"; job: Job; value: number }
  | { k: "newJob" }
  | { k: "cookie"; spot: number }
  | { k: "dream"; id: string }
  | { k: "dreamEnd" }
  | { k: "dawn" }
  | { k: "sooner"; secs: number }
  | { k: "hic"; soon: boolean }
  | { k: "slip"; id: string; loot: number }
  | { k: "over" };

/** The world's own dice: the same seed plays the same night. */
function roll(w: World) {
  w.rng = (w.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(w.rng ^ (w.rng >>> 15), 1 | w.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (w: World, [a, b]: number[]) => a + roll(w) * (b - a);

export interface NewWorld {
  mode?: Mode; giant?: number; seed?: number; tutorial?: boolean; seconds?: number; spots?: LootType[];
  crown?: boolean;
  /** Pieces of the collection that may turn up tonight. */
  curios?: number[];
  card?: string; suited?: number; extras?: boolean; pity?: number;
  perks?: Record<string, Perks>;
}
export function createWorld(o: NewWorld = {}): World {
  const mode = o.mode ?? "night", giant = o.giant ?? 0, quirk = GIANTS[giant].quirk, perks = o.perks ?? {}, card = mode !== "endless" && CARD[o.card ?? ""] ? o.card! : "", m = modsOf(card);
  const w: World = {
    mode, giant, time: 0, left: mode === "endless" ? 0 : o.seconds ?? (m.seconds || ROUND_SECONDS), over: false,
    noise: 0, eye: "sleep", eyeT: 0, eyeLen: 0, wakes: 0,
    safeEye: false, tutorialAt: o.tutorial ? 1e9 : -1,
    breath: 0, caught: [], earned: 0, sold: 0, best: 0, crown: false,
    lives: mode === "endless" ? ENDLESS.lives : -1, heat: 0, wanted: [],
    quirk: { on: "", t: 0, next: 12, side: 1, hush: 0 },
    dog: quirk === "dog" ? { x: 17, z: -6, to: 0, alert: 0, bark: 0, dir: 0 } : null,
    peek: quirk === "peek" ? { x: 10, z: 8 } : null,
    sheep: null, cover: 0, safe: {}, creep: {}, chances: {}, cool: {}, perks: {}, rng: (o.seed ?? 1) | 0,
    loot: (o.spots ?? SPOT_TYPES).map((type, id) => ({ id, type, state: "there", by: null, gold: false, curio: -1, pry: 0, back: -1, at: null, until: 0 })),
    card, suited: o.suited ?? 0, extras: !!o.extras, job: null, jobs: [], cookie: null, dream: 0, rest: 0, hic: m.hiccup, moved: {}, combo: {}, judged: false, nice: false, pity: o.pity ?? 0,
  };
  for (const l of w.loot) if (canShine(l)) l.gold = roll(w) < GOLD.chance * m.gold;
  for (const l of w.loot) if (l.type === "crown" && !(o.crown && mode === "night")) l.state = "gone";
  for (const id of Object.keys(perks)) enter(w, id, perks[id]);
  const all = Object.values(perks), best = (f: (p: Perks) => number) => all.reduce((m, p) => Math.max(m, f(p)), 0);
  const lucky = best((p) => p.luckyGold);
  if (lucky && mode === "night") {
    const of = w.loot.filter((l, i) => i > 0 && l.type === (lucky === 3 ? "coin" : lucky === 2 ? "button" : "crumb"));
    if (of.length) of[Math.floor(roll(w) * of.length)].gold = true;
  }
  const kinds: LootType[] = ["button", "coin", "earring", "ring"];
  for (let i = mode === "night" ? best((p) => p.wanted) : 0; i > 0; i--) w.wanted.push(kinds.splice(Math.floor(roll(w) * kinds.length), 1)[0]);
  // Curios: a piece or two you do not have yet, in different corners each night.
  const places = w.loot.filter((l) => l.type === "curio"), pool = [...(o.curios ?? [])];
  for (const l of places) l.state = "gone";
  for (let i = mode === "night" && !o.tutorial ? Math.max(1, best((p) => p.curios), m.curios) : 0, sure = m.curios > 0; i > 0 && pool.length && places.length; i--) {
    if (roll(w) > 0.62 && !sure) continue;
    sure = false;
    const l = places.splice(Math.floor(roll(w) * places.length), 1)[0];
    l.state = "there"; l.curio = pool.splice(Math.floor(roll(w) * pool.length), 1)[0];
  }
  if (w.extras) {
    // A sack instead of some button or coin, and a cookie where no curio lies tonight.
    const small = w.loot.filter((l, i) => i > 0 && (l.type === "button" || l.type === "coin") && !l.gold);
    if (small.length) small[Math.floor(roll(w) * small.length)].type = "sack";
    const free = w.loot.filter((l) => l.type === "curio" && l.state === "gone");
    if (free.length) w.cookie = { spot: free[Math.floor(roll(w) * free.length)].id, at: between(w, [DREAM.from, DREAM.to]) * (m.seconds ? 0.5 : 1), there: false };
    nextJob(w);
  }
  return w;
}
const canShine = (l: Loot) => l.type !== "crown" && l.type !== "curio" && l.type !== "sack";
export const isDawn = (w: World) => w.extras && w.mode !== "endless" && w.left <= DAWN.seconds;
/** In the first half of a breath he snores in, loudly: that covers your steps. */
export const snoring = (w: World) => w.breath < 0.55;

function nextJob(w: World) {
  const n = w.jobs.length; w.job = null;
  if (n >= JOB_PAY.length || w.mode === "endless") return;
  const can = KINDS.filter((k) => !w.jobs.includes(k.id) && (k.needs !== "early" || w.time < 1) && (k.id !== "dawn" || w.left > DAWN.seconds + 20) && (k.id !== "quiet" || w.left > 70)
    && (k.id !== "sack" || w.loot.some((l) => l.type === "sack" && l.state !== "gone")) && (k.id !== "cookie" || (!!w.cookie && w.left > 60)) && (k.id !== "heavy" || w.loot.some((l) => LOOT[l.type].heavy && l.type !== "crown" && l.state === "there")));
  // The first wish is an easy one.
  const pool = n ? can : can.filter((k) => ["trip", "kind", "early", "sack"].includes(k.id));
  if (!pool.length) return;
  const k = pool[Math.floor(roll(w) * pool.length)], kinds = (k.of ?? []).filter((t) => k.id !== "shiny" || w.loot.some((l) => l.type === t && l.state === "there"));
  if (k.of && !kinds.length) return;
  w.jobs.push(k.id);
  w.job = { id: k.id, goal: k.goal, have: 0, n, of: kinds.length ? kinds[Math.floor(roll(w) * kinds.length)] : null };
}
function work(w: World, id: string, add: number, out: GameEvent[], best = false) {
  const j = w.job; if (!j || j.id !== id || w.over) return;
  j.have = Math.min(j.goal, best ? Math.max(j.have, add) : j.have + add);
  if (j.have < j.goal) return;
  const value = JOB_PAY[j.n] * COINS_PER_VALUE * crewPay(w);
  w.earned += value; out.push({ k: "job", job: { ...j }, value });
  nextJob(w); if (w.job) out.push({ k: "newJob" });
}
export const crewPay = (w: World) => CREW_PAY[Math.min(CREW_PAY.length, Math.max(1, Object.keys(w.perks).length)) - 1];
/** What tonight, the hour and somebody's steady nerves do to a sale. */
export const bonusOf = (w: World, id: string) => modsOf(w.card).pay * (1 + w.suited * SUIT) * (isDawn(w) ? DAWN.pay : 1) * (1 + (w.combo[id] ?? 0) * PERFECT.pay);

/** A thief joins, or comes back from the shop with new gear. */
export function enter(w: World, id: string, p: Perks) {
  if (!w.perks[id]) w.chances[id] = p.chances;
  w.perks[id] = p;
  w.cool[id] ??= { sheep: [], powder: [] };
}
export function leave(w: World, id: string) {
  lose(w, id, true);
  delete w.perks[id]; delete w.cool[id]; delete w.chances[id]; delete w.safe[id]; delete w.creep[id]; delete w.moved[id]; delete w.combo[id];
}
const perk = (w: World, id: string) => w.perks[id] ?? NO_PERKS;
const crewMax = (w: World, f: (p: Perks) => number, base: number) => Object.values(w.perks).reduce((m, p) => Math.max(m, f(p)), base);

export const carriedBy = (w: World, id: string) => w.loot.filter((l) => l.state === "carried" && l.by === id);
export const valueOf = (w: World, l: Loot) => LOOT[l.type].value * (l.type === "crumb" ? modsOf(w.card).crumb * modsOf(w.card).small : isBig(l.type) ? modsOf(w.card).big : l.type === "crown" ? 1 : modsOf(w.card).small) * (l.gold ? GOLD.times : 1) * (w.wanted.includes(l.type) ? 2 : 1);

/** How much somebody carries and what it does to them. `team`: a friend is close enough to help. */
export function loadOf(w: World, id: string, team = false) {
  const p = perk(w, id), items = carriedBy(w, id), m = modsOf(w.card);
  const weight = items.reduce((s, l) => s + LOOT[l.type].weight, 0) * p.weight * m.weight * (team ? 0.7 : 1);
  const heavy = items.filter((l) => LOOT[l.type].heavy).length;
  // Alone with something big: slower and louder, until Team Lift takes that away.
  const alone = heavy && !team ? p.lift : 0;
  const count = items.reduce((s, l) => s + (LOOT[l.type].heavy ? p.bigCounts : l.curio >= 0 ? 0 : 1), 0);
  return {
    items, weight, heavy: heavy > 0, hands: heavy,
    speed: Math.max(MOVE.minWeightFactor, 1 - weight * MOVE.speedPerWeight * p.slow) * (1 - (1 - MOVE.heavySolo) * alone * p.heavySlow),
    noise: (1 + weight * NOISE.perWeight * p.rattle) * (1 + (NOISE.heavySolo - 1) * alone * p.heavyNoise),
    mult: Math.min(MULTIPLIER.max, 1 + Math.max(0, count - 1) * MULTIPLIER.perItem * m.stack),
    value: items.reduce((s, l) => s + valueOf(w, l), 0),
  };
}
export function hasHelp(w: World, r: Report, all: Report[]) {
  const reach = TEAM_REACH + crewMax(w, (p) => p.liftReach, 0);
  return all.some((o) => o.id !== r.id && !o.out && Math.hypot(o.x - r.x, o.y - r.y, o.z - r.z) < reach);
}

export function canTake(w: World, id: string, lootId: number): boolean {
  const l = w.loot[lootId];
  if (!l || l.state !== "there" || w.over) return false;
  return !(LOOT[l.type].heavy && carriedBy(w, id).filter((c) => LOOT[c.type].heavy).length >= perk(w, id).hands);
}
export const pryTime = (w: World, id: string, l: Loot) => LOOT[l.type].pry * (l.at ? 0 : 1) * perk(w, id).pryNeed;

function take(w: World, id: string, l: Loot, out: GameEvent[]) {
  l.state = "carried"; l.by = id; l.pry = 0; l.at = null; l.until = modsOf(w.card).slip && l.type !== "crown" && l.curio < 0 ? w.time + modsOf(w.card).slip : 0;
  if (!perk(w, id).softPick) addNoise(w, NOISE.pickup);
  out.push({ k: "pick", id, loot: l.id, type: l.type, count: carriedBy(w, id).length, gold: l.gold, curio: l.curio });
}
function gone(w: World, l: Loot, secs: number) {
  l.state = "gone"; l.by = null; l.at = null; l.pry = 0; l.back = secs;
  if (l.curio >= 0 || l.type === "crown") return;
  l.gold = canShine(l) && roll(w) < GOLD.chance * modsOf(w.card).gold;
}
function cash(w: World, id: string, items: Loot[], mult: number, cut: number, cart: boolean, out: GameEvent[]) {
  let sack = -1, inside = 0;
  for (const l of items) if (l.type === "sack") {
    const r = roll(w); sack = w.pity >= SACK.sure - 1 || r < SACK.chance[2] ? 2 : r < SACK.chance[2] + SACK.chance[1] ? 1 : 0;
    w.pity = sack === 2 ? 0 : w.pity + 1; inside += SACK.value[sack];
  }
  const loot = items.reduce((s, l) => s + (l.type === "sack" ? 0 : valueOf(w, l)), 0);
  const value = (loot * mult * bonusOf(w, id) + inside) * cut * COINS_PER_VALUE;
  const gold = items.some((l) => l.gold), curios = items.filter((l) => l.curio >= 0).map((l) => l.curio);
  const crown = items.some((l) => l.type === "crown");
  for (const l of items) gone(w, l, w.tutorialAt >= 0 ? 4 : w.mode === "endless" && canShine(l) ? LOOT[l.type].respawn || 50 : LOOT[l.type].respawn * (l.type === "crumb" ? modsOf(w.card).crumbBack : 1) || -1);
  const paid = value * crewPay(w);
  w.earned += paid; w.sold += items.length; w.best = Math.max(w.best, paid);
  out.push({ k: "sell", id, count: items.length, mult, value: paid, curios, cart, gold, sack });
  w.combo[id] = 0;
  const real = items.filter((l) => l.curio < 0);
  work(w, "trip", real.length, out, true); work(w, "early", w.time < 60 ? real.length : 0, out); work(w, "quiet", real.length, out);
  if (isDawn(w)) work(w, "dawn", real.length, out);
  if (sack >= 0) work(w, "sack", 1, out);
  work(w, "heavy", real.filter((l) => LOOT[l.type].heavy && l.type !== "crown").length, out);
  for (const kind of ["kind", "shiny"]) if (w.job?.id === kind) { const of = w.job.of; work(w, kind, real.filter((l) => l.type === of).length, out); }
  if (crown) { w.crown = true; w.over = true; out.push({ k: "crown", id }, { k: "over" }); }
}

/** Something a player asked for. Anything that is not allowed just does not happen. */
export function act(w: World, id: string, a: Act, out: GameEvent[]) {
  if (w.over) return;
  const p = perk(w, id);
  switch (a.k) {
    case "grab": {
      const l = w.loot[a.loot];
      if (canTake(w, id, a.loot) && pryTime(w, id, l) === 0) take(w, id, l, out);
      break;
    }
    case "sell": {
      const cart = a.at === "cart";
      if (cart && !crewMax(w, (q) => q.cart, 0)) return;
      const { items, mult } = loadOf(w, id);
      // The crown and curios go home, not on a cart.
      const go = cart ? items.filter((l) => l.type !== "crown" && l.curio < 0) : items;
      if (go.length) cash(w, id, go, mult, cart ? crewMax(w, (q) => q.cart, 0) : 1, cart, out);
      break;
    }
    case "throw": {
      if (!p.throwing) return;
      const items = carriedBy(w, id).filter((l) => l.type !== "crown" && l.curio < 0);
      const go = a.all && p.throwAll ? items : items.slice(-1);
      if (!go.length || ![...a.from, ...a.to, a.secs].every(Number.isFinite)) return;
      const secs = Math.max(0.05, Math.min(4, a.secs));
      go.forEach((l, i) => { l.state = "air"; l.by = id; l.back = secs + i * 0.05; l.at = [a.to[0] + Math.sin(i * 2.4) * 0.3 * i, a.to[1], a.to[2] + Math.cos(i * 2.4) * 0.3 * i]; });
      out.push({ k: "throw", id, loot: go.map((l) => l.id), from: a.from, to: a.to, secs });
      break;
    }
    case "sheep": {
      const c = (w.cool[id] ??= { sheep: [], powder: [] });
      c.sheep = c.sheep.filter((t) => t > w.time);
      if (!p.sheep || w.sheep || c.sheep.length >= p.sheepShots) return;
      c.sheep.push(w.time + p.sheepCool);
      w.sheep = { x: a.x, y: a.y, z: a.z, left: p.sheepLife, safe: p.sheep };
      out.push({ k: "sheep", x: a.x, y: a.y, z: a.z });
      break;
    }
    case "cookie":
      if (!w.cookie?.there || w.eye !== "sleep") return;
      w.cookie = w.mode === "endless" ? { ...w.cookie, there: false, at: w.time + DREAM.again } : null;
      w.dream = DREAM.seconds; w.noise = Math.min(w.noise, 20); out.push({ k: "dream", id }); work(w, "cookie", 1, out);
      break;
    case "powder": {
      const c = (w.cool[id] ??= { sheep: [], powder: [] });
      c.powder = c.powder.filter((t) => t > w.time);
      if (!p.powder || c.powder.length >= p.powderShots) return;
      if (w.eye === "open" || w.eye === "closing" || (w.eye === "warn" && (!p.powderLate || w.safeEye))) return;
      c.powder.push(w.time + p.powderCool);
      if (w.eye === "warn") { w.eye = "sleep"; w.eyeT = 0; w.noise = NOISE.max; }
      w.noise = Math.max(0, w.noise - p.powder);
      w.quirk.hush = Math.max(w.quirk.hush, p.powderCalm);
      out.push({ k: "powder", id });
      break;
    }
  }
}
export const ready = (w: World, id: string, what: "sheep" | "powder") => {
  const p = perk(w, id), list = (w.cool[id]?.[what] ?? []).filter((t) => t > w.time);
  const shots = what === "sheep" ? p.sheepShots : p.powderShots;
  return list.length < shots ? 0 : Math.min(...list) - w.time;
};

/** Drops what a thief carries back onto the giant (blown away, or left the game). */
export function lose(w: World, id: string, all = false): number {
  let items = carriedBy(w, id);
  if (!all && perk(w, id).keepBest && items.length) {
    const keep = items.reduce((a, b) => (valueOf(w, b) > valueOf(w, a) || b.type === "crown" ? b : a));
    items = items.filter((l) => l !== keep);
  }
  for (const l of items) { const g = l.gold; gone(w, l, LOST_RESPAWN); l.gold = g; }
  return items.length;
}

function addNoise(w: World, n: number) { if (w.eye === "sleep" && !w.dream) w.noise = Math.min(NOISE.max, w.noise + n); }

/** How his body is lying right now: the page bends the giant by this. */
export function poseOf(w: World) {
  const q = w.quirk, kind = GIANTS[w.giant].quirk;
  const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  let rollBy = 0, legL = 0, legR = 0, shudder = 0;
  if (kind === "roll" && q.on === "act") {
    const r = QUIRK.roll; rollBy = q.side * r.angle * ease(q.t / r.turn) * ease((r.turn * 2 + r.stay - q.t) / r.turn);
  }
  if (kind === "walk" && q.on === "act") {
    const s = QUIRK.walk, up = Math.sin(Math.PI * ((q.t / s.step) % 1)) ** 2 * s.lift;
    if (Math.floor(q.t / s.step) % 2 === (q.side > 0 ? 0 : 1)) legR = up; else legL = up;
  }
  if (q.on === "build") shudder = Math.min(1, q.t);
  return { roll: rollBy, legL, legR, shudder };
}
const DOG_WALK: [number, number][] = [[17, -6], [20, 8], [15, 17], [12, 32], [0, 37], [-13, 32], [-18, 16], [-20, -2], [-16, -20], [0, -46], [17, -24]];

function trick(w: World, dt: number, reports: Report[], out: GameEvent[]): number {
  const q = w.quirk, kind = GIANTS[w.giant].quirk;
  let made = 0;
  q.hush = Math.max(0, q.hush - dt);
  if (kind === "sneeze" || kind === "roll" || kind === "walk") {
    const c = QUIRK[kind], len = kind === "sneeze" ? QUIRK.sneeze.gust : kind === "roll" ? QUIRK.roll.turn * 2 + QUIRK.roll.stay : QUIRK.walk.steps * QUIRK.walk.step;
    if (q.on === "") {
      if (w.eye === "sleep" && !q.hush && w.tutorialAt < 0) q.next -= dt;
      if (q.next <= 0) { q.on = "build"; q.t = 0; q.side = roll(w) < 0.5 ? -1 : 1; out.push({ k: "quirk", what: "build", side: q.side }); }
    } else {
      const before = q.t;
      q.t += dt;
      if (q.on === "build" && q.t >= c.build) { q.on = "act"; q.t = 0; out.push({ k: "quirk", what: "act", side: q.side }); }
      else if (q.on === "act") {
        if (kind === "walk" && Math.floor(q.t / QUIRK.walk.step) > Math.floor(before / QUIRK.walk.step)) out.push({ k: "stomp", side: Math.floor(before / QUIRK.walk.step) % 2 ? -q.side : q.side });
        if (q.t >= len) { q.on = ""; q.next = between(w, c.every) * Math.max(0.6, 1 - w.heat * 0.05); out.push({ k: "quirk", what: "end", side: q.side }); }
      }
    }
  }
  if (w.dog) {
    const d = w.dog, c = QUIRK.dog;
    let prey: Report | null = null, near = 1e9;
    for (const r of reports) {
      if (r.out || !r.ground) continue;
      if (Math.hypot(r.x - PLACES.lair.x, r.z - PLACES.lair.z) < PLACES.lair.r + 2) continue;
      const far = Math.hypot(r.x - d.x, r.z - d.z);
      const hears = !r.moving ? 0 : r.sneaking ? c.hearSneak : r.emit > NOISE.walk * 1.3 ? c.hearRun : c.hearWalk;
      if (far < hears + (d.alert > 0 && r.moving && !r.sneaking ? 3 : 0) && far < near) { prey = r; near = far; }
    }
    d.alert = prey && !q.hush ? Math.min(2.5, d.alert + dt * 3) : Math.max(0, d.alert - dt);
    const goal: [number, number] = d.alert > 0.8 && prey ? [prey.x, prey.z] : DOG_WALK[d.to];
    const dx = goal[0] - d.x, dz = goal[1] - d.z, l = Math.hypot(dx, dz) || 1;
    const speed = q.hush ? 0 : d.alert > 0.8 ? (prey ? c.chase : 0) : c.speed;
    if (speed) d.dir = Math.atan2(dx, dz);
    if (l > (prey && d.alert > 0.8 ? 1.9 : 0.5)) { d.x += (dx / l) * Math.min(l, speed * dt); d.z += (dz / l) * Math.min(l, speed * dt); }
    else if (!(d.alert > 0.8)) d.to = (d.to + 1) % DOG_WALK.length;
    d.bark -= dt;
    if (d.alert > 0.8 && prey && d.bark <= 0) { d.bark = c.every; made += c.bark; out.push({ k: "bark", x: d.x, z: d.z }); }
  }
  if (w.peek) {
    const t = w.time * (0.42 + w.heat * 0.015);
    if (!q.hush) { w.peek.x = 3 + 15 * Math.sin(t); w.peek.z = -1 + 15 * Math.sin(t * 0.63 + 1); }
    if (w.eye === "sleep" && !q.hush) for (const r of reports) {
      const lit = !r.out && Math.hypot(r.x - w.peek.x, r.z - w.peek.z) < QUIRK.peek.radius && (r.moving || r.prying >= 0) && !(r.sneaking && perk(w, r.id).peekSafe);
      w.creep[r.id] = lit ? (w.creep[r.id] ?? 0) + dt : 0;
      if (w.creep[r.id] > QUIRK.peek.grace) made += QUIRK.peek.noise * dt;
    }
  }
  return made;
}

/** How many steps lighter he sleeps tonight. */
export const lighter = (w: World) => Math.min(LIGHTER.steps, w.wakes);

/** The night loses some seconds, and the dawn rush still begins if it was skipped over. */
function hurry(w: World, secs: number, out: GameEvent[]) {
  const was = w.left; w.left = Math.max(1, w.left - secs);
  if (w.extras && was > DAWN.seconds && w.left <= DAWN.seconds) out.push({ k: "dawn" });
}

export interface StepOptions { lag?: number }
export function step(w: World, dt: number, reports: Report[], out: GameEvent[], o: StepOptions = {}) {
  if (w.over) return;
  const endless = w.mode === "endless";
  w.time += dt;
  if (w.tutorialAt < 0) w.left += endless ? dt : -dt;
  w.eyeT += dt;
  if (endless) w.heat = Math.floor(w.time / ENDLESS.heatEvery);
  // He holds his breath while he is awake.
  if (w.eye === "sleep" || w.eye === "closing") w.breath = (w.breath + dt / BREATH_SECONDS) % 1;

  for (const l of w.loot) {
    if (l.back <= 0 || (l.state !== "gone" && l.state !== "air")) continue;
    if ((l.back -= dt) > 0) continue;
    l.back = -1;
    if (l.state === "gone") { l.state = "there"; l.pry = 0; out.push({ k: "back", loot: l.id }); continue; }
    const by = l.by ?? "", at = l.at!;
    if (Math.hypot(at[0] - PLACES.lair.x, at[2] - PLACES.lair.z) < PLACES.lair.r + 0.4 && at[1] < 4) { cash(w, by, [l], 1, 1, false, out); continue; }
    const mate = perk(w, by).throwCatch && reports.find((r) => r.id !== by && !r.out && Math.hypot(r.x - at[0], r.y - at[1], r.z - at[2]) < 3.5);
    if (mate) { l.state = "there"; if (canTake(w, mate.id, l.id)) { take(w, mate.id, l, out); continue; } }
    l.state = "there"; l.by = null; l.pry = 0;
    if (!perk(w, by).throwSoft) addNoise(w, 4);
    out.push({ k: "land", loot: l.id });
  }
  const card = modsOf(w.card);
  if (w.extras) {
    w.rest = Math.max(0, w.rest - dt);
    if (w.dream && (w.dream = Math.max(0, w.dream - dt)) === 0) out.push({ k: "dreamEnd" });
    if (w.cookie && !w.cookie.there && w.time >= w.cookie.at) { w.cookie.there = true; out.push({ k: "cookie", spot: w.cookie.spot }); }
    if (!endless && w.left <= DAWN.seconds && w.left + dt > DAWN.seconds) out.push({ k: "dawn" });
    if (w.job?.id === "early" && w.time > 60) { nextJob(w); if (w.job) out.push({ k: "newJob" }); }
  }
  if (card.hiccup && w.eye === "sleep" && w.quirk.on === "") {
    const was = w.hic; w.hic -= dt;
    if (was > 0.9 && w.hic <= 0.9) out.push({ k: "hic", soon: true });
    if (w.hic <= 0) { w.hic = card.hiccup * (0.8 + 0.4 * roll(w)); out.push({ k: "hic", soon: false }); }
  }
  if (card.slip) for (const l of w.loot) if (l.state === "carried" && l.until && w.time > l.until) { const id = l.by!; gone(w, l, LOST_RESPAWN); out.push({ k: "slip", id, loot: l.id }); }
  if (w.sheep && (w.sheep.left -= dt) <= 0) { w.sheep = null; out.push({ k: "sheepGone", blown: false }); }

  const crew = NOISE.crew[Math.min(NOISE.crew.length, Math.max(1, reports.length)) - 1] * NOISE.giant[w.giant] * (1 + w.heat * ENDLESS.noise);
  let made = trick(w, dt, reports, out), still = true;
  for (const r of reports) {
    if (r.out) continue;
    if (r.moving || r.prying >= 0) { still = false; w.moved[r.id] = w.time; }
    const p = perk(w, r.id);
    made += (r.emit * dt + r.bump) * loadOf(w, r.id, hasHelp(w, r, reports)).noise * crew;
    if (r.prying >= 0 && canTake(w, r.id, r.prying)) {
      const l = w.loot[r.prying], need = pryTime(w, r.id, l);
      if (need > 0) {
        l.pry += dt * p.pry;
        made += NOISE.pry * p.pryNoise * dt * crew;
        if (l.pry >= need) take(w, r.id, l, out);
      }
    }
  }

  made *= card.noise;
  if (w.extras) made *= (snoring(w) ? card.loud : card.hush) * (w.rest ? REST.noise : 1) * (isDawn(w) ? DAWN.noise : 1);
  if (!endless) made *= 1 + LIGHTER.noise * lighter(w);
  if (w.dream) made = 0;

  switch (w.eye) {
    case "sleep": {
      const loud = w.noise + made >= NOISE.max;
      const drain = NOISE.decay * card.decay * crewMax(w, (p) => p.decay, 1) * (still ? crewMax(w, (p) => p.calm, 1) : 1);
      w.noise = Math.max(0, w.noise + made - drain * dt);
      const lesson = w.tutorialAt >= 0 && w.time >= w.tutorialAt;
      if (loud || lesson) {
        w.safeEye = w.tutorialAt >= 0;
        if (w.safeEye) w.tutorialAt = 1e9;
        w.noise = NOISE.max;
        w.eye = "warn"; w.eyeT = 0;
        w.eyeLen = w.safeEye ? EYE.warn * 1.4
          : Math.max(crewMax(w, (p) => p.warnMin, EYE.warnMin), EYE.warn + crewMax(w, (p) => p.warn, 0) + card.warn - w.wakes * EYE.warnStep - w.heat * ENDLESS.warn);
        if (!w.safeEye) { w.wakes++; if (w.job?.id === "quiet") w.job.have = 0; }
        out.push({ k: "warn", len: w.eyeLen });
      }
      break;
    }
    case "warn":
      if (w.eyeT >= w.eyeLen) {
        w.eye = "open"; w.eyeT = 0; w.caught = []; w.safe = {}; w.creep = {}; w.judged = false; w.nice = false;
        w.eyeLen = between(w, [EYE.openMin + LIGHTER.open * lighter(w), EYE.openMax]) + Math.min(1.5, w.heat * ENDLESS.open) - crewMax(w, (p) => p.openLess, 0);
        w.cover = w.sheep ? w.sheep.safe : 0;
        out.push({ k: "open", safe: w.safeEye, sheep: !!w.sheep });
      }
      break;
    case "open": {
      const covered = w.eyeT < w.cover;
      if (w.sheep && !covered) { w.sheep = null; out.push({ k: "sheepGone", blown: true }); }
      if (!covered) for (const r of reports) {
        const p = perk(w, r.id);
        if (r.out || w.caught.includes(r.id) || w.eyeT < w.cover + EYE.grace + p.grace + (o.lag ?? 0) || w.eyeT < (w.safe[r.id] ?? 0)) continue;
        if (!r.moving && r.prying < 0) continue;
        if (r.sneaking && r.prying < 0 && (w.creep[r.id] = (w.creep[r.id] ?? 0) + dt) < p.creep) continue;
        if (!w.safeEye && w.chances[r.id] > 0) {
          w.chances[r.id]--; w.safe[r.id] = w.eyeT + p.chanceSafe;
          out.push({ k: "dodge", id: r.id, left: w.chances[r.id] }); continue;
        }
        w.caught.push(r.id); w.combo[r.id] = 0;
        if (card.cost && !w.safeEye) hurry(w, card.cost, out);
        out.push({ k: "caught", id: r.id, safe: w.safeEye, lost: w.safeEye ? 0 : lose(w, r.id) });
        if (endless && !w.safeEye && --w.lives <= 0) { w.over = true; out.push({ k: "over" }); return; }
      }
      // Whoever let go at the very last moment has earned something.
      const late = EYE.grace + (o.lag ?? 0) + 0.05;
      if (w.extras && !w.judged && !w.safeEye && w.eyeT >= late) {
        w.judged = true;
        for (const r of reports) {
          const last = w.time - (w.moved[r.id] ?? -1e9) - w.eyeT;
          if (r.out || r.moving || r.prying >= 0 || w.caught.includes(r.id) || last > PERFECT.window) continue;
          w.combo[r.id] = Math.min(PERFECT.max, (w.combo[r.id] ?? 0) + 1); w.nice = true;
          out.push({ k: "perfect", id: r.id, n: w.combo[r.id] }); work(w, "perfect", 1, out);
        }
      }
      if (w.eyeT >= w.eyeLen) {
        if (w.sheep) { w.sheep = null; out.push({ k: "sheepGone", blown: true }); }
        if (!endless && !w.safeEye && w.wakes > LIGHTER.steps) { hurry(w, LIGHTER.dawn, out); out.push({ k: "sooner", secs: LIGHTER.dawn }); }
        w.eye = "closing"; w.eyeT = 0; w.eyeLen = EYE.closing; w.cover = 0;
        w.noise = Math.min(NOISE.afterWake, ...Object.values(w.perks).map((p) => p.afterWake)) - (w.nice ? PERFECT.afterWake : 0); w.safeEye = false; if (w.extras) w.rest = REST.seconds;
        out.push({ k: "close" });
      }
      break;
    }
    case "closing":
      if (w.eyeT >= w.eyeLen) { w.eye = "sleep"; w.eyeT = 0; w.creep = {}; }
      break;
  }
  if (!endless && w.left <= 0) { w.left = 0; w.over = true; out.push({ k: "over" }); }
}

/** The same giant and the same night for everyone, a new one each day (UTC). */
export function dailyOf(ms: number) {
  const day = Math.floor(ms / 86400000);
  return { day, seed: Math.imul(day, 2654435761) | 0, giant: (Math.imul(day, 48271) >>> 7) % 6 };
}
