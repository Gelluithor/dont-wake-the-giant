// Co-op on patch: this runs as the room's game server and is the only one who decides.
// Pages send where their thief is and what they want; everybody draws what comes back.
import { CARD, dailyCard, suits } from "./cards.ts";
import { EYE } from "./config.ts";
import { perksOf, DAILY_LEVELS } from "./perks.ts";
import { act, createWorld, dailyOf, enter, leave, step } from "./rules.ts";
import type { Act, GameEvent, Mode, Report, World } from "./rules.ts";
import { ECONOMY, UPGRADES, giantLevels, levelOf } from "./economy.ts";
import type { Levels } from "./economy.ts";
import { CURIOS } from "./curios.ts";

export const PACKET = 52;
export const F = { sneaking: 1, moving: 2, ground: 4, out: 8, climbing: 16, air: 32, running: 64, gliding: 128 };
/** A thief on the wire: 52 bytes, 20 times a second. */
export interface Packet { x: number; y: number; z: number; vx: number; vy: number; vz: number; nx: number; ny: number; nz: number; facing: number; emit: number; bump: number; prying: number; flags: number }
export function pack(p: Packet, into = new Uint8Array(PACKET)) {
  const d = new DataView(into.buffer, into.byteOffset);
  [p.x, p.y, p.z, p.vx, p.vy, p.vz].forEach((v, i) => d.setFloat32(i * 4, v, true));
  [p.nx, p.ny, p.nz].forEach((v, i) => d.setInt16(24 + i * 2, v * 32000, true));
  d.setFloat32(32, p.facing, true); d.setFloat32(36, p.emit, true); d.setFloat32(40, p.bump, true);
  d.setInt16(44, p.prying, true); d.setUint16(46, p.flags, true); d.setUint32(48, 0, true);
  return into;
}
export function unpack(b: Uint8Array): Packet | null {
  if (b.byteLength !== PACKET) return null;
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength), f = (i: number) => d.getFloat32(i, true), n = (i: number) => d.getInt16(i, true) / 32000;
  const p = { x: f(0), y: f(4), z: f(8), vx: f(12), vy: f(16), vz: f(20), nx: n(24), ny: n(26), nz: n(28), facing: f(32), emit: f(36), bump: f(40), prying: d.getInt16(44, true), flags: d.getUint16(46, true) };
  return Object.values(p).every(Number.isFinite) && Math.abs(p.x) < 200 && Math.abs(p.y) < 200 && Math.abs(p.z) < 200 ? p : null;
}

export interface Seat { levels: Levels; giant: number; crowns: number; curios: number[]; look: number }
interface Memory {
  world: World | null; seats: Record<string, Seat>; reports: Record<string, Report>; seen: Record<string, number>;
  phase: "lobby" | "play" | "shop"; giant: number; mode: Mode; round: number; ticks: number; starts: number; dirty: boolean; recorded: boolean; card: string; pity: number;
  /** A crew of beginners: the tutorial, and who is through with it. */
  learn: boolean; learnt: string[];
}
export type ToServer =
  | { t: "hello"; seat: Seat }
  | { t: "act"; a: Act }
  | { t: "start"; giant: number; mode: Mode; card?: string; pity?: number; learn?: boolean }
  | { t: "practice" }
  | { t: "learnt"; end?: boolean }
  | { t: "emote"; n: number };
/** What changes all the time. Loot only goes along when something about it changed. */
export interface Snap { t: "s"; w: Partial<World>; pry: [number, number][]; loot?: World["loot"] }
export type FromServer =
  | Snap
  | { t: "round"; world: World; round: number }
  | { t: "e"; e: GameEvent[] }
  | { t: "lobby"; phase: Memory["phase"]; giant: number; mode: Mode; starts: number }
  | { t: "emote"; id: string; n: number };

