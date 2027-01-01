import test from "node:test";
import assert from "node:assert/strict";
import { act, carriedBy, createWorld, dailyOf, enter, leave, loadOf, lose, poseOf, ready, step } from "../shared/rules.ts";
import type { GameEvent, Report, World } from "../shared/rules.ts";
import { COINS_PER_VALUE, CREW_PAY, ENDLESS, EYE, NOISE, SPOT_TYPES } from "../shared/config.ts";
import type { LootType } from "../shared/config.ts";
import { NO_PERKS, perksOf } from "../shared/perks.ts";
import { UPGRADES } from "../shared/economy.ts";

const DT = 1 / 60;
const idle: Report = { id: "a", x: 0, y: 0, z: 0, emit: 0, bump: 0, moving: false, sneaking: false, ground: false, prying: -1, out: false };
const run: Report = { ...idle, emit: NOISE.run, moving: true };
const max = perksOf(Object.fromEntries(UPGRADES.map((u) => [u.id, 20])));
const world = (spots: LootType[], o: Parameters<typeof createWorld>[0] = {}) => { const w = createWorld({ spots, perks: { a: NO_PERKS }, ...o }); for (const l of w.loot) l.gold = false; return w; };
function until(w: World, r: Report | Report[], stop: () => boolean, secs = 60) {
  const ev: GameEvent[] = [];
  for (let t = 0; t < secs && !stop(); t += DT) step(w, DT, Array.isArray(r) ? r : [r], ev);
  return ev;
}
const grab = (w: World, id: string, n: number) => act(w, id, { k: "grab", loot: n }, []);
const sell = (w: World, id: string, at: "home" | "cart" = "home") => { const ev: GameEvent[] = []; act(w, id, { k: "sell", at }, ev); return ev; };

