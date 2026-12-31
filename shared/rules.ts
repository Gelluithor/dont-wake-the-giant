// The rules of a round: noise, the eye, loot. No DOM, no three.js, plain data only,
// so the same code can run on the page (solo) and in patch's game server (co-op).
import {
  BREATH_SECONDS, EYE, LOOT, LOST_RESPAWN, MOVE, NOISE, ROUND_SECONDS, TUTORIAL_EYE, multiplierFor,
} from "./config.ts";
import type { LootType } from "./config.ts";

export type EyeState = "sleep" | "warn" | "open" | "closing";

export interface Loot {
  id: number;
  type: LootType;
  spot: number;
  state: "there" | "carried" | "gone";
  by: string | null;
  /** Seconds of prying done. It stays when you let go. */
  pry: number;
  /** Seconds until it is back, or -1 when it is not coming back. */
  back: number;
}

export interface World {
  time: number;
  left: number;
  over: boolean;
  noise: number;
  eye: EyeState;
  eyeT: number;
  eyeLen: number;
  wakes: number;
  safeEye: boolean;
  tutorialAt: number;
  breath: number;
  caught: string[];
  loot: Loot[];
  earned: number;
  sold: number;
}

/** What each thief did since the last step. */
export interface Report {
  id: string;
  /** Noise per second from moving. */
  emit: number;
  /** One-off noise from jumps and landings. */
  bump: number;
  moving: boolean;
  /** Loot being pried, or -1. */
  prying: number;
  /** Flying through the air: cannot be caught again. */
  out: boolean;
}

export type GameEvent =
  | { k: "warn"; len: number }
  | { k: "open"; safe: boolean }
  | { k: "close" }
  | { k: "caught"; id: string; safe: boolean; lost: number }
  | { k: "pick"; id: string; loot: number; type: LootType; count: number }
  | { k: "sell"; id: string; count: number; mult: number; value: number }
  | { k: "back"; loot: number }
  | { k: "over" };

export function createWorld(spots: LootType[], opts: { tutorial?: boolean; seconds?: number } = {}): World {
  return {
    time: 0, left: opts.seconds ?? ROUND_SECONDS, over: false,
    noise: 0, eye: "sleep", eyeT: 0, eyeLen: 0, wakes: 0,
    safeEye: false, tutorialAt: opts.tutorial ? TUTORIAL_EYE.latest : -1,
    breath: 0, caught: [], earned: 0, sold: 0,
    loot: spots.map((type, i) => ({ id: i, type, spot: i, state: "there", by: null, pry: 0, back: -1 })),
  };
}

export const carriedBy = (w: World, id: string) => w.loot.filter((l) => l.state === "carried" && l.by === id);

export function loadOf(w: World, id: string) {
  const items = carriedBy(w, id);
  const weight = items.reduce((s, l) => s + LOOT[l.type].weight, 0);
  const heavy = items.some((l) => LOOT[l.type].heavy);
  return {
    items, weight, heavy,
    speed: Math.max(MOVE.minWeightFactor, 1 - weight * MOVE.speedPerWeight) * (heavy ? MOVE.heavySolo : 1),
    noise: (1 + weight * NOISE.perWeight) * (heavy ? NOISE.heavySolo : 1),
    mult: multiplierFor(items.length),
    value: items.reduce((s, l) => s + LOOT[l.type].value, 0),
  };
}

export function canTake(w: World, id: string, lootId: number): boolean {
  const l = w.loot[lootId];
  if (!l || l.state !== "there" || w.over) return false;
  // Both hands are full with one big thing at a time.
  return !(LOOT[l.type].heavy && loadOf(w, id).heavy);
}

function take(w: World, id: string, l: Loot, out: GameEvent[]) {
  l.state = "carried"; l.by = id; l.pry = 0;
  addNoise(w, NOISE.pickup);
  if (w.tutorialAt >= 0) w.tutorialAt = Math.min(w.tutorialAt, w.time + TUTORIAL_EYE.afterPickup);
  out.push({ k: "pick", id, loot: l.id, type: l.type, count: carriedBy(w, id).length });
}

