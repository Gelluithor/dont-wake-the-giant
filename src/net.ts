// Who runs the night: this page alone, or a room on patch.
import type { Room } from "@patchgg/game";
import { F, pack, unpack } from "../shared/room.ts";
import type { FromServer, Packet, Seat, ToServer } from "../shared/room.ts";
import { act, createWorld, step } from "../shared/rules.ts";
import type { Act, GameEvent, Mode, NewWorld, Report, World } from "../shared/rules.ts";
import { BREATH_SECONDS } from "../shared/config.ts";

export interface Session {
  world: World; me: string; online: boolean;
  act(a: Act): void;
  /** Once per 1/60 s. Fills `out` with what happened. */
  tick(dt: number, r: Report, p: Packet, out: GameEvent[]): void;
}
export class Solo implements Session {
  world: World; me = "me"; online = false;
  private out: GameEvent[] = [];
  constructor(o: NewWorld) { this.world = createWorld(o); }
  act(a: Act) { act(this.world, this.me, a, this.out); }
  tick(dt: number, r: Report, _p: Packet, out: GameEvent[]) { step(this.world, dt, [r], this.out); out.push(...this.out.splice(0)); }
}

interface Sample extends Packet { at: number }
/** Another thief: where they were a tenth of a second ago, drawn smoothly. */
export class Remote {
  buf: Sample[] = []; id: string; name: string; now: Sample | null = null;
  constructor(id: string, name: string) { this.id = id; this.name = name; }
  push(p: Packet, t: number) { this.buf.push({ ...p, at: t }); if (this.buf.length > 20) this.buf.shift(); }
  sample(t: number): Sample | null {
    const b = this.buf; t -= 120;
    if (!b.length) return null;
    while (b.length > 2 && b[1].at <= t) b.shift();
    const [a, c] = b;
    if (!c || t <= a.at) return (this.now = { ...a, at: t });
    const k = Math.min(1, (t - a.at) / Math.max(1, c.at - a.at)), jump = Math.hypot(a.x - c.x, a.y - c.y, a.z - c.z) > 12;
    const mix = (x: number, y: number) => (jump ? y : x + (y - x) * k), turn = Math.atan2(Math.sin(c.facing - a.facing), Math.cos(c.facing - a.facing));
    return (this.now = { ...c, at: t, x: mix(a.x, c.x), y: mix(a.y, c.y), z: mix(a.z, c.z), vx: mix(a.vx, c.vx), vy: mix(a.vy, c.vy), vz: mix(a.vz, c.vz), nx: mix(a.nx, c.nx), ny: mix(a.ny, c.ny), nz: mix(a.nz, c.nz), facing: a.facing + turn * k });
  }
}

export interface Lobby { phase: "lobby" | "play" | "shop"; giant: number; mode: Mode; starts: number }
export class Online implements Session {
  world: World = createWorld(); me: string; online = true; room: Room;
  lobby: Lobby = { phase: "lobby", giant: 0, mode: "night", starts: 0 };
  remotes = new Map<string, Remote>();
  onRound: () => void = () => {}; onLobby: () => void = () => {}; onPeople: (text?: string) => void = () => {}; onEmote: (id: string, n: number) => void = () => {}; onClose: (why: string) => void = () => {}; onData: () => void = () => {};
  private events: GameEvent[] = []; private sent = 0; private bump = 0; private bytes = new Uint8Array(52); private asked = new Map<string, number>(); private ready = false;
  private seat: () => Seat;