test("running wakes him, sneaking never does, resting quiets him", () => {
  const w = world(["crumb"]);
  until(w, { ...idle, emit: NOISE.sneak, moving: true }, () => false); assert.equal(w.noise, 0);
  until(w, run, () => w.eye === "warn", 30); assert.equal(w.eye, "warn");
  const w2 = world(["crumb"]); w2.noise = 50; until(w2, idle, () => false, 5); assert.ok(w2.noise < 35);
});
test("moving under the open eye loses the loot, freezing keeps it", () => {
  for (const [r, kept] of [[run, 0], [idle, 1]] as const) {
    const w = world(["crumb"]); grab(w, "a", 0); assert.equal(carriedBy(w, "a").length, 1);
    w.noise = 100; const all = until(w, r, () => w.eye === "closing");
    assert.equal(carriedBy(w, "a").length, kept); assert.equal(all.filter((e) => e.k === "caught").length, 1 - kept); assert.equal(w.noise, NOISE.afterWake);
  }
});
test("warnings get shorter but never under the minimum", () => {
  const w = world(["crumb"], { seconds: 999 }), lens: number[] = [];
  for (let i = 0; i < 9; i++) { w.noise = 100; const ev = until(w, idle, () => w.eye === "open"); until(w, idle, () => w.eye === "sleep"); lens.push((ev.find((e) => e.k === "warn") as { len: number }).len); }
  assert.equal(lens[0], EYE.warn); assert.ok(lens[1] < lens[0]); assert.equal(Math.min(...lens), EYE.warnMin);
});
test("the first lesson never punishes and does not count as a wake", () => {
  const w = world(["crumb"], { tutorial: true }), left = w.left; grab(w, "a", 0); until(w, idle, () => false, 20); assert.equal(w.eye, "sleep"); assert.equal(w.left, left); w.tutorialAt = w.time;
  const all = until(w, { ...run, emit: 0 }, () => w.eye === "closing");
  assert.ok(all.some((e) => e.k === "caught" && e.safe)); assert.equal(carriedBy(w, "a").length, 1); assert.equal(w.wakes, 0);
});
test("prying keeps its progress; one heavy thing at a time; more loot pays more; x3 is the limit", () => {
  const w = world(["tooth", "watch", "crumb"]), pry = (n: number) => ({ ...idle, moving: true, prying: n });
  until(w, pry(0), () => false, 2); const half = w.loot[0].pry; assert.ok(half > 1.9 && half < 2.1);
  until(w, idle, () => false, 1); assert.equal(w.loot[0].pry, half);
  until(w, pry(0), () => w.loot[0].state === "carried", 5); assert.equal(w.loot[0].by, "a");
  until(w, pry(1), () => false, 4); assert.equal(w.loot[1].state, "there");
  grab(w, "a", 2); assert.ok(loadOf(w, "a").speed < 0.6); sell(w, "a"); assert.ok(Math.abs(w.earned - 15 * 1.25 * COINS_PER_VALUE) < 1e-9);
  const many = world(Array(20).fill("crumb")); for (let i = 0; i < 20; i++) grab(many, "a", i); assert.equal(loadOf(many, "a").mult, 3);
});
test("two carry something heavy faster and more quietly than one", () => {
  const w = world(["watch"], { perks: { a: NO_PERKS, b: NO_PERKS } }); w.loot[0].state = "carried"; w.loot[0].by = "a";
  const alone = loadOf(w, "a"), two = loadOf(w, "a", true);
  assert.ok(two.speed > alone.speed * 1.2); assert.ok(two.noise < alone.noise * 0.8);
  sell(w, "a"); assert.ok(Math.abs(w.earned - 18 * COINS_PER_VALUE * CREW_PAY[1]) < 1e-9);
});
test("sold small loot comes back, the round ends", () => {
  const w = world(["crumb", "ring"], { seconds: 40 }); grab(w, "a", 0); sell(w, "a");
  until(w, idle, () => false, 30); assert.equal(w.loot[0].state, "there");
  assert.ok(until(w, idle, () => w.over, 30).some((e) => e.k === "over")); assert.equal(w.left, 0);
});
test("golden loot is worth ten, the same seed plays the same night", () => {
  const w = world(["coin"]); w.loot[0].gold = true; grab(w, "a", 0); sell(w, "a"); assert.ok(Math.abs(w.earned - 30 * COINS_PER_VALUE) < 1e-9);
  const look = (seed: number) => JSON.stringify(createWorld({ seed, curios: [1, 2, 3] }).loot); assert.equal(look(5), look(5)); assert.notEqual(look(5), look(6));
  const share = Array.from({ length: 300 }, (_, i) => createWorld({ seed: i }).loot.filter((l) => l.gold).length).reduce((a, b) => a + b) / 300;
  assert.ok(share > 0.3 && share < 1, `golden per night ${share}`);
});
test("each giant does his own thing", () => {
  const does = (giant: number) => { const w = createWorld({ giant, perks: { a: NO_PERKS }, seconds: 180 }), ev: GameEvent[] = []; let rolled = 0, leg = 0;
    for (let t = 0; t < 120; t += DT) { step(w, DT, [idle], ev); const p = poseOf(w); rolled = Math.max(rolled, Math.abs(p.roll)); leg = Math.max(leg, p.legL, p.legR); } return { w, n: ev.filter((e) => e.k === "quirk" && e.what === "act").length, stomps: ev.filter((e) => e.k === "stomp").length, rolled, leg }; };
  const r = [0, 1, 2, 3, 4, 5].map(does);
  assert.deepEqual(r.map((x) => x.n > 2), [false, true, true, true, false, false]);
  assert.ok(r[2].rolled > 0.2 && !r[1].rolled); assert.ok(r[3].stomps > 10 && r[3].leg > 0.4); assert.ok(r[4].w.dog && r[5].w.peek);
  assert.ok(r.every((x) => x.w.eye === "sleep" && x.w.noise < 1), "nothing wakes him by itself");
});
test("the dog barks at footsteps, not at sneaking; the peeking eye minds movement", () => {
  const noise = (giant: number, r: Partial<Report>) => { const w = createWorld({ giant, perks: { a: NO_PERKS } }); let top = 0; for (let t = 0; t < 8; t += DT) { const at = w.dog ?? w.peek!; step(w, DT, [{ ...idle, ground: true, x: at.x + 4, z: at.z, moving: true, ...r }], []); top = Math.max(top, w.noise); if (w.eye !== "sleep") return 100; } return top; };
  assert.ok(noise(4, { emit: 6.5 }) > 30); assert.equal(noise(4, { sneaking: true, emit: 0 }), 0);
  assert.ok(noise(5, { emit: 0, x: undefined }) >= 0);
  const w = createWorld({ giant: 5, perks: { a: NO_PERKS } }); for (let t = 0; t < 3; t += DT) step(w, DT, [{ ...idle, x: w.peek!.x, z: w.peek!.z, moving: true }], []); assert.ok(w.noise > 30);
  const s = createWorld({ giant: 5, perks: { a: NO_PERKS } }); for (let t = 0; t < 3; t += DT) step(s, DT, [{ ...idle, x: s.peek!.x, z: s.peek!.z }], []); assert.equal(s.noise, 0);
});
test("abilities: throw, sheep, powder, second chance, keeping the best piece, cart", () => {
  let w = world(["ring", "crumb"], { perks: { a: max } }); w.loot[0].state = "carried"; w.loot[0].by = "a"; grab(w, "a", 1);
  act(w, "a", { k: "throw", from: [0, 0, 0], to: [20, 1, 31], secs: 1, all: true }, []); assert.equal(carriedBy(w, "a").length, 0);
  until(w, idle, () => w.sold === 2, 3); assert.equal(w.sold, 2, "a throw into the burrow sells");
  w = world(["ring"], { perks: { a: max } }); w.loot[0].state = "carried"; w.loot[0].by = "a";
  act(w, "a", { k: "throw", from: [0, 0, 0], to: [5, 1, 5], secs: 0.5, all: false }, []); until(w, idle, () => w.loot[0].state === "there", 2); assert.deepEqual(w.loot[0].at, [5, 1, 5]);
  grab(w, "a", 0); assert.equal(w.loot[0].by, "a", "thrown loot needs no second prying");
  act(w, "a", { k: "sheep", x: 0, y: 0, z: 0 }, []); w.noise = 100;
  let ev = until(w, run, () => w.eye === "closing"); assert.equal(ev.filter((e) => e.k === "caught").length, 0, "a golden sheep covers everything");
  w = world(["ring", "crumb"], { perks: { a: { ...max, sheep: 0 } } }); w.loot.forEach((l) => { l.state = "carried"; l.by = "a"; }); w.noise = 100;
  ev = until(w, run, () => w.eye === "closing"); assert.ok(ev.some((e) => e.k === "dodge")); w.chances.a = 0; until(w, idle, () => w.eye === "sleep"); w.noise = 100;
  ev = until(w, run, () => w.eye === "closing"); assert.ok(ev.some((e) => e.k === "caught")); assert.deepEqual(carriedBy(w, "a").map((l) => l.type), ["ring"]);
  w.noise = 80; w.eye = "sleep"; act(w, "a", { k: "powder" }, []); assert.ok(w.noise < 40); act(w, "a", { k: "powder" }, []); const low = w.noise; act(w, "a", { k: "powder" }, []); assert.equal(w.noise, low, "two pinches, then it must recover"); assert.ok(ready(w, "a", "powder") > 10);
  sell(w, "a", "cart"); assert.ok(w.earned > 0);
  const none = world(["crumb"]); grab(none, "a", 0); sell(none, "a", "cart"); assert.equal(none.earned, 0); act(none, "a", { k: "powder" }, []); act(none, "a", { k: "sheep", x: 0, y: 0, z: 0 }, []); assert.equal(none.sheep, null);
});
test("he stays dangerous even against every upgrade", () => {
  for (let giant = 0; giant < 6; giant++) { const w = createWorld({ giant, perks: { a: max } }); const t0 = w.time; until(w, { ...run, emit: NOISE.run * max.steps }, () => w.eye !== "sleep", 30); assert.equal(w.eye, "warn", `giant ${giant + 1}`); assert.ok(w.time - t0 < 18); }
  assert.ok(max.speed <= 1.2 && max.climb <= 1.4 && max.steps >= 0.7);
});
test("the crown ends the night and only lies there when earned", () => {
  const crown = SPOT_TYPES.indexOf("crown"); assert.equal(createWorld({}).loot[crown].state, "gone");
  const w = createWorld({ crown: true, perks: { a: NO_PERKS } }); assert.equal(w.loot[crown].state, "there");
  until(w, { ...idle, prying: crown }, () => w.loot[crown].state === "carried", 400); sell(w, "a", "cart"); assert.ok(!w.over, "not on a cart");
  const ev = sell(w, "a"); assert.ok(w.crown && w.over && ev.some((e) => e.k === "crown"));
});
test("endless: it gets harder, three strikes end it", () => {
  const w = createWorld({ mode: "endless", giant: 1, perks: { a: NO_PERKS } }); until(w, idle, () => false, 200);
  assert.ok(!w.over && w.heat === Math.floor(200 / ENDLESS.heatEvery)); let strikes = 0;
  while (!w.over && strikes < 9) { w.noise = 100; w.eye = "sleep"; until(w, run, () => w.eye === "closing" || w.over); strikes++; } assert.equal(strikes, 3);
});
test("leaving drops the loot, joining mid-round works, the daily giant is the same for all", () => {
  const w = world(["ring", "crumb"]); enter(w, "b", max); grab(w, "b", 1); leave(w, "b"); assert.equal(carriedBy(w, "b").length, 0); until(w, idle, () => false, 13); assert.equal(w.loot[1].state, "there"); assert.equal(lose(w, "nobody"), 0);
  const day = Date.UTC(2027, 0, 1); assert.deepEqual(dailyOf(day), dailyOf(day + 86399999)); assert.notEqual(dailyOf(day).seed, dailyOf(day + 86400000).seed);
  assert.ok(new Set(Array.from({ length: 40 }, (_, i) => dailyOf(day + i * 86400000).giant)).size === 6);
});