interface Player { id: string; name?: string }
export interface RoomLike {
  players: Player[]; host: string | null; memory: Record<string, unknown>; code?: string; now(): number;
  send(m: unknown, o?: { to?: string }): void; stream(b: Uint8Array, o?: { from?: string; to?: string }): void;
  setData(d: unknown): void; setListed(l: boolean): void; record(r: unknown): Promise<unknown>;
}
const mem = (r: RoomLike) => {
  const m = r.memory as unknown as Memory;
  if (!m.seats) Object.assign(m, { world: null, seats: {}, reports: {}, seen: {}, phase: "lobby", giant: 0, mode: "night", round: 0, ticks: 0, starts: 0, dirty: false, recorded: false, card: "", pity: 0, learn: false, learnt: [] });
  return m;
};
/** Nobody gets levels for giants they have not reached. */
function cleanSeat(s: Partial<Seat> | undefined): Seat {
  const giant = Math.max(1, Math.min(6, Math.floor(Number(s?.giant) || 1))), levels: Levels = {};
  for (const u of UPGRADES) if (u.giant <= giant) levels[u.id] = levelOf((s?.levels ?? {}) as Levels, u.id);
  const curios = Array.isArray(s?.curios) ? s.curios.filter((c) => Number.isInteger(c) && c >= 0 && c < CURIOS.length).slice(0, CURIOS.length) : [];
  return { giant, levels, crowns: Math.max(0, Math.min(6, Math.floor(Number(s?.crowns) || 0))), curios, look: Math.floor(Number(s?.look) || 0) };
}
const gear = (m: Memory, id: string) => perksOf(m.mode === "daily" ? DAILY_LEVELS : m.seats[id].levels);
const lobby = (r: RoomLike, m: Memory, to?: string) => r.send({ t: "lobby", phase: m.phase, giant: m.giant, mode: m.mode, starts: m.starts } satisfies FromServer, to ? { to } : undefined);

function begin(r: RoomLike, m: Memory) {
  const host = m.seats[r.host ?? ""] ?? Object.values(m.seats)[0];
  if (!host) return;
  const daily = dailyOf(r.now()), perks: World["perks"] = {};
  if (m.mode === "daily") m.giant = daily.giant;
  for (const p of r.players) if (m.seats[p.id]) perks[p.id] = gear(m, p.id);
  const owned = new Set(host.curios);
  const card = m.mode === "daily" ? dailyCard(daily.day) : m.card;
  m.world = createWorld({
    tutorial: m.learn, extras: !m.learn, card, pity: m.pity, suited: CARD[card] ? suits(CARD[card], m.mode === "daily" ? DAILY_LEVELS : host.levels) : 0,
    mode: m.mode, giant: m.giant, seed: m.mode === "daily" ? daily.seed : Math.floor(r.now() % 2147483647), perks,
    crown: !m.learn && Object.values(m.seats).some((s) => s.crowns <= m.giant && giantLevels(s.levels, m.giant + 1) >= ECONOMY.crownLevels),
    curios: m.learn ? [] : CURIOS.map((c, i) => (c.giant === m.giant + 1 && !owned.has(i) ? i : -1)).filter((i) => i >= 0),
  });
  m.learnt = []; m.reports = {}; m.phase = "play"; m.round++; m.starts = 0; m.recorded = false; m.dirty = false;
  r.send({ t: "round", world: m.world, round: m.round } satisfies FromServer);
  r.setData({ phase: m.phase, giant: m.giant, mode: m.mode });
}
const snapOf = (m: Memory, loot: boolean): Snap => {
  const { loot: all, perks: _p, ...w } = m.world!;
  void _p;
  return { t: "s", w, pry: all.filter((l) => l.pry > 0).map((l) => [l.id, l.pry]), ...(loot ? { loot: all } : {}) };
};