  constructor(room: Room, seat: () => Seat) {
    this.room = room; this.me = room.me.id; this.seat = seat;
    for (const p of room.players) this.add(p.id, p.name);
    room.on("join", (p) => { this.add(p.id, p.name); this.onPeople(`${p.name ?? "A thief"} joined`); });
    room.on("leave", (p) => { this.remotes.delete(p.id); this.onPeople(`${p.name ?? "A thief"} left`); });
    room.on("host", () => this.onPeople()); room.on("player", () => this.onPeople());
    room.on("status", (s) => { if (s === "connected") this.hello(); });
    room.on("close", (e) => { if (e.code !== "left") this.onClose(e.message); });
    room.on("stream", (b, from) => { const p = unpack(b); if (p && from) this.remotes.get(from)?.push(p, performance.now()); });
    room.on("message", (m, from) => { if (from === null) this.take(m as FromServer); });
    room.on("error", () => { /* too fast: the next update goes */ });
    this.hello();
  }
  private add(id: string, name: string | null) { if (id !== this.me) this.remotes.set(id, new Remote(id, name ?? "Thief")); }
  private post(m: ToServer) { try { this.room.send(m); } catch { /* reconnecting: what matters is sent again */ } }
  hello() { this.post({ t: "hello", seat: this.seat() }); }
  start(giant: number, mode: Mode, card = "", pity = 0, learn = false) { this.post({ t: "start", giant, mode, card, pity, learn }); }
  practice() { this.post({ t: "practice" }); }
  learnt(end = false) { this.post({ t: "learnt", end }); }
  emote(n: number) { this.post({ t: "emote", n }); }
  /** The server answers in a moment: do not ask for the same thing every frame meanwhile. */
  act(a: Act) {
    const key = a.k === "grab" ? "grab" + a.loot : a.k, t = performance.now();
    if (t - (this.asked.get(key) ?? -1e9) < 300) return;
    this.asked.set(key, t); this.post({ t: "act", a });
  }
  leave() { this.onClose = () => {}; this.room.leave(); }

  private take(m: FromServer) {
    if (m.t === "round") { this.world = m.world; this.events = []; this.ready = true; this.lobby = { phase: "play", giant: m.world.giant, mode: m.world.mode, starts: 0 }; for (const r of this.remotes.values()) r.buf = []; this.onRound(); }
    else if (m.t === "lobby") { this.lobby = m; this.onLobby(); }
    else if (m.t === "emote") this.onEmote(m.id, m.n);
    else if (!this.ready) return;
    else if (m.t === "e") this.events.push(...m.e);
    else if (m.t === "s") {
      const { loot, perks, breath, quirk } = this.world; void loot;
      Object.assign(this.world, m.w, { perks });
      if (m.loot) this.world.loot = m.loot;
      for (const l of this.world.loot) l.pry = 0; for (const [id, p] of m.pry) if (this.world.loot[id]) this.world.loot[id].pry = p;
      // Keep what moves smoothly smooth: bend towards the server's clock instead of jumping.
      const bend = (mine: number, theirs: number, wrap = 0) => { let d = theirs - mine; if (wrap) d -= Math.round(d / wrap) * wrap; return Math.abs(d) > 0.4 ? theirs : mine + d * 0.2; };
      this.world.breath = (bend(breath, this.world.breath, 1) + 1) % 1;
      if (quirk.on === this.world.quirk.on) this.world.quirk.t = bend(quirk.t, this.world.quirk.t);
    }
  }
  tick(dt: number, r: Report, p: Packet, out: GameEvent[]) {
    const w = this.world;
    if (!w.over) {
      w.time += dt; if (w.tutorialAt < 0) w.left = Math.max(0, w.left + (w.mode === "endless" ? dt : -dt)); w.eyeT += dt;
      if (w.eye === "sleep" || w.eye === "closing") w.breath = (w.breath + dt / BREATH_SECONDS) % 1;
      if (w.quirk.on) w.quirk.t += dt;
      for (const l of w.loot) if (l.state === "air") l.back -= dt;
    }
    out.push(...this.events.splice(0));
    this.bump += r.bump;
    if ((this.sent -= dt) > 0) return;
    this.sent += 1 / 20; if (this.sent < 0) this.sent = 0;
    try { if (this.room.stream(pack({ ...p, bump: this.bump }, this.bytes))) this.bump = 0; } catch { /* reconnecting */ }
  }
}
export const flags = (r: Report, o: { climbing: boolean; air: boolean; running: boolean; gliding: boolean }) =>
  (r.sneaking ? F.sneaking : 0) | (r.moving ? F.moving : 0) | (r.ground ? F.ground : 0) | (r.out ? F.out : 0) | (o.climbing ? F.climbing : 0) | (o.air ? F.air : 0) | (o.running ? F.running : 0) | (o.gliding ? F.gliding : 0);
