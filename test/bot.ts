// A thief that plays by itself with the real movement and the real rules. Careful, not clever.
import * as THREE from "three";
import { DREAM, LOOT, MOVE, QUIRK } from "../shared/config.ts";
import { act, canTake, createWorld, loadOf, poseOf, pryTime, step, valueOf } from "../shared/rules.ts";
import { modsOf } from "../shared/cards.ts";
import type { GameEvent, NewWorld, Report, World } from "../shared/rules.ts";
import { NO_PERKS } from "../shared/perks.ts";
import type { Perks } from "../shared/perks.ts";
import { HEAD_FWD, LAIR, LAIR_R, breathCurve, headToWorld, placeSpots, setBody, setPose, toNow, worldSdf } from "../src/giant.ts";
import { Player } from "../src/player.ts";

export interface Night { value: number; crown: boolean; wakes: number; caught: number; sold: number; picked: string[]; world: World; stuck: number; quirks: number; jobs: number }
const DT = 1 / 60;
export function playNight(o: NewWorld & { perks1?: Perks; want?: string; only?: number; skill?: number; seconds?: number; careless?: boolean }): Night {
  const g = o.giant ?? 0; setBody(g); setPose({ breath: 0, roll: 0, legL: 0, legR: 0 });
  const spots = placeSpots(), perks = o.perks1 ?? NO_PERKS, skill = o.skill ?? 1;
  const w = createWorld({ ...o, perks: { a: perks } }), p = new Player(); p.perks = perks; const night = modsOf(w.card); p.night.gravity = night.gravity;
  if (o.only !== undefined) for (const l of w.loot) { l.state = l.id === o.only ? "there" : "gone"; l.back = -1; if (l.id === o.only && l.type === "curio") l.curio = 0; }
  let rnd = (o.seed ?? 1) * 7919 + 1; const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  const at = spots.map((s) => s.rest.clone()), skip = new Map<number, number>();
  const n: Night = { value: 0, crown: false, wakes: 0, caught: 0, sold: 0, picked: [], world: w, stuck: 0, quirks: 0, jobs: 0 };
  let human = 0.35, out = 0, goal = -1, best = 1e9, since = 0, detour = 0, side = 1, react = 0, calm = false, tries = 0;
  while (!w.over && !(o.only !== undefined && w.sold)) {
    const ps = poseOf(w); setPose({ breath: breathCurve(w.breath), roll: ps.roll, legL: ps.legL, legR: ps.legR });
    spots.forEach((s, i) => (s.fixed ? at[i].copy(s.rest) : toNow(s.rest, at[i])));
    p.night.speed = night.speed * (w.dream ? DREAM.speed : 1); if (w.cookie?.there && at[w.cookie.spot].distanceTo(p.pos) < MOVE.reach) act(w, "a", { k: "cookie" }, []);
    const load = loadOf(w, "a"), ev: GameEvent[] = [], home = Math.hypot(p.pos.x - LAIR.x, p.pos.z - LAIR.z);
    if (out > 0) { if ((out -= DT) <= 0) p.reset(); }
    const danger = w.eye === "warn" || w.eye === "open";
    react = danger ? react + DT : 0;
    if (w.eye === "sleep") human = (0.27 + 0.55 * rand() ** 2) / skill; // mostly quick, now and then half asleep
    const freeze = danger && react > human;
    // Noisy? Creep, and wait a little when it is really bad.
    if (w.noise > 78) calm = true; else if (w.noise < 45) calm = false;
    // Choose: go home when the night ends, when the bag is good, or when hauling something heavy.
    const late = w.mode !== "endless" && w.left < 18 + home / 3;
    const full = load.items.length >= 5 * skill || load.hands >= perks.hands || load.items.some((l) => l.type === "crown");
    if (goal >= 0 && (!canTake(w, "a", goal) || skip.has(goal))) goal = -1;
    if (goal < 0 && !late && !full) {
      let top = 0;
      for (const l of w.loot) {
        if (!canTake(w, "a", l.id) || (skip.get(l.id) ?? 0) > w.time) continue;
        if (o.want && l.type !== o.want) continue;
        const d = at[l.id].distanceTo(p.pos), v = l.type === "crown" ? 200 : l.curio >= 0 ? 6 : valueOf(w, l);
        const s = (v + 1) / (d / 4 + pryTime(w, "a", l) + 2.5) * (0.7 + 0.6 * rand());
        if (s > top) { top = s; goal = l.id; }
      }
      best = 1e9; since = 0; detour = 0;
    }
    const going = goal >= 0 && !late && !full, to = going ? at[goal] : LAIR;
    const tgt = new THREE.Vector3().copy(to);
    // Routes a person sees at once: up the thigh to a raised knee, over the chest and the cheek to the face.
    if (going) {
      const t = at[goal], y = p.pos.y, k = t.x < 0 ? -1 : 1;
      if (t.z > 10 && t.y > 9 && y < 7.5 && Math.hypot(t.x - p.pos.x, t.z - p.pos.z) < 14) tgt.set(t.x * 0.6, 8, 6);
      else if (t.z < -15 && t.y > 15) {
        if (y < 10.5) tgt.set(3, 11.5, -13);
        else if (t.z < -20 && y < 17) tgt.copy(headToWorld(4.6 * k, -1.6, 6.6));
        else if (t.y > 22 && y < 22) tgt.copy(headToWorld(4.8 * k, 3, 5));
      }
    }
    const d = Math.hypot(p.pos.x - tgt.x, going ? p.pos.y - tgt.y : 0, p.pos.z - tgt.z);
    const near = going && p.pos.distanceTo(at[goal]) < MOVE.reach + perks.reach - 0.1;
    if (!freeze && !near) { if (d < best - 0.05) { best = d; since = 0; } else since += DT; }
    if (since > 1.1 && detour <= 0) { side = rand() > 0.5 ? 1 : -1; detour = 0.5 + rand() * 1.2; since = 0; best = d + 3; if (going && ++tries > 14) { skip.set(goal, w.time + 40); goal = -1; tries = 0; n.stuck++; } }
    detour -= DT;
    const wait = freeze || (w.noise > 90 && !late && !o.careless) || (w.quirk.on === "act" && o.giant === 1) || (w.quirk.on === "build" && o.giant === 1);
    const yaw = Math.atan2(p.pos.x - tgt.x, p.pos.z - tgt.z);
    const walk = !wait && !near && out <= 0;
    if (out <= 0) p.step(DT, { x: walk && detour > 0 ? side : 0, y: walk ? (detour > 0 ? 0.35 : 1) : 0, run: !!o.careless || (skill > 1.2 && w.noise < 50), sneak: calm && !o.careless, jump: false, yaw }, load);
    if (worldSdf(p.pos.x, p.pos.y, p.pos.z) < 0.05) throw new Error(`inside the giant at ${p.pos.toArray()}`);
    if (!Number.isFinite(p.pos.x)) throw new Error("lost in space");
    let prying = -1;
    if (near && !freeze && out <= 0) { tries = 0; if (pryTime(w, "a", w.loot[goal]) > 0) prying = w.noise > 84 && !o.careless ? -1 : goal; else act(w, "a", { k: "grab", loot: goal }, ev); }
    if (out <= 0 && home < LAIR_R && p.pos.y < 3) act(w, "a", { k: "sell", at: "home" }, ev);
    const r: Report = { id: "a", x: p.pos.x, y: p.pos.y, z: p.pos.z, emit: p.emit, bump: p.bump, moving: p.moving, sneaking: p.sneaking, ground: p.mode !== "air" && !p.riding, prying, out: out > 0 };
    step(w, DT, [r], ev);
    for (const e of ev) {
      if (e.k === "caught" && !e.safe) { n.caught++; out = perks.back; goal = -1; }
      if (e.k === "pick") n.picked.push(e.type);
      if (e.k === "job") n.jobs++;
      if (e.k === "hic" && !e.soon && p.riding) p.fling(new THREE.Vector3(p.vel.x * 0.6, 9, p.vel.z * 0.6), 0.1);
      if (e.k === "crown") n.crown = true;
      if (e.k === "quirk" && e.what === "act") n.quirks++;
      if (e.k === "stomp" && p.riding && p.pos.z > 12) p.fling(new THREE.Vector3(0, 6, 0));
    }
    if (w.time > 900) break;
  }
  n.value = w.earned; n.wakes = w.wakes; n.sold = w.sold;
  return n;
}
void HEAD_FWD; void QUIRK; void LOOT;
