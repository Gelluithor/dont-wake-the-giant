// What a player's upgrade levels do in play. Everything has a ceiling, so the game stays a game.
import { levelOf, has } from "./economy.ts";
import type { Levels } from "./economy.ts";

export function perksOf(l: Levels) {
  const n = (id: string) => levelOf(l, id), m = (id: string, at: number) => has(l, id, at);
  const pick = (id: string, none: number, ...at: [number, number, number, number]) =>
    m(id, 20) ? at[3] : m(id, 15) ? at[2] : m(id, 10) ? at[1] : m(id, 5) ? at[0] : none;
  return {
    // moving
    speed: 1 + n("feet") * 0.01,
    burst: m("feet", 5),
    jump: 1 + (m("feet", 20) ? 0.12 : 0),
    climb: 1 + n("gloves") * 0.02,
    leap: m("gloves", 5) ? 1.45 : 1,
    reach: m("gloves", 15) ? 0.7 : 0,
    airJumps: n("double") ? (m("double", 20) ? 2 : 1) : 0,
    airJump: 0.62 + n("double") * 0.014,
    airSilent: m("double", 10),
    airControl: m("double", 15) ? 1.7 : 1,
    glide: n("glider") ? 4.6 - n("glider") * 0.12 : 0,
    glideTurn: m("glider", 5) ? 1.6 : 1,
    glideSoft: m("glider", 15),
    updraft: m("glider", 20),
    hook: n("hook") ? 13 + n("hook") * 0.5 + (m("hook", 20) ? 9 : 0) : 0,
    hookCool: 14 - n("hook") * 0.4,
    hookSilent: m("hook", 5),
    hookShots: m("hook", 15) ? 2 : 1,
    sneak: m("cloak", 20) ? 1.3 : 1,
    // noise of the body
    steps: 1 - n("boots") * 0.015,
    landing: m("boots", 20) ? 0 : m("boots", 5) ? 0.5 : 1,
    jumpNoise: m("boots", 10) ? 0 : 1,
    climbNoise: pick("gloves", 1, 1, 0.75, 0.75, 0.6),
    // loot
    weight: pick("bag", 1, 0.85, 0.85, 0.7, 0.7),
    magnet: m("bag", 20) ? 2 : m("bag", 10) ? 1 : 0,
    rattle: 1 - n("padding") * 0.03,
    softPick: m("padding", 5),
    heavyNoise: m("padding", 10) ? 0.5 : 1,
    keepBest: m("padding", 20),
    slow: 1 - n("arms") * 0.025,
    heavySlow: m("arms", 10) ? 0.6 : 1,
    hands: m("arms", 20) ? 2 : 1,
    lift: m("lift", 20) ? 0 : 1 - n("lift") * 0.035,
    liftReach: m("lift", 10) ? 3 : 0,
    pry: 1 + n("crowbar") * 0.04,
    pryNoise: pick("crowbar", 1, 0.75, 0.75, 0.5, 0.5),
    pryNeed: m("crowbar", 20) ? 0.75 : 1,
    bigCounts: m("appraiser", 20) ? 2 : 1,
    cart: n("cart") ? pick("cart", 0.7, 0.8, 0.9, 1, 1) : 0,
    cart2: m("cart", 20),
    throwing: n("throw") ? 12 + n("throw") * 0.45 : 0,
    throwAll: m("throw", 5),
    throwSoft: m("throw", 10),
    throwCatch: m("throw", 15),
    throwHome: m("throw", 20),
    // the whole crew gains from these
    luckyGold: m("pocket", 20) ? 3 : m("pocket", 15) ? 2 : m("pocket", 5) ? 1 : 0,
    wanted: m("market", 20) ? 2 : m("market", 5) ? 1 : 0,
    curios: m("collector", 15) ? 2 : 1,
    decay: 1 + n("lullaby") * 0.015,
    calm: m("nerves", 20) ? 1.25 : 1,
    afterWake: pick("lullaby", 30, 25, 25, 20, 20),
    openLess: m("lullaby", 20) ? 0.5 : 0,
    warn: n("warning") * 0.02,
    warnMin: m("warning", 20) ? 0.8 : 0.5,
    // the open eye
    grace: m("nerves", 15) ? 0.2 : m("nerves", 5) ? 0.1 : 0,
    back: m("return", 20) ? 1 : 3 - n("return") * 0.07,
    backBurst: m("return", 10),
    sheep: n("sheep") ? 1.1 + n("sheep") * 0.04 + (m("sheep", 20) ? 9 : 0) : 0,
    sheepCool: 60 - n("sheep") * 1.5,
    sheepLife: m("sheep", 5) ? 20 : 14,
    sheepShots: m("sheep", 15) ? 2 : 1,
    powder: n("powder") ? 20 + n("powder") * 1.2 : 0,
    powderCool: 90 - n("powder") * 2,
    powderCalm: m("powder", 5) ? 12 : 0,
    powderShots: m("powder", 15) ? 2 : 1,
    powderLate: m("powder", 20),
    chances: n("chance") ? (m("chance", 20) ? 3 : m("chance", 10) ? 2 : 1) : 0,
    chanceSafe: 0.6 + n("chance") * 0.05,
    creep: n("cloak") ? 0.25 + n("cloak") * 0.03 : 0,
    peekSafe: m("cloak", 10),
  };
}
export type Perks = ReturnType<typeof perksOf>;
export const NO_PERKS = perksOf({});
/** Everyone plays the daily giant with the same gear. */
export const DAILY_LEVELS: Levels = { bag: 10, boots: 10, feet: 10, gloves: 10, padding: 10, arms: 10, double: 5, hook: 5, crowbar: 10, glider: 5 };
