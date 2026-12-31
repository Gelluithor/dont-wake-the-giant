// Every number that shapes the game lives here.

export const ROUND_SECONDS = 180;

export const NOISE = {
  max: 100,
  afterWake: 30,
  /** Always draining, so standing still is what quiets things down. */
  decay: 4,
  /** Noise per second while moving. */
  sneak: 1.2,
  walk: 6.5,
  run: 17,
  climb: 7,
  climbSneak: 2,
  climbRun: 15,
  pry: 11,
  /** One-off noises. */
  jump: 2.5,
  pickup: 1.5,
  landSafeSpeed: 9,
  landPerSpeed: 2.2,
  landMax: 30,
  /** Extra noise per unit of carried weight. */
  perWeight: 0.06,
  heavySolo: 1.35,
  /** A bigger crew is louder, but not hopelessly so. Index: players - 1. */
  crew: [1, 0.68, 0.54, 0.46],
};

export const EYE = {
  warn: 1.0,
  warnStep: 0.1,
  warnMin: 0.5,
  openMin: 2,
  openMax: 4,
  /** Time to let go of the keys (and for lag) before movement counts. */
  grace: 0.25,
  closing: 0.6,
  blownSeconds: 3,
};

export const MOVE = {
  radius: 0.45,
  sneak: 2.2,
  walk: 4.6,
  run: 7.6,
  climbSneak: 1.5,
  climb: 2.8,
  climbRun: 4.2,
  accel: 55,
  airAccel: 14,
  jump: 8.4,
  gravity: 22,
  /** Surfaces flatter than this (normal.y) are walked on, steeper ones climbed. */
  walkable: 0.62,
  overhang: -0.8,
  speedPerWeight: 0.045,
  minWeightFactor: 0.5,
  heavySolo: 0.78,
  reach: 2,
};

export type LootType =
  | "crumb" | "button" | "coin" | "earring" | "ring" | "tooth" | "watch";

export interface LootDef {
  name: string;
  value: number;
  weight: number;
  /** Seconds of prying. 0 = picked up at once. */
  pry: number;
  /** Needs two hands, or two thieves. */
  heavy: boolean;
  /** Seconds until another one turns up after it was taken. 0 = never this round. */
  respawn: number;
}

export const LOOT: Record<LootType, LootDef> = {
  crumb: { name: "Beard Crumb", value: 1, weight: 0.4, pry: 0, heavy: false, respawn: 25 },
  button: { name: "Shirt Button", value: 2, weight: 1, pry: 0, heavy: false, respawn: 45 },
  coin: { name: "Coin", value: 3, weight: 1.6, pry: 0, heavy: false, respawn: 45 },
  earring: { name: "Earring", value: 5, weight: 2.4, pry: 1.2, heavy: false, respawn: 0 },
  ring: { name: "Ring", value: 8, weight: 3.4, pry: 2, heavy: false, respawn: 0 },
  tooth: { name: "Gold Tooth", value: 14, weight: 6, pry: 3.5, heavy: true, respawn: 0 },
  watch: { name: "Pocket Watch", value: 18, weight: 7, pry: 2.5, heavy: true, respawn: 0 },
};

/** Lost to the wind: loot is back on the giant after this long. */
export const LOST_RESPAWN = 12;

export const MULTIPLIER = { perItem: 0.25, max: 3 };
export const multiplierFor = (items: number) =>
  Math.min(MULTIPLIER.max, 1 + Math.max(0, items - 1) * MULTIPLIER.perItem);

/** The first eye of a player's first round: early, and it does not punish. */
export const TUTORIAL_EYE = { afterPickup: 2.2, latest: 14 };

export const BREATH_SECONDS = 5;
