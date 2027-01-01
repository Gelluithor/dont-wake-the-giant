// Progress: one small JSON, kept in the browser at once and by patch a moment later.
import { ECONOMY, UPGRADES, levelOf } from "../shared/economy.ts";
import type { Levels } from "../shared/economy.ts";
import { CURIOS } from "../shared/curios.ts";

export const VERSION = 1;
export interface Save {
  v: number; coins: number; giant: number; levels: Levels; rounds: number; crowns: number; finale: boolean;
  curios: number[]; best: { night: number; endless: number; daily: { day: number; score: number } };
  last: number; color: number; told: string[];
  /** Last night's card; sacks since the last jackpot. */
  card: string; pity: number;
}
export const fresh = (): Save => ({ v: VERSION, coins: 0, giant: 1, levels: {}, rounds: 0, crowns: 0, finale: false, curios: [], best: { night: 0, endless: 0, daily: { day: 0, score: 0 } }, last: 0, color: 0, told: [], card: "", pity: 0 });

export class NewerSave extends Error {}
/** Turns whatever was stored into a save that cannot break the game, or null when there is nothing usable. */
export function clean(raw: unknown): Save | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<Save>, num = (x: unknown, lo: number, hi: number, d: number) => (typeof x === "number" && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d);
  if (typeof r.v !== "number") return null;
  if (r.v > VERSION) throw new NewerSave();
  const s = fresh();
  s.giant = Math.floor(num(r.giant, 1, 6, 1)); s.crowns = Math.floor(num(r.crowns, 0, 6, s.giant - 1)); s.coins = num(r.coins, 0, 1e18, 0); s.rounds = Math.floor(num(r.rounds, 0, 1e7, 0)); s.finale = !!r.finale;
  for (const u of UPGRADES) { const n = levelOf((r.levels ?? {}) as Levels, u.id); if (n) s.levels[u.id] = Math.min(ECONOMY.maxLevel, n); }
  if (Array.isArray(r.curios)) s.curios = [...new Set(r.curios.filter((c) => Number.isInteger(c) && c >= 0 && c < CURIOS.length))];
  s.best = { night: num(r.best?.night, 0, 1e18, 0), endless: num(r.best?.endless, 0, 1e18, 0), daily: { day: num(r.best?.daily?.day, 0, 1e7, 0), score: num(r.best?.daily?.score, 0, 1e18, 0) } };
  s.last = num(r.last, 0, 1e14, 0); s.color = Math.floor(num(r.color, 0, 5, 0));
  if (Array.isArray(r.told)) s.told = r.told.filter((t) => typeof t === "string").slice(0, 60);
  if (typeof r.card === "string") s.card = r.card.slice(0, 20); s.pity = Math.floor(num(r.pity, 0, 1000, 0));
  return s;
}
const worth = (s: Save) => (s.crowns + +s.finale) * 1e9 + Object.values(s.levels).reduce((a, b) => a + b, 0) * 1e5 + s.rounds;
/** The one that got further wins; the collection is joined. Two halves of coins are never added up. */
export function merge(a: Save | null, b: Save | null): Save | null {
  if (!a || !b) return a ?? b;
  const [hi, lo] = worth(a) > worth(b) || (worth(a) === worth(b) && a.last >= b.last) ? [a, b] : [b, a];
  const day = hi.best.daily.day >= lo.best.daily.day ? hi.best.daily : lo.best.daily;
  return { ...hi, curios: [...new Set([...hi.curios, ...lo.curios])], told: [...new Set([...hi.told, ...lo.told])],
    best: { night: Math.max(hi.best.night, lo.best.night), endless: Math.max(hi.best.endless, lo.best.endless), daily: hi.best.daily.day === lo.best.daily.day ? { day: day.day, score: Math.max(hi.best.daily.score, lo.best.daily.score) } : day } };
}

const KEY = "dwtg.save", CLOUD = "progress";
export const patchApi = () => (window as { patch?: import("@patchgg/game").Patch }).patch;
function readLocal(): Save | null {
  let newer = false;
  for (const k of [KEY, KEY + ".bak"]) try { const s = clean(JSON.parse(localStorage.getItem(k) ?? "null")); if (s) return s; } catch (e) { newer ||= e instanceof NewerSave; }
  if (newer) throw new NewerSave();
  return null;
}
export class Keeper {
  save = fresh();
  /** Shown in the shop: where progress is kept. */
  where: "browser" | "account" = "browser";
  trouble = "";
  private signedIn = false; private timer = 0; private locked = false; private busy: Promise<void> = Promise.resolve();

  async load() {
    let s: Save | null = null;
    try { s = readLocal(); } catch { this.locked = true; }
    const p = patchApi();
    if (p) try {
      await Promise.race([p.ready(), new Promise((r) => setTimeout(r, 2500))]);
      this.signedIn = !!(await p.getPlayer());
      // A guest's progress moves along when they sign in.
      for (const from of [p.has("local_saves") ? p.localSaves : null, this.signedIn ? p.saves : null]) if (from) s = merge(s, clean(await from.get(CLOUD)));
      if (this.signedIn) this.where = "account";
    } catch (e) { if (e instanceof NewerSave) this.locked = true; else this.trouble = "Patch did not answer, so progress stays in this browser for now."; }
    if (this.locked) this.trouble = "Your save is from a newer version of the game. Reload to get it; nothing is saved until then.";
    this.save = s ?? fresh();
  }
  /** Written here at once, on patch a moment later. */
  keep() {
    if (this.locked) return;
    this.save.last = Date.now();
    try { const old = localStorage.getItem(KEY); if (old) localStorage.setItem(KEY + ".bak", old); localStorage.setItem(KEY, JSON.stringify(this.save)); } catch { /* private window */ }
    clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.flush(), 1200);
  }
  flush() {
    clearTimeout(this.timer);
    const p = patchApi();
    if (!p || this.locked) return this.busy;
    return (this.busy = this.busy.then(async () => {
      const store = this.signedIn ? p.saves : p.has("local_saves") ? p.localSaves : null;
      if (!store) return;
      const now = structuredClone(this.save);
      try { await store.update(CLOUD, (v) => { let there: Save | null = null; try { there = clean(v); } catch { return undefined; } return there && worth(there) > worth(now) ? merge(now, there) ?? undefined : merge(now, there ? { ...there, coins: 0, last: 0 } : null) ?? now; }); this.trouble = ""; }
      catch { this.trouble = "Could not reach Patch. Progress is safe in this browser and will be sent again."; }
    }));
  }
}
