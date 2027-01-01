import test from "node:test";
import assert from "node:assert/strict";
import { CARDS, CARD, deal, dailyCard, modsOf, suits } from "../shared/cards.ts";
import { DREAM, EYE, LOOT, SACK } from "../shared/config.ts";
import { act, bonusOf, createWorld, isDawn, loadOf, step, valueOf } from "../shared/rules.ts";
import type { GameEvent, Report, World } from "../shared/rules.ts";
import { NO_PERKS } from "../shared/perks.ts";
import { UPGRADE } from "../shared/economy.ts";
const still: Report = { id: "a", x: 0, y: 0, z: 0, emit: 0, bump: 0, moving: false, sneaking: false, ground: false, prying: -1, out: false };
const world = (o = {}) => createWorld({ extras: true, seed: 5, perks: { a: NO_PERKS }, ...o });
const run = (w: World, secs: number, r: Partial<Report> = {}, out: GameEvent[] = []) => { for (let t = 0; t < secs; t += 1 / 60) step(w, 1 / 60, [{ ...still, ...r }], out); return out; };
const grab = (w: World, n: number, type?: string) => { const l = w.loot.filter((x) => x.state === "there" && !LOOT[x.type].pry && (!type || x.type === type)).slice(0, n); for (const x of l) act(w, "a", { k: "grab", loot: x.id }, []); return l; };
test("every night deals three different cards: one safe, one daring, never the last one again", () => {
  let last = ""; const seen = new Set<string>();
  for (let n = 2; n < 400; n++) { const h = deal(n, last, n % 3 > 0); assert.equal(h.length, 3, `night ${n}`); assert.equal(new Set(h.map((c) => c.id)).size, 3); assert.ok(h.some((c) => c.risk === 0) && h.some((c) => c.risk === 2), `night ${n}`); assert.ok(!h.some((c) => c.id === last) && h.every((c) => c.from <= n)); if (n % 3 === 0) assert.ok(!h.some((c) => c.id === "map")); assert.deepEqual(deal(n, last, n % 3 > 0), h); h.forEach((c) => seen.add(c.id)); last = h[n % 3].id; }
  assert.equal(seen.size, CARDS.length); for (const c of CARDS) assert.ok(c.likes.every((id) => UPGRADE[id]), c.id);
  for (let d = 20000; d < 20060; d++) assert.ok(CARD[dailyCard(d)]); assert.equal(suits(CARD.tea, { lullaby: 5, nerves: 9, warning: 4 }), 2);
});
test("cards change the night", () => {
  assert.equal(world({ card: "sprint" }).left, 90); const c = world({ card: "crumbs" }); assert.equal(valueOf(c, { ...c.loot[0], gold: false }), 3);
  const all = world({ card: "allin" }); grab(all, 4); assert.equal(loadOf(all, "a").mult, 2.5); assert.ok(bonusOf(world({ card: "light", suited: 2 }), "a") > 1.9);
  const p = world({ card: "potato" }); grab(p, 2); assert.equal(loadOf(p, "a").items.length, 2); const e = run(p, 40.2); assert.equal(e.filter((x) => x.k === "slip").length, 2); assert.equal(loadOf(p, "a").items.length, 0);
  assert.ok(run(world({ card: "hiccups" }), 30).filter((x) => x.k === "hic" && !x.soon).length >= 2);
  for (let s = 0; s < 40; s++) assert.ok(world({ card: "map", seed: s, curios: [1, 2, 3] }).loot.some((l) => l.curio >= 0)); assert.equal(modsOf("nonsense").pay, 1);
  assert.equal(world({ card: "light", mode: "endless" }).card, "");
});
test("letting go at the last moment pays, standing still all along does not", () => {
  for (const [stop, want] of [[EYE.warn - 0.2, 1], [EYE.warn + 0.15, 1], [EYE.warn - 0.7, 0]]) {
    const w = world(); w.noise = 99.9; const out: GameEvent[] = []; while (w.eye !== "warn") step(w, 1 / 60, [{ ...still, moving: true, emit: 17 }], out);
    run(w, stop, { moving: true, emit: 17 }, out); run(w, 1.5, {}, out); assert.equal(out.filter((e) => e.k === "perfect").length, want, `stopped at ${stop}`); assert.ok(!out.some((e) => e.k === "caught"));
    if (want) { assert.ok(Math.abs(bonusOf(w, "a") - 1.15) < 1e-9); run(w, 4, {}, out); assert.ok(w.noise < 21); grab(w, 1); act(w, "a", { k: "sell", at: "home" }, out); assert.equal(bonusOf(w, "a"), 1); }
  }
});
test("the cookie: nothing wakes him for ten seconds", () => {
  const w = world(); assert.ok(w.cookie); const out = run(w, DREAM.to + 1); assert.ok(out.some((e) => e.k === "cookie")); act(w, "a", { k: "cookie" }, out); assert.ok(w.dream > 9); const e = run(w, 9, { moving: true, emit: 17 }); assert.equal(w.noise, 0); assert.ok(!e.some((x) => x.k === "warn")); assert.ok(run(w, 2).some((x) => x.k === "dreamEnd")); assert.equal(w.cookie, null);
});
test("one sack a night, a jackpot at the latest on the thirtieth", () => {
  const got = [0, 0, 0]; let pity = 0, worst = 0;
  for (let s = 0; s < 3000; s++) { const w = world({ seed: s * 77, pity }), l = w.loot.filter((x) => x.type === "sack"); assert.equal(l.length, 1); act(w, "a", { k: "grab", loot: l[0].id }, []); const out: GameEvent[] = []; act(w, "a", { k: "sell", at: "home" }, out); const e = out.find((x) => x.k === "sell"); assert.ok(e?.k === "sell" && e.sack >= 0 && e.value > 0); got[e.sack]++; pity = e.sack === 2 ? 0 : pity + 1; worst = Math.max(worst, pity); }
  assert.ok(worst < SACK.sure); assert.ok(got[0] > 2200 && got[1] > 350 && got[2] > 110, got.join());
});
test("dawn pays more, his snore hides steps, and it is quiet after a fright", () => {
  const w = world(); w.left = 31; assert.ok(run(w, 2).some((e) => e.k === "dawn")); assert.ok(isDawn(w)); assert.equal(bonusOf(w, "a"), 1.5);
  const loud = (b: number) => { const v = world(); v.noise = 50; v.breath = b; run(v, 0.5, { moving: true, emit: 17 }); return v.noise; }; assert.ok(loud(0.1) < loud(0.7));
});
test("wishes come one after another, can all be granted, and pay once", () => {
  const ids = new Set<string>(); for (let s = 0; s < 300; s++) { const w = world({ seed: s * 31 }); assert.ok(w.job); ids.add(w.job!.id); assert.ok(["trip", "kind", "early", "sack"].includes(w.job!.id)); }
  assert.ok(ids.size >= 4);
  let s = 0, w = world(); while (w.job?.id !== "trip") w = world({ seed: ++s }); const out: GameEvent[] = []; grab(w, 5); act(w, "a", { k: "sell", at: "home" }, out); assert.equal(out.filter((e) => e.k === "job").length, 1); assert.equal(w.jobs.length, 2); assert.ok(w.job && w.job.n === 1); assert.ok(w.earned > out.filter((e) => e.k === "sell").reduce((a, e) => a + (e.k === "sell" ? e.value : 0), 0));
});
test("the first night stays simple", () => { const w = createWorld({ tutorial: true, perks: { a: NO_PERKS } }); assert.ok(!w.job && !w.cookie && !w.loot.some((l) => l.type === "sack")); });
test("five wakings are free, every one after that brings the dawn closer, and the dawn rush still comes", () => {
  const w = world(), out: GameEvent[] = []; w.left = 95; const at: number[] = [];
  for (let i = 0; i < 9; i++) { const n = out.length; w.noise = 99.99; w.rest = 0; while (w.eye !== "warn") step(w, 1 / 60, [{ ...still, moving: true, emit: 17 }], out); run(w, 8, {}, out); at.push(out.slice(n).filter((e) => e.k === "sooner").length); if (w.over) break; }
  assert.deepEqual(at.slice(0, 5), [0, 0, 0, 0, 0]); assert.equal(at[5], 1); assert.equal(out.filter((e) => e.k === "dawn").length, 1);
});
