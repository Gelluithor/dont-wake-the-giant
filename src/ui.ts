// Everything on screen that is not 3D.
import { GIANTS } from "../shared/giants.ts";
import { CAMP, builtBy } from "../shared/camp.ts";
import { CARD, SUIT, suits } from "../shared/cards.ts";
import type { Card } from "../shared/cards.ts";
import { COINS_PER_VALUE, LIGHTER, LOOT, NOISE } from "../shared/config.ts";
import { jobText } from "../shared/jobs.ts";
import { CURIOS } from "../shared/curios.ts";
import { ECONOMY, UPGRADE, UPGRADES, giantLevels, levelOf, price, quote, short } from "../shared/economy.ts";
import type { Upgrade } from "../shared/economy.ts";
import { bonusOf, crewPay, isDawn, loadOf, pryTime, ready, snoring, valueOf } from "../shared/rules.ts";
import type { Mode, World } from "../shared/rules.ts";
import type { Perks } from "../shared/perks.ts";
import type { Save } from "./save.ts";

export const $ = (id: string) => document.getElementById(id)!;
const put = (el: HTMLElement, html: string) => { if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } };
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const svg = (d: string) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`, P = (d: string, x = "") => `<path d="${d}" ${x}/>`, O = (cx: number, cy: number, r: number, x = "") => `<circle cx="${cx}" cy="${cy}" r="${r}" ${x}/>`, L = 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
export const ICON: Record<string, string> = Object.fromEntries(Object.entries({
  tea: P("M4 9h13v6c0 4-3 6-6.5 6S4 19 4 15z") + P("M17 10.5c5-1 5 6 0 5.5M8 2c-2 2 2 3 0 5M12.5 2c-2 2 2 3 0 5", L), crumbs: O(6, 8, 3) + O(14, 5, 2.4) + O(18, 12, 3.2) + O(10, 15, 3.6) + O(4, 17, 2) + O(17, 19.5, 2), light: P("M2 12Q12 2 22 12 12 22 2 12z") + O(12, 12, 4, 'fill="#0008"') + O(12, 12, 1.6), moon: P("M15 2a10 10 0 1 0 7 14A9 9 0 0 1 15 2z"), big: P("M12 1l5 5-5 5-5-5z") + O(12, 16, 5.5, L), sprint: P("M6 2h12v4l-4.5 6 4.5 6v4H6v-4l4.5-6L6 6z"), snores: P("M3 4h9l-8 9h9M14 12h7l-6 8h7", L), gold: P("M12 1.5l3 6.700 7.300.8-5.400 5 1.5 7.200L12 17.5l-6.400 3.700 1.5-7.200-5.400-5 7.300-.8z"), allin: P("M5 3h14v18H5z") + P("M12 7c3 3 5 4 5 6.5S13.5 16 12.800 15l.8 3h-3.200l.8-3C10.5 16 7 16 7 13.5S9 10 12 7z", 'fill="#0008"'), hiccups: P("M12 2v12M7 9l5-6 5 6M4 20q4-5 8 0t8 0", L), potato: P("M4 15c-2-5 3-7 6-9s9-3 11 2-2 7-5 10-10 3-12-3z") + O(10, 12, 1.2, 'fill="#0007"') + O(15, 9.5, 1.2, 'fill="#0007"') + O(13, 15.5, 1, 'fill="#0007"'), map: P("M2 5l7-2 6 2 7-2v16l-7 2-6-2-7 2z") + P("M6 9l3 3 3-2M15 12l4 4M19 12l-4 4", 'fill="none" stroke="#0008" stroke-width="2"'),
  fence: P("M3 11 12 4l9 7v9H3z") + P("M9 20v-5a3 3 0 0 1 6 0v5z", 'fill="#0005"'), bag: P("M9 3h6l-1.5 4C19 9 20 13 20 16c0 4-4 5-8 5s-8-1-8-5c0-3 1-7 6.5-9z"), boots: P("M7 3h6v9l6 3c2 1 2 5 0 5H7z"), feet: P("M9 5h5v8l6 3v4H8z") + P("M2 7h4M1 11h5M2 15h4", L), gloves: P("M6 10V6a1.5 1.5 0 0 1 3 0V4.5a1.5 1.5 0 0 1 3 0V4a1.5 1.5 0 0 1 3 0v2a1.5 1.5 0 0 1 3 0v8c0 5-3 7-6 7-4 0-5-2-8-7-1-2 1-3 2-2z"),
  cloth: P("M12 2l2.300 7.700L22 12l-7.700 2.300L12 22l-2.300-7.700L2 12l7.700-2.300z"), pocket: O(8.5, 8.5, 4) + O(15.5, 8.5, 4) + O(8.5, 15, 4) + O(15.5, 15, 4) + P("M12 12q0 6 4 9.5", L), padding: P("M4 5h16v14H4z") + P("M4 12h16M12 5v14M4 5l16 14M20 5 4 19", 'stroke="#0006" stroke-width="1.5"'), arms: P("M4 20c0-8 2-15 6-16 2 0 2 3 0 4 1 3 1 4 3 4 5-1 8 2 7 6-1 3-9 4-16 2z"), double: P("M5 21l7-7 7 7M5 12l7-7 7 7", L),
  rats: P("M3 16c0-5 4-8 9-8 2-3 6-2 6 1 2 1 4 4 4 5s-2 3-5 3H5z") + O(18, 12, 1.1, 'fill="#000"') + P("M3 16c-2 1-2 5 3 5", L), nerves: P("M12 21C4 15 3 11 3 8a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 3-1 7-9 13z"), lullaby: P("M9 17V5l11-2v12", L) + O(6.5, 17.5, 3) + O(17.5, 15.5, 3), hook: P("M12 2v12M5 11c0 9 14 9 14 0M5 11l-2 3M19 11l2 3", L), crowbar: P("M4 20 15 8c3-3 1-6-2-4M15 8l3 3", L),
  appraiser: O(10, 10, 6.5, L) + P("M15 15l6 6", L), cart: P("M2 7h14l3 8H5z") + O(8, 18.5, 2.5) + O(16, 18.5, 2.5) + P("M18 10h4", L), glider: P("M2 11C5 3 19 3 22 11c-4-2-6-2-10 1-4-3-6-3-10-1z") + P("M3 11l9 10 9-10", 'fill="none" stroke="currentColor" stroke-width="1.600"'), sheep: O(8, 12, 4) + O(13, 9.5, 4) + O(14, 14, 4) + O(10, 15, 4) + O(18.5, 10, 3, 'fill="#0008"') + P("M9 18v3M14 18v3", L), return: P("M4 9h11a5 5 0 0 1 0 10H8M8 4 3 9l5 5", L),
  collector: P("M3 4h18v3H3zM3 11h18v3H3zM3 18h18v3H3z") + O(8, 9, 1.8) + O(15, 16, 1.8), market: P("M12 3c5 0 8 3 8 7 0 6-4 11-8 11S4 16 4 10c0-4 3-7 8-7z") + P("M6 10h5M13 10h5", 'stroke="#000a" stroke-width="3"'), throw: O(18, 6, 3.5) + P("M3 20C4 12 8 8 13 7", L + ' stroke-dasharray="3 4"'), lift: P("M4 4h16v6H4z") + P("M7 21v-8M17 21v-8", L), warning: P("M12 3c4 0 6 3 6 7v5l2 3H4l2-3v-5c0-4 2-7 6-7z") + O(12, 20, 2),
  touch: P("M9 21c-4-3-6-7-5-8s3 0 4 2V4.5a1.700 1.700 0 0 1 3.400 0V11l6 1c2 1 2 3 1.600 5l-1 4z") + P("M17 3v4M15 5h4", L), king: P("M3 8l5 4 4-8 4 8 5-4-2 11H5z"), powder: P("M8 2h8v3l-1 1v3c4 2 5 5 5 8 0 3-2 4-4 4H8c-2 0-4-1-4-4 0-3 1-6 5-8V6L8 5z") + O(10, 15, 1.2, 'fill="#0007"') + O(14, 17, 1.2, 'fill="#0007"'), chance: P("M20 3C10 4 5 10 6 17l-3 4M6 17c8 1 13-5 14-14", L) + P("M20 3C10 4 5 10 6 17c8 1 13-5 14-14z", 'opacity=".5"'), cloak: P("M12 2c3 0 4 2 4 4l5 15H3L8 6c0-2 1-4 4-4z") + P("M10 6h4l-2 4z", 'fill="#0007"'),
}).map(([k, v]) => [k, svg(v)]));
const PATCH = ["#c8453f", "#3b7f97", "#8a5fb0", "#5f8f3e", "#c9742a"];
const MODE: Record<Mode, string> = { night: "Night", daily: "Daily giant", endless: "Endless" };
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const isTouch = () => document.body.classList.contains("touch");

export interface Target { id: number; ok: boolean }
export interface HudView { world: World; me: string; perks: Perks; rate: number; target: Target | null; locked: string; hook: number; calm: boolean; team: boolean; lit: boolean; showTools: boolean }
export class Hud {
  private noteT = 0; private shoutT = 0; private lid = 0; private coins = -1;
  update(dt: number, v: HudView) {
    const { world: w, perks: p } = v;
    const s = Math.ceil(w.left), endless = w.mode === "endless";
    $("clock").textContent = clock(endless ? Math.floor(w.left) : s); $("clock").classList.toggle("late", !endless && s <= 20);
    const c = Math.floor(w.earned * v.rate + 1e-6);
    if (c !== this.coins) { $("coins").textContent = short(c); if (c > this.coins && this.coins >= 0) { $("coins").classList.remove("pop"); void $("coins").offsetWidth; $("coins").classList.add("pop"); } this.coins = c; }
    const k = w.noise / NOISE.max, fill = $("fill");
    fill.style.transform = `scaleX(${k.toFixed(3)})`; fill.style.setProperty("--c", k > 0.8 ? "#f2583a" : k > 0.5 ? "#f5ae3d" : "#7fc06a"); $("noise").setAttribute("aria-valuenow", String(Math.round(w.noise)));
    const want = w.eye === "open" ? 1 : w.eye === "warn" ? 0.35 : w.eye === "closing" ? 0 : Math.max(0, k - 0.6) * 0.5;
    this.lid += (want - this.lid) * Math.min(1, dt * 18); const h = this.lid * 17;
    $("lidShape").setAttribute("d", `M3 22 Q32 ${(22 - h * 2).toFixed(1)} 61 22 Q32 ${(26 + h * 1.5).toFixed(1)} 3 22Z`);
    for (const id of ["iris", "pupil"]) $(id).style.opacity = String(Math.min(1, this.lid * 2.5));
    const cls = w.eye === "warn" ? "warn" : w.eye === "open" ? "open" : v.lit ? "lit" : w.dream ? "dream" : ""; $("vignette").className = cls + (v.calm && cls ? " calm" : "");
    $("tick").style.display = p.warn >= 0.2 ? "block" : "none";
    $("noise").classList.toggle("snore", w.extras && snoring(w) && w.eye === "sleep"); $("top").classList.toggle("dawn", isDawn(w));
    put($("zs"), w.mode === "endless" ? "" : Array.from({ length: LIGHTER.steps }, (_, i) => `<i class="${i < LIGHTER.steps - w.wakes ? "on" : ""}">z</i>`).join(""));
    const j = w.job; put($("job"), j ? `<small>The fence wishes</small>${esc(jobText(j))}${j.goal > 1 ? `<span>${Array.from({ length: j.goal }, (_, i) => `<i class="${i < j.have ? "on" : ""}"></i>`).join("")}</span>` : ""}` : "");
    const openLeft = w.eye === "open" && p.warn >= 0.3 ? ` Closes in ${Math.max(0, w.eyeLen - w.eyeT).toFixed(1)}` : "";
    put($("sub"), endless ? `${"♥".repeat(Math.max(0, w.lives))}${"♡".repeat(Math.max(0, 3 - w.lives))}  Hour ${w.heat + 1}${openLeft}` : openLeft || (w.dream ? `Sweet dreams: ${Math.ceil(w.dream)}` : "") || (w.wanted.length ? `Wanted tonight: ${w.wanted.map((t) => LOOT[t].name).join(", ")} (x2)` : CARD[w.card]?.name ?? ""));

    const load = loadOf(w, v.me, v.team);
    const pay = COINS_PER_VALUE * v.rate * crewPay(w) * bonusOf(w, v.me), pot = load.value * load.mult * pay, hot = load.items.reduce((m, l) => (l.until ? Math.min(m, l.until - w.time) : m), 99);
    put($("bag"), load.items.length ? `${load.items.length === 1 ? (load.items[0].curio >= 0 ? CURIOS[load.items[0].curio].name : LOOT[load.items[0].type].name) : `${load.items.length} pieces`}${hot < 99 ? `, slips away in ${Math.max(0, Math.ceil(hot))}` : ""}${v.team && load.heavy ? ", carried together" : ""}${load.value ? `<div class="pot" style="--k:${Math.min(1, load.items.length / 9).toFixed(2)}"><span class="coin">${short(Math.max(1, Math.round(pot)))}</span>${load.mult > 1 ? `<b>x${+load.mult.toFixed(2)}</b>` : ""}</div>` : ""}` : "");
    const key = (x: string) => (isTouch() ? "" : `<kbd>${x}</kbd>`);
    if (v.target) {
      const l = w.loot[v.target.id], d = LOOT[l.type], need = pryTime(w, v.me, l), name = l.curio >= 0 ? CURIOS[l.curio].name : l.gold ? `Golden ${d.name}` : d.name;
      put($("prompt"), v.target.ok ? `${key("E")}${need ? "Hold to pry off the" : "Steal the"} ${name}${l.curio < 0 && l.type !== "crown" && l.type !== "sack" && levelSeen ? `, worth ${short(Math.round(valueOf(w, l) * pay))}` : ""}${need ? `<div class="pry"><i style="width:${Math.round((l.pry / need) * 100)}%"></i></div>` : ""}` : "Your hands are full");
    } else put($("prompt"), v.locked ? esc(v.locked) : "");
    if (v.showTools) this.tools(v);
    if (this.noteT > 0 && (this.noteT -= dt) <= 0) $("note").classList.remove("on");
    if (this.shoutT > 0 && (this.shoutT -= dt) <= 0) $("shout").className = "";
  }
  private tools({ world: w, me, perks: p, hook }: HudView) {
    const list: [string, string, number, number][] = [];
    if (p.hook) list.push(["hook", "Q", hook, p.hookCool]);
    if (p.throwing) list.push(["throw", "R", loadOf(w, me).items.length ? 0 : 1, 1]);
    if (p.sheep) list.push(["sheep", "F", ready(w, me, "sheep"), p.sheepCool]);
    if (p.powder) list.push(["powder", "G", ready(w, me, "powder"), p.powderCool]);
    if (isTouch()) { put($("extra"), list.map(([id]) => `<button data-k="${id}" aria-label="${id}">${ICON[id]}</button>`).join("")); list.forEach(([, , left], i) => $("extra").children[i].classList.toggle("wait", left > 0)); return; }
    put($("tools"), list.map(([id, k, left, of]) => `<div class="tool${left ? "" : " ready"}">${ICON[id]}<i style="transform:scaleY(${(Math.ceil((left / of) * 20) / 20).toFixed(2)})"></i><kbd>${k}</kbd></div>`).join(""));
  }
  shout(text: string, cls: string, secs: number) { const e = $("shout"); e.className = ""; void e.offsetWidth; e.textContent = text; e.className = `on ${cls}`; this.shoutT = secs; }
  note(text: string, secs = 2.6) { $("note").textContent = text; $("note").classList.add("on"); this.noteT = secs; }
  newJob() { const e = $("job"); e.classList.remove("new"); void e.offsetWidth; e.classList.add("new"); }
  clear() { put($("job"), ""); this.noteT = this.shoutT = 0; this.coins = -1; $("note").classList.remove("on"); $("shout").className = ""; put($("prompt"), ""); put($("bag"), ""); put($("tools"), ""); put($("extra"), ""); $("vignette").className = ""; }
  help(text: string) { put($("help"), text); }
}
let levelSeen = false;
export const setAppraiser = (on: boolean) => { levelSeen = on; };

// ---------- the burrow ----------
export type Tab = "gear" | "shelf" | "friends";
export interface ShopView {
  save: Save; tab: Tab; amount: number | "max"; giant: number; mode: Mode; tally: string; next: string; canStart: boolean;
  where: string; trouble: string; signedIn: boolean; patch: boolean;
  room: { code: string; people: { name: string; me: boolean; host: boolean; here: boolean; color: number }[]; busy: string } | null;
  boards: { daily: Board | null; endless: Board | null }; daily: number; roomMessage: string; hand: Card[];
}
export interface Board { rows: { rank: number; name: string; value: number; me: boolean }[]; me: number | null }

/** The upgrade a player is closest to, in coins. */
export function nearest(s: Save): { u: Upgrade; cost: number } | null {
  return UPGRADES.filter((u) => u.giant <= s.giant && levelOf(s.levels, u.id) < ECONOMY.maxLevel).map((u) => ({ u, cost: price(u, levelOf(s.levels, u.id)) })).sort((a, b) => a.cost - b.cost)[0] ?? null;
}
export function goals(s: Save): string[] {
  const out: string[] = [], n = nearest(s);
  if (n) { const miss = n.cost - s.coins; out.push(miss > 0 ? `${short(Math.ceil(miss))} more coins for ${n.u.name} ${levelOf(s.levels, n.u.id) + 1}.` : `You can afford ${n.u.name} ${levelOf(s.levels, n.u.id) + 1} now.`); }
  const m = UPGRADES.filter((u) => u.giant <= s.giant && levelOf(s.levels, u.id) < 20).map((u) => { const l = levelOf(s.levels, u.id); return { u, left: 5 - (l % 5), at: Math.floor(l / 5) }; }).sort((a, b) => a.left - b.left || a.u.giant - b.u.giant)[0];
  if (m) out.push(`${m.left} ${m.left === 1 ? "level" : "levels"} of ${m.u.name} to go: ${m.u.milestones[m.at].toLowerCase()}.`);
  return out;
}
/** One road for each giant: what the crew builds on him, and his crown at the end. */
function road(s: Save, giant: number) {
  const n = giantLevels(s.levels, giant), end = ECONOMY.crownLevels, b = builtBy(n), next = CAMP[b], stops = [...CAMP.map((c) => c.at), end];
  const text = next ? `<b>${next.name}</b> in ${next.at - n} ${next.at - n === 1 ? "level" : "levels"} of his gear. ${next.text}` : n < end ? `<b>His crown</b> comes loose in ${end - n} ${end - n === 1 ? "level" : "levels"}.` : s.crowns < giant ? "<b>His crown is loose.</b> Go and take it!" : "Everything is built, and his crown is yours.";
  return `<div class="road"><div class="track"><i style="width:${Math.min(100, (n / end) * 100).toFixed(1)}%"></i>${stops.map((x) => `<u class="${n >= x ? "on" : ""}${x === end ? " crown" : ""}" style="left:${((x / end) * 100).toFixed(1)}%"></u>`).join("")}</div><p>${text}</p></div>`;
}
const RISK = ["Safe", "Tricky", "Daring"];
const card = (c: Card, i: number, s: Save) => { const n = suits(c, s.levels), own = c.likes.filter((id) => levelOf(s.levels, id) >= 5).slice(0, 3); return `<button data-n="${i}" style="--c:${c.color}"><span class="art">${ICON[c.id]}</span><b>${c.name}</b><span class="what">${c.text}</span><em class="r${c.risk}">${n ? `+${Math.round(n * SUIT * 100)}% with ${own.map((id) => UPGRADE[id].name).join(", ")}` : RISK[c.risk]}</em></button>`; };

export function drawShop(v: ShopView) {
  const s = v.save;
  put($("tally"), v.tally + (v.mode === "night" ? road(s, v.giant) : "")); $("money").textContent = short(s.coins); $("amount").hidden = v.tab !== "gear";
  for (const b of $("tabs").querySelectorAll("button")) { b.setAttribute("aria-selected", String(b.dataset.tab === v.tab)); if (b.dataset.tab === "shelf") put(b, `Shelves ${s.curios.length}/40`); if (b.dataset.tab === "friends") put(b, v.room ? `Friends ${v.room.people.length}` : "Friends"); }
  for (const b of $("amount").querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.n === String(v.amount)));
  const page = $("page"), top = page.dataset.tab === v.tab ? page.scrollTop : 0; page.dataset.tab = v.tab;
  const focus = (document.activeElement as HTMLElement | null)?.dataset?.buy, typing = document.activeElement?.id === "codeIn" ? (document.activeElement as HTMLInputElement).value : null;
  put(page, v.tab === "gear" ? gear(v) : v.tab === "shelf" ? shelf(s) : friends(v)); page.scrollTop = top;
  if (focus) (page.querySelector(`[data-buy="${focus}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
  if (typing !== null) { const i = $("codeIn") as HTMLInputElement | null; if (i) { i.value = typing; i.focus(); } }
  const boss = !v.room || v.canStart, list: string[] = [];
  for (let g = 1; g <= s.giant; g++) if (s.giant <= 1) break; else list.push(`<button data-giant="${g}" aria-pressed="${v.mode === "night" && v.giant === g}" ${boss ? "" : "disabled"}>${GIANTS[g - 1].name}</button>`);
  if (s.rounds >= 2) list.push(`<button data-mode="daily" aria-pressed="${v.mode === "daily"}" ${boss ? "" : "disabled"}>${MODE.daily}</button>`);
  if (s.finale) list.push(`<button data-mode="endless" aria-pressed="${v.mode === "endless"}" ${boss ? "" : "disabled"}>${MODE.endless}</button>`);
  put($("nights"), list.length > 1 ? list.join("") : ""); $("nights").hidden = list.length < 2;
  $("cards").hidden = !v.hand.length; $("next").hidden = !!v.hand.length; put($("cards"), v.hand.map((c, i) => card(c, i, s)).join(""));
  const n = $("next") as HTMLButtonElement; put(n, v.next); n.disabled = !v.canStart;
}
function gear(v: ShopView) {
  const s = v.save; let h = "";
  for (let g = s.giant; g >= 1; g--) {
    const n = giantLevels(s.levels, g);
    h += `<h3>${GIANTS[g - 1].name}'s gear <small>${n}/100${g === s.giant && s.crowns < g ? (n >= ECONOMY.crownLevels ? ", crown is loose!" : `, crown at ${ECONOMY.crownLevels}`) : ""}</small></h3>`;
    for (const u of UPGRADES.filter((x) => x.giant === g)) {
      const l = levelOf(s.levels, u.id), q = quote(u, l, s.coins, v.amount), m = Math.floor(l / 5), full = l >= ECONOMY.maxLevel;
      h += `<div class="up" data-up="${u.id}"><div class="ic" style="background:${PATCH["ABCDE".indexOf(u.tier)]}">${ICON[u.id]}</div><div><h4>${u.name}<span>${l}/20</span></h4><p>${u.each}</p>${full ? "" : `<p><b>Level ${(m + 1) * 5}:</b> ${u.milestones[m]}</p>`}</div>
      <div class="pips">${Array.from({ length: 20 }, (_, i) => `<i class="${i < l ? "on" : ""}${i % 5 === 4 ? " m" : ""}"></i>`).join("")}</div>${full ? `<button class="buy full" disabled>Finished</button>` : `<button class="buy" data-buy="${u.id}" aria-disabled="${!q.ok}"><span class="coin">${short(q.cost)}</span><small>${q.ok ? `${q.count} ${q.count === 1 ? "level" : "levels"}` : `${short(Math.ceil(q.cost - s.coins))} short`}</small></button>`}</div>`;
    }
  }
  if (s.giant < 6) h += `<h3>${GIANTS[s.giant].name}'s gear <small>Steal the crown first</small></h3>`;
  return h;
}
function shelf(s: Save) {
  let h = "";
  GIANTS.forEach((g, i) => {
    const all = CURIOS.map((c, id) => ({ c, id })).filter((x) => x.c.giant === i + 1), got = all.filter((x) => s.curios.includes(x.id)).length, seen = i < s.giant;
    h += `<h3>${seen ? g.name : "Somebody bigger"} <small>${got}/${all.length}</small></h3><div id="grid">${all.map(({ c, id }) => (s.curios.includes(id) ? `<div><b>${c.name}</b>${c.text}</div>` : `<div class="no"><b>Empty spot</b>${seen ? `Hidden on ${g.name}` : "Not met yet"}</div>`)).join("")}</div>`;
  });
  return h;
}
const COLORS = ["#e2572f", "#2f9f8f", "#e0a92c", "#8a5fd0", "#e0608f", "#4a86d8"];
function friends(v: ShopView) {
  const board = (b: Board | null, name: string) => `<h3>${name}</h3>${b ? (b.rows.length ? `<ol>${b.rows.map((r) => `<li value="${r.rank}" class="${r.me ? "me" : ""}">${esc(r.name)}<span>${short(r.value)}</span></li>`).join("")}</ol>` : "<p>Nobody yet. Be the first.</p>") : "<p>The board could not be loaded.</p>"}`;
  const r = v.room;
  return `<div class="plain">${!v.patch ? "<p>Playing together and the boards work when the game is opened on Patch.</p>" : r
    ? `<h3>Your crew</h3>${r.people.map((p) => `<p style="color:${COLORS[p.color % 6]}">${esc(p.name)}${p.me ? " (you)" : ""}${p.host ? ", leads" : ""}${p.here ? "" : ", reconnecting"}</p>`).join("")}<p>Code</p><div class="code">${r.code}</div><button data-do="invite">Copy invite link</button><button data-do="leave" class="quiet">Leave the crew</button>`
    : `<h3>Steal together</h3><p>Up to four thieves. Everyone is paid the same haul, at the prices of their own furthest giant.</p><button data-do="create" ${v.roomMessage.endsWith("…") ? "disabled" : ""}>Invite friends</button><button data-do="quick" ${v.roomMessage.endsWith("…") ? "disabled" : ""}>Join anyone</button><p><input id="codeIn" maxlength="6" placeholder="CODE" aria-label="Room code" autocomplete="off" /> <button data-do="join">Join</button></p>`}${v.roomMessage ? `<p role="status">${esc(v.roomMessage)}</p>` : ""}
    <h3>Your hood</h3><div class="swatches">${COLORS.map((c, i) => `<button data-color="${i}" aria-label="Hood colour ${i + 1}" aria-pressed="${v.save.color === i}" style="background:${c}"></button>`).join("")}</div>
    ${v.patch ? board(v.boards.daily, `Today's giant: ${GIANTS[v.daily].name}`) + (v.save.finale ? board(v.boards.endless, "Endless nights") : "") : ""}
    <h3>Progress</h3><p>${v.where}</p>${v.trouble ? `<p>${esc(v.trouble)}</p>` : ""}${v.patch && !v.signedIn ? `<button data-do="signin" class="quiet">Sign in to keep it everywhere</button>` : ""}</div>`;
}
