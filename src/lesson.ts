// The first visit: no clock, one thing at a time, and every step waits until the player has really done it.
// No DOM and no three.js, so the whole lesson can be tested without a page.
import type { GameEvent, World } from "../shared/rules.ts";

export interface Facts { yaw: number; speed: number; sneaking: boolean; /** Metres above the meadow while holding on to him, or 0. */ height: number; toLoot: number }
type StepId = "look" | "walk" | "steal" | "freeze" | "sell" | "climb" | "sneak" | "haul";
interface Step { id: StepId; title: string; keys: string; touch: string }
/** In `keys`, [X] is drawn as a key. */
export const STEPS: Step[] = [
  { id: "look", title: "Look around", keys: "Move the mouse.", touch: "Drag on the right side of the screen." },
  { id: "walk", title: "Follow the arrow", keys: "[W][A][S][D] to walk.", touch: "Drag on the left side of the screen." },
  { id: "steal", title: "Steal it", keys: "[E] when you are close.", touch: "Tap Steal when you are close." },
  { id: "freeze", title: "Now keep walking", keys: "Steps fill the noise bar. When he stirs, let go of everything!", touch: "Steps fill the noise bar. When he stirs, lift your fingers!" },
  { id: "sell", title: "Bring it home", keys: "Your burrow is the one with the light on. Loot sells as you walk in.", touch: "Your burrow is the one with the light on. Loot sells as you walk in." },
  { id: "climb", title: "Climb him", keys: "Walk straight at him and keep going. You hold on by yourself. [Space] jumps.", touch: "Walk straight at him and keep going. You hold on by yourself." },
  { id: "sneak", title: "Tiptoe", keys: "Hold [C] while you walk. Almost no noise. [Shift] runs, and he hears it.", touch: "Tap Sneak, then walk. Almost no noise. Run is fast, and he hears it." },
  { id: "haul", title: "Carry two things home at once", keys: "The more you bring in one trip, the more each piece pays.", touch: "The more you bring in one trip, the more each piece pays." },
];
const AGAIN = "He saw you move. Once more: walk, and let go when he stirs.";

export class Lesson {
  at = 0; done = false; /** He should wake for practice now. */ wake = false; /** Shown instead of the step's own words, after a mistake. */ hint = "";
  private turned = 0; private yaw: number | null = null; private moved = 0; private tiptoed = 0; private picked = false; private sold = false; private hauled = false; private seen = false; private watching = false; private froze = false; private walked = false;
  get step() { return STEPS[Math.min(this.at, STEPS.length - 1)]; }

  event(e: GameEvent, me: string) {
    if (e.k === "pick" && e.id === me) this.picked = true;
    if (e.k === "sell" && e.id === me) { this.sold = true; if (e.count >= 2) this.hauled = true; }
    if (this.step.id !== "freeze") return;
    if (e.k === "open") { this.watching = true; this.seen = false; }
    if (e.k === "caught" && e.id === me) this.seen = true;
    if (e.k === "close" && this.watching) { this.watching = false; this.moved = 0; if (this.seen) this.hint = AGAIN; else if (this.walked) this.froze = true; this.walked = false; }
  }
  /** Once per step of the game. True when something was just learned. */
  update(dt: number, f: Facts, w: World): boolean {
    if (this.done) return false;
    if (this.yaw !== null) this.turned += Math.abs(f.yaw - this.yaw); this.yaw = f.yaw;
    const id = this.step.id; this.wake = false;
    if (id === "freeze" && f.speed > 1 && w.eye !== "open") this.walked = true;
    if (id === "freeze" && w.eye === "sleep" && f.speed > 1 && (this.moved += dt) > 1.3) { this.moved = 0; this.wake = true; }
    if (f.sneaking && f.speed > 0.3) this.tiptoed += dt;
    const ok = { look: this.turned > 0.5 || this.picked, walk: f.toLoot < 2.4 || this.picked, steal: this.picked, freeze: this.froze, sell: this.sold, climb: f.height > 2.2, sneak: this.tiptoed > 1.4, haul: this.hauled }[id];
    if (!ok) return false;
    this.hint = ""; if (++this.at >= STEPS.length) this.done = true;
    if (!this.done && this.step.id === "haul") this.hauled = false;
    return true;
  }
}
