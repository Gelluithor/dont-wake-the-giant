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
  /** Later giants sleep lighter. Index: giant. */
  giant: [1, 1.06, 1.12, 1.2, 1.28, 1.36],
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
  /** Online the picture of the eye arrives late: forgive that much more. */
  lag: 0.2,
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
  | "crumb" | "button" | "coin" | "earring" | "ring" | "tooth" | "watch" | "crown" | "curio" | "sack";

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
  crown: { name: "Crown", value: 30, weight: 9, pry: 5, heavy: true, respawn: 0 },
  curio: { name: "Curio", value: 0, weight: 0.5, pry: 0, heavy: false, respawn: 0 },
  sack: { name: "Mystery Sack", value: 5, weight: 1.5, pry: 0, heavy: false, respawn: 0 },
};

/** What can lie where. Same order as SPOTS in src/giant.ts. */
export const SPOT_TYPES: LootType[] = [
  ...Array<LootType>(13).fill("crumb"), ...Array<LootType>(4).fill("button"), ...Array<LootType>(6).fill("coin"),
  "earring", "earring", "ring", "ring", "tooth", "watch", "watch", "crown", ...Array<LootType>(6).fill("curio"),
];

/** Lost to the wind: loot is back on the giant after this long. */
export const LOST_RESPAWN = 12;

export const MULTIPLIER = { perItem: 0.25, max: 3 };

/** The first eye of a player's first round: early, and it does not punish. */
export const TUTORIAL_EYE = { afterPickup: 2.2, latest: 14 };

export const BREATH_SECONDS = 5;

/** Places on the map the rules need to know. */
export const PLACES = {
  lair: { x: 20, z: 31, r: 3.4 },
  cart: { x: 20.5, z: 2, r: 2.4 },
  cart2: { x: -21, z: 0, r: 2.4 },
};

/** Golden loot: rare, and worth ten times as much. */
export const GOLD = { chance: 0.02, times: 10 };
/** Two thieves near the same heavy thing carry it fast and quietly. */
export const TEAM_REACH = 3.5;
/** Everyone is paid the whole haul; a crew's haul is bigger, so each coin is a bit smaller. */
export const CREW_PAY = [1, 0.72, 0.58, 0.5];
/** Loot values times this are coins. Set so that an ordinary first full round pays about 40. */
export const COINS_PER_VALUE = 0.5;

/** What is in the sack: usually a little, sometimes a lot, and the thirtieth in a row without a jackpot is one. */
export const SACK = { value: [3, 9, 80], chance: [0.8, 0.15, 0.05], sure: 30 };
/** Let go in the last moment before he looks (or the first after): seconds before the eye opens. */
export const PERFECT = { window: 0.38, pay: 0.15, max: 3, afterWake: 10 };
/** The dream cookie: once a night, somewhere odd. For a while nothing wakes him. */
export const DREAM = { from: 45, to: 75, seconds: 10, speed: 1.35, again: 90 };
/** Quiet after a fright, and a rush at the end. */
export const REST = { seconds: 5, noise: 0.5 };
/** Every waking leaves him a lighter sleeper: so much more noise from everything, and he looks for longer. Five steps; after that each waking brings the dawn closer by so many seconds. */
export const LIGHTER = { noise: 0.25, open: 0.25, steps: 5, dawn: 12 };
export const DAWN = { seconds: 30, pay: 1.5, noise: 1.25 };

export const QUIRK = {
  sneeze: { every: [18, 28], build: 2, gust: 0.9 },
  roll: { every: [16, 24], build: 1.6, turn: 1.8, stay: 7, angle: 0.24 },
  walk: { every: [14, 20], build: 1.2, steps: 6, step: 1.1, lift: 0.5 },
  dog: { speed: 3.4, chase: 6.4, hearRun: 13, hearWalk: 8, hearSneak: 2.2, bark: 9, every: 0.9 },
  peek: { radius: 4.6, noise: 30, grace: 0.45 },
};
export const ENDLESS = { lives: 3, heatEvery: 45, noise: 0.07, warn: 0.05, open: 0.12 };