export const server = {
  join(r: RoomLike) { const m = mem(r); r.setData({ phase: m.phase, giant: m.giant, mode: m.mode }); },
  leave(r: RoomLike, p: Player) {
    const m = mem(r);
    if (m.world) { leave(m.world, p.id); m.dirty = true; }
    delete m.seats[p.id]; delete m.reports[p.id]; delete m.seen[p.id];
    graduated(r, m);
  },
  message(r: RoomLike, p: Player, msg: ToServer) {
    const m = mem(r);
    if (!msg || typeof msg !== "object") return;
    if (msg.t === "hello") {
      const fresh = !m.seats[p.id];
      m.seats[p.id] = cleanSeat(msg.seat);
      if (m.phase === "play" && m.world && !m.world.over) {
        enter(m.world, p.id, gear(m, p.id));
        if (fresh) r.send({ t: "round", world: m.world, round: m.round } satisfies FromServer, { to: p.id });
      } else lobby(r, m, p.id);
    } else if (!m.seats[p.id]) return;
    else if (msg.t === "act" && m.world && m.phase === "play" && msg.a) {
      const out: GameEvent[] = [], rep = m.reports[p.id];
      if (rep?.out) return;
      act(m.world, p.id, msg.a, out);
      if (out.length) { m.dirty = true; flush(r, m, out); }
    } else if (msg.t === "start" && p.id === r.host && m.phase !== "play" && !m.starts) {
      const top = m.seats[p.id].giant;
      m.giant = Math.max(0, Math.min(top - 1, Math.floor(Number(msg.giant) || 0)));
      m.mode = msg.mode === "daily" || msg.mode === "endless" ? msg.mode : "night";
      m.card = typeof msg.card === "string" && CARD[msg.card] ? msg.card : ""; m.pity = Math.max(0, Math.min(1000, Math.floor(Number(msg.pity) || 0)));
      m.learn = msg.learn === true && m.mode === "night"; if (m.learn) { m.giant = 0; m.card = ""; }
      // Alone there is nobody to wait for, and a lesson starts at once.
      if (r.players.length < 2 || m.learn) begin(r, m); else { m.starts = r.now() + 3000; lobby(r, m); }
    } else if (msg.t === "practice") { const w = m.world; if (w && m.phase === "play" && w.tutorialAt >= 0 && w.eye === "sleep") w.tutorialAt = w.time; }
    else if (msg.t === "learnt") { if (!m.learn || m.phase !== "play") return; if (!m.learnt.includes(p.id)) m.learnt.push(p.id); if (msg.end && p.id === r.host) m.learnt = r.players.map((x) => x.id); graduated(r, m); }
    else if (msg.t === "emote") r.send({ t: "emote", id: p.id, n: Math.max(0, Math.min(5, Math.floor(Number(msg.n) || 0))) } satisfies FromServer);
  },
  stream(r: RoomLike, p: Player, b: Uint8Array) {
    const q = unpack(b), m = mem(r);
    if (!q || !m.seats[p.id]) return;
    r.stream(b, { from: p.id });
    const old = m.reports[p.id];
    m.seen[p.id] = m.ticks;
    m.reports[p.id] = {
      id: p.id, x: q.x, y: q.y, z: q.z, emit: Math.max(0, Math.min(20, q.emit)), bump: (old?.bump ?? 0) + Math.max(0, Math.min(40, q.bump)),
      moving: !!(q.flags & F.moving), sneaking: !!(q.flags & F.sneaking), ground: !!(q.flags & F.ground), out: !!(q.flags & F.out), prying: q.prying,
    };
  },
  async tick(r: RoomLike) {
    const m = mem(r);
    m.ticks++;
    if (m.starts && r.now() >= m.starts) begin(r, m);
    const w = m.world;
    if (m.phase !== "play" || !w) return;
    // A dropped connection stands still; it does not keep running on its last report.
    const list = r.players.map((p) => m.reports[p.id]).filter(Boolean).map((x) => (m.ticks - (m.seen[x.id] ?? 0) > 30 ? { ...x, moving: false, emit: 0, prying: -1 } : x));
    const out: GameEvent[] = [];
    step(w, 1 / 30, list, out, { lag: EYE.lag });
    for (const x of Object.values(m.reports)) x.bump = 0;
    if (out.some((e) => !["warn", "open", "close"].includes(e.k))) m.dirty = true;
    if (out.length) flush(r, m, out);
    if (m.ticks % 3 === 0 || m.dirty || w.over) { r.send(snapOf(m, m.dirty || m.ticks % 60 === 0)); m.dirty = false; }
    if (w.over) await finish(r, m, w);
  },
};
/** The lesson is over once everybody here has learnt everything. */
function graduated(r: RoomLike, m: Memory) {
  if (m.learn && m.phase === "play" && m.world && m.learnt.length && r.players.every((p) => !m.seats[p.id] || m.learnt.includes(p.id))) m.world.over = true;
}
function flush(r: RoomLike, _m: Memory, e: GameEvent[]) { r.send({ t: "e", e } satisfies FromServer); }
async function finish(r: RoomLike, m: Memory, w: World) {
  m.phase = "shop";
  r.setData({ phase: m.phase, giant: m.giant, mode: m.mode });
  lobby(r, m);
  if (m.recorded || w.mode === "night" || w.earned < 1) return;
  m.recorded = true;
  const score = Math.round(w.earned), key = w.mode === "daily" ? "daily" : "endless";
  try { await r.record({ stats: { [key]: Object.fromEntries(r.players.map((p) => [p.id, score])) } }); } catch { /* guests have no place on the board */ }
}
export default server;
