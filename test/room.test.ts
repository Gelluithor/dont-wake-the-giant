// The co-op server without a network: two thieves, a drop-out, a late guest and a new host.
import test from "node:test";
import assert from "node:assert/strict";
import { F, pack, server, unpack } from "../shared/room.ts";
import type { FromServer, Packet, RoomLike, ToServer } from "../shared/room.ts";
import type { World } from "../shared/rules.ts";
const still: Packet = { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, nx: 0, ny: 1, nz: 0, facing: 0, emit: 0, bump: 0, prying: -1, flags: 0 };
function fake() {
  const sent: { m: FromServer; to?: string }[] = [], records: unknown[] = []; let now = 1e12;
  const r: RoomLike & { sent: typeof sent; records: unknown[]; go(s: number): Promise<void>; in(id: string, giant?: number): void; out(id: string): void; say(id: string, m: ToServer): void; move(id: string, p: Partial<Packet>): void; world(): World } = {
    players: [], host: null, memory: {}, sent, records, now: () => now, send: (m, o) => { sent.push({ m: structuredClone(m) as FromServer, to: o?.to }); }, stream: () => {}, setData: () => {}, setListed: () => {}, record: async (x) => { records.push(x); },
    async go(s) { for (let i = 0; i < s * 30; i++) { now += 1000 / 30; r.memory = JSON.parse(JSON.stringify(r.memory)); await server.tick(r); } },
    in(id, giant = 1) { r.players.push({ id }); r.host ??= id; server.join(r); r.say(id, { t: "hello", seat: { giant, levels: { fence: 20, touch: 20 }, curios: [], look: 0 } }); },
    out(id) { r.players = r.players.filter((p) => p.id !== id); if (r.host === id) r.host = r.players[0]?.id ?? null; server.leave(r, { id }); },
    say(id, m) { server.message(r, { id }, m); }, move(id, p) { server.stream(r, { id }, pack({ ...still, ...p })); }, world: () => (r.memory as { world: World }).world,
  }; return r;
}
test("a packet survives the trip, rubbish does not", () => {
  const p = { ...still, x: 12.5, y: 3.25, z: -7, prying: 17, flags: F.moving | F.running, emit: 6.5 }, q = unpack(pack(p))!;
  assert.equal(q.x, 12.5); assert.equal(q.prying, 17); assert.equal(q.flags, p.flags); assert.equal(unpack(new Uint8Array(3)), null); assert.equal(unpack(pack({ ...p, x: NaN })), null);
});
test("two play, one leaves, the host leaves, a late guest gets the whole night", async () => {
  const r = fake(); r.in("a"); r.in("b"); r.say("b", { t: "start", giant: 0, mode: "night" }); await r.go(4); assert.equal(r.world(), null, "only the host starts");
  r.say("a", { t: "start", giant: 5, mode: "night" }); await r.go(3.2); assert.equal(r.world().giant, 0, "not further than the host has got"); assert.equal(r.sent.filter((s) => s.m.t === "round").length, 1);
  r.move("a", {}); r.move("b", {}); r.say("b", { t: "act", a: { k: "grab", loot: 0 } }); assert.equal(r.world().loot[0].by, "b"); r.say("a", { t: "act", a: { k: "grab", loot: 0 } }); assert.equal(r.world().loot[0].by, "b", "first come, first served");
  r.say("b", { t: "act", a: { k: "sell", at: "home" } }); assert.ok(r.world().earned > 0); r.say("b", { t: "act", a: { k: "grab", loot: 1 } });
  r.out("b"); assert.equal(r.world().loot[1].state, "gone"); r.in("c"); const last = r.sent.filter((s) => s.m.t === "round").at(-1)!; assert.equal(last.to, "c"); assert.ok((last.m as { world: World }).world.loot.length > 30);
  r.out("a"); assert.equal(r.host, "c"); r.world().left = 0.5; await r.go(1); assert.ok(r.sent.some((s) => s.m.t === "e" && s.m.e.some((e) => e.k === "over")));
  r.say("c", { t: "start", giant: 0, mode: "night" }); assert.equal(r.world().over, false, "alone it starts at once");
});
test("late movement is forgiven online, real movement is not; a dead line stands still", async () => {
  const r = fake(); r.in("a"); r.say("a", { t: "start", giant: 0, mode: "night" }); r.world().tutorialAt = -1;
  const wake = async (until: number) => { const w = r.world(); w.eye = "warn"; w.eyeT = 0; w.eyeLen = 0.05; w.noise = 100; for (let i = 0; i < 45; i++) { if (i / 30 < until) r.move("a", { flags: F.moving, emit: 6 }); else if (until < 5) r.move("a", {}); await r.go(1 / 30); } return r.world().caught.length; };
  assert.equal(await wake(0.35), 0); assert.equal(await wake(9), 1);
  r.move("a", { flags: F.moving, emit: 17 }); await r.go(3); r.world().noise = 0; r.world().eye = "sleep"; await r.go(2); assert.equal(r.world().noise, 0);
});
test("nobody brings levels for giants they have not reached; daily and endless are written to the boards", async () => {
  const r = fake(); r.in("a", 1); const seats = (r.memory as { seats: Record<string, { levels: Record<string, number> }> }).seats; assert.equal(seats.a.levels.fence, 20); assert.equal(seats.a.levels.touch, undefined);
  for (const mode of ["daily", "endless"] as const) { r.say("a", { t: "start", giant: 0, mode }); r.world().earned = 42.4; r.world().left = 0; if (mode === "endless") { r.world().lives = 1; r.world().eye = "open"; r.world().eyeT = 1; r.world().eyeLen = 9; r.world().chances = {}; r.move("a", { flags: F.moving }); } await r.go(0.2); }
  assert.deepEqual(r.records, [{ stats: { daily: { a: 42 } } }, { stats: { endless: { a: 42 } } }]);
});
test("a server tick is cheap and its memory small", async () => {
  const r = fake(); for (const id of "abcd") r.in(id); r.say("a", { t: "start", giant: 0, mode: "night" }); await r.go(3.2); for (const id of "abcd") r.move(id, { flags: F.moving, emit: 6 });
  const t = performance.now(); for (let i = 0; i < 300; i++) await server.tick(r); const ms = (performance.now() - t) / 300; assert.ok(ms < 1, `${ms} ms`); assert.ok(JSON.stringify(r.memory).length < 60000, String(JSON.stringify(r.memory).length));
});
test("the lesson is shared: it starts at once, wakes him on request and ends when everybody is through", async () => {
  const r = fake(); r.in("a"); r.in("b"); r.say("a", { t: "start", giant: 0, mode: "night", learn: true }); assert.ok(r.world(), "no countdown"); assert.ok(r.world().tutorialAt > 1e8);
  const left = r.world().left; r.move("a", {}); r.move("b", {}); await r.go(5); assert.equal(r.world().left, left, "no clock"); assert.equal(r.world().eye, "sleep");
  r.say("b", { t: "practice" }); await r.go(0.5); assert.equal(r.world().eye, "warn", "anybody can ask for a practice wake"); await r.go(5);
  r.say("a", { t: "learnt" }); await r.go(0.2); assert.equal(r.world().over, false, "waits for b"); r.in("c"); r.say("b", { t: "learnt", end: true }); await r.go(0.2); assert.equal(r.world().over, false, "a guest cannot end it for others, and c came late");
  r.out("c"); await r.go(0.2); assert.equal(r.world().over, true, "the one it waited for has left");
  r.say("a", { t: "start", giant: 0, mode: "night", learn: true }); assert.equal(r.world().over, false); r.say("a", { t: "learnt", end: true }); await r.go(0.2); assert.equal(r.world().over, true, "the host can skip it for all");
  r.say("a", { t: "start", giant: 0, mode: "night" }); await r.go(3.2); assert.equal(r.world().tutorialAt, -1, "then a real night"); r.say("a", { t: "practice" }); await r.go(0.5); assert.equal(r.world().eye, "sleep", "where nobody can wake him by request");
});