/** Picks up loot that needs no prying. */
export function grab(w: World, id: string, lootId: number, out: GameEvent[]) {
  if (canTake(w, id, lootId) && LOOT[w.loot[lootId].type].pry === 0) take(w, id, w.loot[lootId], out);
}

export function sell(w: World, id: string, out: GameEvent[]) {
  const { items, mult, value } = loadOf(w, id);
  if (!items.length || w.over) return;
  const paid = Math.round(value * mult);
  for (const l of items) { l.state = "gone"; l.by = null; l.back = LOOT[l.type].respawn || -1; }
  w.earned += paid; w.sold += items.length;
  out.push({ k: "sell", id, count: items.length, mult, value: paid });
}

/** Drops what a thief carries back onto the giant (blown away, or left the game). */
export function lose(w: World, id: string): number {
  const items = carriedBy(w, id);
  for (const l of items) { l.state = "gone"; l.by = null; l.back = LOST_RESPAWN; }
  return items.length;
}

function addNoise(w: World, n: number) {
  if (w.eye === "sleep") w.noise = Math.min(NOISE.max, w.noise + n);
}

export function step(w: World, dt: number, reports: Report[], out: GameEvent[], random: () => number = Math.random) {
  if (w.over) return;
  w.time += dt;
  w.left -= dt;
  w.eyeT += dt;
  // He holds his breath while he is awake.
  if (w.eye === "sleep" || w.eye === "closing") w.breath = (w.breath + dt / BREATH_SECONDS) % 1;

  for (const l of w.loot) {
    if (l.state === "gone" && l.back > 0 && (l.back -= dt) <= 0) {
      l.state = "there"; l.back = -1; l.pry = 0;
      out.push({ k: "back", loot: l.id });
    }
  }

  const crew = NOISE.crew[Math.min(NOISE.crew.length, Math.max(1, reports.length)) - 1];
  let made = 0;
  for (const r of reports) {
    if (r.out) continue;
    const load = loadOf(w, r.id);
    made += (r.emit * dt + r.bump) * load.noise * crew;
    if (r.prying >= 0 && canTake(w, r.id, r.prying)) {
      const l = w.loot[r.prying];
      const need = LOOT[l.type].pry;
      if (need > 0) {
        l.pry += dt;
        made += NOISE.pry * dt * crew;
        if (l.pry >= need) take(w, r.id, l, out);
      }
    }
  }

  switch (w.eye) {
    case "sleep": {
      const loud = w.noise + made >= NOISE.max;
      w.noise = Math.max(0, w.noise + made - NOISE.decay * dt);
      const lesson = w.tutorialAt >= 0 && w.time >= w.tutorialAt;
      if (loud || lesson) {
        w.safeEye = w.tutorialAt >= 0;
        w.tutorialAt = -1;
        w.noise = NOISE.max;
        w.eye = "warn"; w.eyeT = 0;
        w.eyeLen = w.safeEye ? EYE.warn * 1.4 : Math.max(EYE.warnMin, EYE.warn - w.wakes * EYE.warnStep);
        if (!w.safeEye) w.wakes++;
        out.push({ k: "warn", len: w.eyeLen });
      }
      break;
    }
    case "warn":
      if (w.eyeT >= w.eyeLen) {
        w.eye = "open"; w.eyeT = 0; w.caught = [];
        w.eyeLen = EYE.openMin + random() * (EYE.openMax - EYE.openMin);
        out.push({ k: "open", safe: w.safeEye });
      }
      break;
    case "open":
      if (w.eyeT > EYE.grace) {
        for (const r of reports) {
          if (r.out || !r.moving || w.caught.includes(r.id)) continue;
          w.caught.push(r.id);
          out.push({ k: "caught", id: r.id, safe: w.safeEye, lost: w.safeEye ? 0 : lose(w, r.id) });
        }
      }
      if (w.eyeT >= w.eyeLen) {
        w.eye = "closing"; w.eyeT = 0; w.eyeLen = EYE.closing;
        w.noise = NOISE.afterWake; w.safeEye = false;
        out.push({ k: "close" });
      }
      break;
    case "closing":
      if (w.eyeT >= w.eyeLen) { w.eye = "sleep"; w.eyeT = 0; }
      break;
  }

  if (w.left <= 0) { w.left = 0; w.over = true; out.push({ k: "over" }); }
}
