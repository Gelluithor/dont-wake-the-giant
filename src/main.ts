import * as THREE from "three";
import { builtBy, CAMP } from "../shared/camp.ts";
import { CARD, dailyCard, deal, modsOf, suits } from "../shared/cards.ts";
import { jobText } from "../shared/jobs.ts";
import { DREAM, LOOT, MOVE, NOISE, PLACES, QUIRK, TEAM_REACH } from "../shared/config.ts";
import { ECONOMY, UPGRADE, UPGRADES, coinsFor, giantLevels, has, levelOf, quote, short } from "../shared/economy.ts";
import { CURIOS } from "../shared/curios.ts";
import { GIANTS } from "../shared/giants.ts";
import { DAILY_LEVELS, NO_PERKS, perksOf } from "../shared/perks.ts";
import { F } from "../shared/room.ts";
import type { Packet, Seat } from "../shared/room.ts";
import { canTake, carriedBy, dailyOf, hasHelp, isDawn, loadOf, poseOf, pryTime, ready, valueOf } from "../shared/rules.ts";
import type { GameEvent, Mode, Report, World } from "../shared/rules.ts";
import { LAIR, LAIR_R, SPAWN, breathCurve, groundHeight, headToWorld, setPose, time, worldNormal, worldSdf } from "./giant.ts";
import { aimMoon, applyQuality, camera, followHead, keepUp, lampLight, porch, renderer, resize, rungNow, scene, showGiant, shown, startLight } from "./scene.ts";
import { Particles } from "./fx.ts";
import { Hud, $, clock as mmss, drawShop, esc, goals, isTouch, setAppraiser } from "./ui.ts";
import type { Board, Tab } from "./ui.ts";
import { Input } from "./input.ts";
import { Online, Solo, flags } from "./net.ts";
import type { Session } from "./net.ts";
import { Player } from "./player.ts";
import { Keeper, patchApi } from "./save.ts";
import { loadSettings, saveSettings } from "./settings.ts";
import { Sound } from "./audio.ts";
import { Lesson, STEPS } from "./lesson.ts";
import { Story, wipe } from "./story.ts";
import { mood, present, warm } from "./paint.ts";
import { board, campAt, drawCamp, setCamp } from "./camp.ts";
import { drawCharm } from "./charm.ts";
import { COLORS, Thief } from "./thief.ts";
import * as stage from "./stage.ts";

const STEP = 1 / 60, EMOTES = ["Shhh!", "Go go go!", "Help!", "Wait!", "Nice!", "Oops!"];
const canvas = document.getElementById("view") as HTMLCanvasElement;
const settings = loadSettings(), input = new Input(canvas), hud = new Hud(), sound = new Sound(), keeper = new Keeper();
sound.volume = settings.volume; sound.musicOn = settings.music; input.onTouch = () => sound.start();
const fx = new Particles(); scene.add(fx.points);
const player = new Player(), thief = new Thief(COLORS[0]); scene.add(thief.group);
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), at = new THREE.Vector3(), camAt = SPAWN.clone();

// ---------- where we are ----------
let view: "load" | "menu" | "play" | "shop" | "story" = "load";
let session: Session = new Solo({}), room: Online | null = null, story: Story | null = null;
let world: World = session.world, perks = NO_PERKS;
let started = false, paused = false, pausedAt = 0, loading = false, ended = 0;
let lesson: Lesson | null = null, learnt = 0, banked = 0, gained = 0, sold = 0, found: number[] = [], tally = "";
let yaw = 0.35, pitch = 0.16, dist = 6.6, outT = 0, shake = 0, stride = 0, pryTick = 0, puff = 0;
let target: { id: number; ok: boolean } | null = null, prying = -1, hooks: number[] = [], aim: THREE.Vector3 | null = null, omenAt = -1, omen = 0, sneezeT = 0;
let acc = 0, last = performance.now(), clock = 0, jumpQueued = false, grabQueued = false;
// the shop
let tab: Tab = "gear", amount: number | "max" = 1, pick = 0, mode: Mode = "night", roomMessage = "", shopAt = 0, signedIn = false;
const boards: { daily: Board | null; endless: Board | null } = { daily: null, endless: null };
const others = new Map<string, { thief: Thief; out: number; flown: number; name: string; color: number }>(), said = new Map<string, { n: number; until: number }>();

const save = () => keeper.save;
const rate = () => coinsFor(save().levels, save().giant);
const online = () => !!room && session === room;
const inLair = () => Math.hypot(player.pos.x - LAIR.x, player.pos.z - LAIR.z) < LAIR_R && player.pos.y < 3;
const seat = (): Seat => ({ levels: save().levels, giant: save().giant, crowns: save().crowns, curios: save().curios, look: save().color });

// ---------- a night ----------
async function start(g: number, m: Mode, card = "", learn = false) {
  if (loading || view === "story") return;
  if (room) { room.start(g, m, card, save().pity, save().rounds === 0 && m === "night"); return; }
  const s = save(), day = dailyOf(Date.now()); if (m === "daily") g = day.giant;
  const tutorial = learn || (s.rounds === 0 && m === "night"); if (tutorial) g = 0;
  const gear = m === "daily" ? DAILY_LEVELS : s.levels; perks = perksOf(gear); if (m === "daily") card = dailyCard(day.day);
  session = new Solo({
    mode: m, giant: g, seed: m === "daily" ? day.seed : (Math.random() * 2 ** 31) | 0, tutorial, perks: { me: perks },
    extras: !tutorial, card, suited: CARD[card] ? suits(CARD[card], gear) : 0, pity: s.pity,
    crown: !tutorial && s.crowns <= g && giantLevels(s.levels, g + 1) >= ECONOMY.crownLevels,
    curios: tutorial ? [] : CURIOS.map((c, i) => (c.giant === g + 1 && !s.curios.includes(i) ? i : -1)).filter((i) => i >= 0),
  });
  await enterNight();
}
async function enterNight() {
  const mine = session; loading = true; world = session.world;
  if (view === "shop" || view === "menu") void input.lock();
  try { await showGiant(world.giant); } catch { loading = false; roomMessage = "That giant could not be loaded. Check the connection and try again."; openShop(); return; }
  if (mine !== session) return;
  loading = false; world = session.world; lesson = world.tutorialAt >= 0 ? new Lesson() : null;
  // Somebody who knows all this only keeps the beginners company.
  if (lesson && online() && !room!.room.isHost && save().rounds > 0) { lesson.at = STEPS.length; lesson.done = true; room!.learnt(); }
  perks = perksOf(world.mode === "daily" ? DAILY_LEVELS : save().levels);
  player.perks = perks; player.reset(); thief.ragdoll = false; thief.group.visible = true; thief.wear(save().levels);
  banked = world.earned; gained = sold = 0; found = []; started = online(); outT = 0; prying = -1; hooks = []; ended = 0; omen = 0; sneezeT = 0; later = []; lastTick = 0; raiseCamp(world.giant);
  omenAt = world.mode === "night" && save().giant < 6 && save().rounds >= 2 ? 35 + Math.random() * 60 : -1;
  stage.setNight(world, save().crowns > world.giant, save().levels); stage.furnish(save().levels, save().curios); setAppraiser(has(save().levels, "appraiser", 5));
  yaw = 0.3; pitch = 0.16; camAt.copy(SPAWN); acc = 0; camera.clearViewOffset();
  for (const id of ["menu", "shop", "emotes"]) $(id).hidden = true; $("lesson").hidden = !lesson; $("hud").classList.toggle("learning", !!lesson); learnt = 0; $("hud").hidden = false; hud.clear(); input.active = true; input.calm(); $("touch").hidden = !isTouch(); $("say").hidden = !online();
  view = "play"; story = null; (document.activeElement as HTMLElement | null)?.blur();
  hud.help(lesson ? (isTouch() ? "" : `<kbd>Esc</kbd>${!online() || room!.room.isHost ? "Pause, or skip the tutorial" : "Pause"}`) : save().rounds < 4 ? ["WASD Move", "Mouse Look", "Shift Run", "C Sneak", "Space Jump", "E Steal", "Esc Pause"].map((x) => { const [k, ...t] = x.split(" "); return `<kbd>${k}</kbd>${t.join(" ")}`; }).join("") + (online() ? "<kbd>1-6</kbd>Talk" : "") : online() ? "<kbd>1-6</kbd>Talk" : "");
  const tip = `tip${world.giant}`;
  if (lesson) teach();
  else if (!save().told.includes(tip) && world.giant) { save().told.push(tip); hud.note(GIANTS[world.giant].tip, 6); }
  else if (world.mode === "daily") hud.note(`Today's giant, the same for the whole world. ${CARD[world.card]?.text ?? ""}`, 5);
  else if (CARD[world.card]) { hud.shout(CARD[world.card].name, "trick", 1.8); hud.note(CARD[world.card].text, 5); }
  else if (!save().told.includes("snore") && world.extras) { save().told.push("snore"); hud.note("Move while he snores in: the noise hides your steps. Wait while he is quiet.", 6.5); }
  else if (world.mode === "endless") hud.note("No dawn tonight. Three strikes and you are out.", 5);
}
/** Paid out at once, so a closed tab never costs anybody a haul. */
function bank() {
  if (lesson) return; // practice loot is paid once, at the end
  const d = world.earned - banked; if (d <= 0) return;
  banked = world.earned; const c = d * rate(); gained += c; save().coins += c; keeper.keep();
}
/** The card with the current step of the tutorial. */
function teach() {
  if (!lesson) return;
  const s = lesson.step, words = lesson.hint || (isTouch() ? s.touch : s.id === "look" && !input.locked ? "Hold the mouse button and drag." : s.keys), n = s.id === "haul" ? ` <em>${Math.min(2, carriedBy(world, session.me).length)}/2</em>` : "";
  const html = lesson.done ? (online() && !world.over ? "<h2>Help your friends</h2><p>The lesson ends when everybody has done every step.</p>" : "<h2>You are a real thief now</h2><p>Let's see what the haul buys.</p>") : `<h2>${s.title}${n}</h2><p>${esc(words).replace(/\[(\w+)\]/g, "<kbd>$1</kbd>")}</p><div>${STEPS.map((_, i) => `<i class="${i < lesson!.at ? "on" : i === lesson!.at ? "now" : ""}"></i>`).join("")}</div>`;
  const el = $("lesson"); if (el.dataset.h === html) return;
  const fresh = el.dataset.step !== String(lesson.at); el.dataset.h = html; el.dataset.step = String(lesson.at); el.innerHTML = html;
  if (fresh) { el.classList.remove("in"); void el.offsetWidth; el.classList.add("in"); }
}
/** Where the tutorial points: the crumb first, later the closest small thing up on him. */
function lessonTarget() {
  const id = lesson!.step.id, mine = carriedBy(world, session.me).length; if (lesson!.done || mine >= 2 || id === "look" || id === "sneak" || (mine && (id === "freeze" || id === "sell"))) return -1;
  const up = id === "climb" || id === "haul"; let best = -1, d = 1e9;
  if (!up && world.loot[0].state === "there") best = 0;
  else for (const l of world.loot) { if (l.state !== "there" || pryTime(world, session.me, l) > 0) continue; const p = stage.posOf(l.id), k = p.distanceTo(player.pos); if (up && id === "climb" && p.y < 2.5) continue; if (k < d) { d = k; best = l.id; } }
  return best;
}
function lessonMark() { const i = lessonTarget(); if (i >= 0) mark("first", "best", lesson!.step.id === "climb" ? "Up here" : "Steal me", stage.posOf(i), 1.3, true); }
/** The tutorial is over, finished or skipped. Only the very first one pays and counts as a night. */
function graduate(skipped: boolean) {
  if (ended) return; ended = performance.now(); const s = save(), first = s.rounds === 0; lesson = null;
  if (first) {
    s.rounds = 1; s.coins += Math.max(ECONOMY.firstRoundMinimum, Math.min(ECONOMY.firstRound, Math.floor(world.earned * rate())));
    for (const t of ["home", "freeze"]) if (!skipped && !s.told.includes(t)) s.told.push(t);
    tally = skipped ? "<h1>Your burrow</h1><p>Steal things from the giant, bring them here, and freeze when his eye opens. The tutorial waits in the main menu.</p>" : "<h1>That's all there is to it</h1>"; keeper.keep(); void keeper.flush();
  }
  input.release(); sound.end(); setTimeout(() => { if (view === "play") first || room ? openShop() : openMenu(); }, skipped ? 0 : 500);
}
function finish(wentHome = false) {
  if (lesson) { graduate(!lesson.done); return; }
  if (ended) return; ended = performance.now();
  bank(); const s = save();
  const empty = gained < 1, w = world, score = Math.round(w.earned);
  s.rounds++; if (w.mode === "night") s.card = w.card; let extra = "", title = w.mode === "endless" ? `You lasted ${mmss(w.left)}` : empty ? "Home, with empty pockets" : wentHome ? "Home early" : "Home before sunrise";
  if (w.mode === "night") s.best.night = Math.max(s.best.night, gained);
  if (w.mode === "endless") { if (score > s.best.endless) { extra += "<p>That is your longest haul yet.</p>"; s.best.endless = score; } }
  if (w.mode === "daily") { const day = dailyOf(Date.now()).day; if (s.best.daily.day !== day || score > s.best.daily.score) s.best.daily = { day, score }; extra += `<p>Today's score: ${short(score)}. Your best today: ${short(s.best.daily.score)}.</p>`; }
  if (w.mode !== "night" && !online() && signedIn && score > 0) void patchApi()?.score(w.mode, score).then(() => { boards[w.mode as "daily"] = null; if (tab === "friends") void loadBoards(); }).catch(() => { /* the save still has it */ });
  if (w.extras && w.mode !== "endless" && w.jobs.length) { const done = w.jobs.length - (w.job ? 1 : 0); if (done) extra += `<p>${done === 1 ? "One wish of the fence" : `${done} wishes of the fence`} came true.</p>`; }
  if (found.length) extra += `<p class="new">New on the shelf: ${found.map((i) => CURIOS[i].name).join(", ")}.</p>`;
  const crowned = w.crown && s.crowns === w.giant && giantLevels(s.levels, w.giant + 1) >= ECONOMY.crownLevels;
  tally = `<h1>${title}</h1><div class="big coin">${short(Math.ceil(gained))}</div><p>${sold ? `${sold} ${sold === 1 ? "piece" : "pieces"} sold, best trip ${short(Math.ceil(w.best * rate()))}.` : "Nothing sold. Bring loot to the burrow before the clock runs out."}</p>${extra}`;
  if (crowned) {
    s.crowns++; if (s.crowns < 6) { s.giant = s.crowns + 1; s.coins = 0; pick = s.giant - 1; tally = `<h1>Say hello to ${GIANTS[s.giant - 1].name}</h1><p>Your old coins are crumbs down here, so you start from nothing. Your gear stays, and his loot is worth five times as much.</p>`; }
    else { s.finale = true; tally = "<h1>Every crown is yours</h1><p>Endless raids are open: no dawn, three strikes, and he sleeps lighter by the hour.</p>"; }
    mode = "night";
  }
  keeper.keep(); void keeper.flush(); input.release(); sound.end();
  setTimeout(() => { if (view !== "play") return; if (crowned) tell(w.giant); else openShop(); }, wentHome ? 0 : 900);
}
function tell(g: number) {
  document.exitPointerLock?.(); input.active = false; $("hud").hidden = $("touch").hidden = true; $("vignette").className = "";
  thief.ragdoll = false; view = "story"; story = new Story(g, camAt, sound, COLORS[save().color]);
  if (room) room.hello(); $("skip").focus();
}
async function closeStory() { const s = story; if (!s) return; story = null; loading = true; await s.close().catch(() => {}); loading = false; if (view === "story") openShop(); }

// ---------- the burrow ----------
function openShop() {
  document.exitPointerLock?.(); input.active = false; input.release(); view = "shop"; shopAt = performance.now(); paused = false; $("pause").hidden = true;
  $("hud").hidden = $("touch").hidden = $("emotes").hidden = true; $("vignette").className = ""; $("menu").hidden = true; $("shop").hidden = false; camera.clearViewOffset();
  thief.ragdoll = false; outT = 0; player.reset(); thief.wear(save().levels); stage.furnish(save().levels, save().curios); setPose({ roll: 0, legL: 0, legR: 0, shudder: 0 });
  for (const p of stage.pieces) p.obj.visible = p.pillar.visible = p.star.visible = false;
  if (pick > save().giant - 1) pick = save().giant - 1;
  raiseCamp(shown.giant); redraw(); focusGo();
}
/** The title, over the sleeping giant. Everything starts here, except a friend's invitation. */
function openMenu() {
  document.exitPointerLock?.(); input.active = false; input.release(); view = "menu"; shopAt = performance.now(); paused = false; lesson = null;
  for (const id of ["pause", "hud", "touch", "emotes", "shop"]) $(id).hidden = true; $("vignette").className = ""; $("menu").hidden = false; camera.clearViewOffset();
  thief.ragdoll = false; thief.group.visible = true; outT = 0; player.reset(); thief.wear(save().levels); setPose({ roll: 0, legL: 0, legR: 0, shudder: 0 });
  for (const p of stage.pieces) p.obj.visible = p.pillar.visible = p.star.visible = false;
  const s = save(); raiseCamp(shown.giant); $("mPlay").textContent = s.rounds ? "Continue" : "Play";
  $("mWhere").textContent = s.rounds ? `${GIANTS[s.giant - 1].name}, giant ${s.giant} of 6. ${short(Math.floor(s.coins))} coins in the burrow.` : "Your first night comes with a short tutorial.";
  crewOpen = !!room; if (!room) roomMessage = ""; drawCrew(); if (!crewOpen) $("mPlay").focus({ preventScroll: true });
}
const focusGo = () => (($("cards").hidden ? $("next") : $("cards").querySelector("button")) as HTMLElement | null)?.focus({ preventScroll: true });
/** What stands on this giant: the crew builds with whoever has the most of his gear. */
function raiseCamp(g: number) {
  if (view === "play" && world.mode === "daily") { setCamp(0); return; }
  let n = giantLevels(save().levels, g + 1);
  if (room) for (const p of room.room.players) { const l = (p.data as { levels?: Record<string, number> } | undefined)?.levels; if (l) n = Math.max(n, giantLevels(l, g + 1)); }
  setCamp(builtBy(n));
}
const hand = () => (mode === "night" && save().rounds >= 2 ? deal(save().rounds, save().card, CURIOS.some((c, i) => c.giant === pick + 1 && !save().curios.includes(i))) : []);
/** The crew on the title screen: open to friends from the very first second, tutorial included. */
function drawCrew() {
  $("mCrew").hidden = !crewOpen; $("menu").querySelector("nav")!.hidden = crewOpen; $("mWhere").hidden = crewOpen; if (!crewOpen) return;
  const el = $("mCrew"), fresh = save().rounds === 0, r = room?.room, code = (document.getElementById("mCode") as HTMLInputElement | null)?.value ?? "", typing = document.activeElement?.id === "mCode", was = (document.activeElement as HTMLElement | null)?.dataset?.m;
  const host = r?.players.find((p) => p.id === r.host)?.name ?? "the leader", busy = roomMessage.endsWith("…");
  const html = !patchApi()?.has("rooms") ? `<p>Playing together works when the game is opened on Patch.</p>` : `${r ? `<h2>Your crew</h2><ul>${r.players.map((p) => `<li><i style="background:#${COLORS[colorOf(p.id)].toString(16).padStart(6, "0")}"></i>${esc(p.name ?? "Thief")}${p.id === r.me.id ? " (you)" : ""}${p.connected ? "" : ", reconnecting"}</li>`).join("")}${Array.from({ length: Math.max(0, 4 - r.players.length) }, () => "<li class=\"free\"><i></i>Free spot</li>").join("")}</ul>
    <button data-m="go" class="main" ${r.isHost || !fresh ? "" : "disabled"}>${r.isHost ? (fresh ? (r.players.length > 1 ? "Start together" : "Start, friends can join later") : "To the burrow") : fresh ? `Waiting for ${esc(host)}` : "To the burrow"}</button><button data-m="invite">Copy invite link</button><p>Or tell them the code: <b>${r.code}</b></p>` : `<button data-m="create" class="main" ${busy ? "disabled" : ""}>Start a crew</button>`}
    ${!r || r.players.length < 2 ? `<form><input id="mCode" maxlength="6" placeholder="CODE" aria-label="Room code" autocomplete="off" /><button data-m="join">Join a friend</button></form>` : ""}` ;
  const all = `${html}${roomMessage ? `<p role="status">${esc(roomMessage)}</p>` : ""}<button data-m="back">${r ? "Leave the crew" : "Back"}</button>`;
  if (el.dataset.h === all) return; el.dataset.h = all; el.innerHTML = all;
  const box = document.getElementById("mCode") as HTMLInputElement | null; if (box) { box.value = code; if (typing) box.focus(); }
  if (was) (el.querySelector(`[data-m="${was}"]`) as HTMLElement | null)?.focus({ preventScroll: true }); else if (!typing) (el.querySelector(".main") as HTMLElement | null)?.focus({ preventScroll: true });
}
let crewOpen = false;
function redraw() {
  if (view === "menu") { drawCrew(); return; }
  if (view !== "shop") return;
  const green = save().rounds <= 1 && !Object.keys(save().levels).length, rich = green && save().coins >= ECONOMY.firstRoundMinimum;
  $("shop").classList.toggle("buyfirst", rich); $("shop").classList.toggle("gofirst", save().rounds === 1 && !green); $("toMenu").hidden = !!room;
  const coach = rich ? "<p><b>Spend it first.</b> Buy the glowing upgrade: with a Better Fence, everything you steal pays more.</p>" : save().rounds === 1 ? "<p><b>Now for real.</b> You have three minutes until sunrise.</p>" : save().rounds === 2 && !room ? "<p><b>Pick a card.</b> Each one changes the night, for better and worse.</p>" : "";
  const s = save(), boss = !room || room.room.isHost, lob = room?.lobby, left = lob?.starts ? Math.max(0, Math.ceil((lob.starts - room!.room.now()) / 1000)) : 0;
  const people = room ? room.room.players.map((p) => ({ name: p.name ?? "Thief", me: p.id === room!.me, host: p.id === room!.room.host, here: p.connected, color: colorOf(p.id) })) : [];
  const today = dailyOf(Date.now()).giant, what = mode === "daily" ? `Rob today's giant` : mode === "endless" ? "Start an endless raid" : `Rob ${GIANTS[pick].name}`;
  drawShop({ save: s, tab, amount, giant: pick + 1, mode, tally: `${tally || "<h1>Your burrow</h1>"}${coach}${(coach && s.rounds < 2 ? [] : goals(s)).map((g) => `<p>${esc(g)}</p>`).join("")}`,
    next: left ? `Starting in ${left}` : boss ? what : `Waiting for ${esc(people.find((p) => p.host)?.name ?? "the leader")}`, canStart: boss && !left && !loading,
    where: keeper.where === "account" ? "Saved to your Patch account." : patchApi() ? "Saved in this browser. Sign in and it follows you anywhere." : "Saved in this browser.", trouble: keeper.trouble, signedIn, patch: !!patchApi()?.has("rooms"),
    room: room ? { code: room.room.code, people, busy: "" } : null, boards, daily: today, roomMessage, hand: boss && !left ? hand() : [] });
}
function buy(id: string) {
  const s = save(), u = UPGRADE[id], l = levelOf(s.levels, id), had = builtBy(giantLevels(s.levels, u.giant)), q = quote(u, l, s.coins, amount);
  if (!q.ok) { sound.no(); return; }
  s.coins -= q.cost; s.levels[id] = l + q.count; if (s.coins < 1e-6) s.coins = 0;
  const mile = Math.floor(s.levels[id] / 5) > Math.floor(l / 5);
  if (mile) { sound.milestone(); shake = Math.max(shake, 0.35); const c = porch.localToWorld(_v.set(0, 2.6, 2)); for (const k of [0xffc53d, 0xff7a5a, 0x8fe0c0, 0xfff4d6]) fx.burst(c, 22, k, 6, new THREE.Vector3(0, 7, 0), 1.5, 11, 0.24); }
  else { sound.buy(s.levels[id]); fx.burst(_v.copy(LAIR).setY(1.4), 10, 0xffc53d, 2.6, new THREE.Vector3(0, 5, 0), 0.9, 12); }
  const now = builtBy(giantLevels(s.levels, u.giant)); if (now > had) { sound.fanfare(); tally = `<h1>${CAMP[now - 1].name} built</h1><p>${CAMP[now - 1].text} It now stands on ${GIANTS[u.giant - 1].name} every night.</p>`; raiseCamp(shown.giant); }
  cheer = 1.1; thief.wear(s.levels); stage.furnish(s.levels, s.curios); keeper.keep(); room?.hello(); redraw();
  const row = document.querySelector(`[data-up="${id}"]`); row?.classList.add("hit");
  if (!(document.activeElement instanceof HTMLButtonElement)) focusGo();
}
let cheer = 0, later: { at: number; do: () => void }[] = [], lastTick = 0;
async function loadBoards() {
  const p = patchApi(); if (!p?.has("rooms")) return;
  const me = await p.getPlayer().catch(() => null);
  for (const k of ["daily", "endless"] as const) try { const b = await p.leaderboard(k, { limit: 10 }); boards[k] = { rows: b.entries.map((e) => ({ rank: e.rank, name: e.player.name ?? e.player.handle ?? "Thief", value: e.value, me: e.player.id === me?.id })), me: b.me?.rank ?? null }; } catch { boards[k] = null; }
  redraw();
}

// ---------- friends ----------
/** Your own hood stays yours; friends who picked the same one get the next free colour. */
const colorOf = (id: string) => {
  const mine = save().color % 6, taken = new Set([mine]);
  if (!room || id === room.me) return mine;
  for (const p of room.room.players) {
    if (p.id === room.me) continue;
    let c = ((p.data as { look?: number } | undefined)?.look ?? 0) % 6; for (let i = 0; i < 6 && taken.has(c); i++) c = (c + 1) % 6;
    taken.add(c); if (p.id === id) return c;
  }
  return (mine + 1) % 6;
};
async function gather(how: "create" | "quick" | "join", code = "") {
  const p = patchApi(); if (!p || room) return;
  roomMessage = how === "create" ? "Opening a room…" : "Knocking…"; redraw();
  try {
    const r = how === "create" ? await p.rooms.create({ max: 4 }) : how === "quick" ? await p.rooms.quickMatch({ max: 4 }) : await p.rooms.join(code.trim().toUpperCase());
    room = new Online(r, seat); roomMessage = ""; r.setMyData({ look: save().color, levels: save().levels });
    room.onRound = () => { if (view === "story") { story = null; $("story").hidden = true; wipe(1); } session = room!; syncCrew(); void enterNight(); };
    room.onLobby = () => redraw();
    room.onPeople = (t) => { syncCrew(); if (t && view === "play") hud.note(t, 2); else if (t) roomMessage = `${t}.`; redraw(); };
    room.onEmote = (id, n) => { said.set(id, { n, until: performance.now() + 2200 }); sound.emote(n); };
    room.onClose = (why) => { const was = online(); drop(); roomMessage = `The room closed. ${why ?? ""}`; if (was && view === "play") finish(true); else redraw(); };
    syncCrew(); if (how === "create") void invite();
  } catch (e) { const c = (e as { code?: string }).code; roomMessage = c === "not_found" || c === "room_not_found" ? "No room has that code. Check it and try again." : c === "room_full" || c === "full" ? "That crew is already four thieves." : `That did not work: ${(e as Error).message}`; }
  redraw();
}
async function invite() { try { const i = await room!.room.invite(); roomMessage = i.copied ? "Invite link copied. Send it to a friend." : `Send this link: ${i.link}`; } catch { roomMessage = `Tell them the code: ${room?.room.code}`; } redraw(); }
const leaveCrew = () => { if (!room) return; room.leave(); drop(); session = new Solo({}); };
function drop() { room = null; for (const o of others.values()) scene.remove(o.thief.group); others.clear(); said.clear(); }
function syncCrew() {
  if (!room) return;
  for (const [id, o] of others) if (!room.remotes.has(id)) { scene.remove(o.thief.group); others.delete(id); }
  for (const r of room.remotes.values()) {
    const color = colorOf(r.id), data = room.room.players.find((p) => p.id === r.id)?.data as { levels?: Record<string, number> } | undefined; let o = others.get(r.id);
    if (o && o.color !== color) { scene.remove(o.thief.group); others.delete(r.id); o = undefined; }
    if (!o) { o = { thief: new Thief(COLORS[color % 6]), out: 0, flown: 0, name: r.name, color }; others.set(r.id, o); scene.add(o.thief.group); }
    try { o.thief.wear(data?.levels ?? {}); } catch { /* plain clothes */ }
  }
}
function emote(n: number) { if (!online()) return; room!.emote(n); $("emotes").hidden = true; }

// ---------- what happens ----------
function blow(who: Thief, pos: THREE.Vector3, mine: boolean) {
  const dir = new THREE.Vector3().subVectors(pos, stage.mouth).setY(0).normalize();
  who.launch(new THREE.Vector3(dir.x * 25, 15, dir.z * 25)); sound.blow(); shake = Math.max(shake, mine ? 1 : 0.3);
  for (let i = 0; i < 70; i++) fx.burst(_v.copy(stage.mouth).lerp(pos, Math.random()), 1, 0xe8f0ff, 2.5, _d.set(dir.x * 26, 4, dir.z * 26), 0.9, 0, 0.3);
}
const near = (x: number, z: number, r: number) => Math.max(0, 1 - Math.hypot(player.pos.x - x, player.pos.z - z) / r);
function onEvent(e: GameEvent) {
  lesson?.event(e, session.me);
  const me = "id" in e && e.id === session.me;
  switch (e.k) {
    case "warn": if (!lesson && !save().told.includes("freeze")) { save().told.push("freeze"); hud.note("Let go of everything before his eye opens!", e.len + 1); } sound.warn(e.len); hud.shout("He's waking up…", "warn", e.len); break;
    case "open": sound.open(); hud.shout(e.sheep ? "RUN! He sees the sheep" : "FREEZE!", e.sheep ? "trick" : "open", 1.3); shake = Math.max(shake, 0.5); break;
    case "close": sound.close(); if (world.mode !== "endless" && world.wakes > 0 && world.wakes <= 5 && !save().told.includes("lighter")) { save().told.push("lighter"); hud.note("Each time he wakes, he sleeps lighter: everything gets louder. Watch the z's.", 5); } break;
    case "caught": {
      if (!me) { const o = others.get(e.id); if (o) { o.out = 9; o.flown = 0; blow(o.thief, o.thief.joints[1], false); } break; }
      if (e.safe) { hud.note("Caught! In a real night he blows you away and takes the loot back.", 3.5); break; }
      outT = perks.back; player.hooked = null; blow(thief, player.pos, true); hud.note(e.lost ? "Blown away! Your loot is back on the giant." : "Blown away!"); break;
    }
    case "dodge": if (me) { sound.dodge(); hud.shout("Phew!", "trick", 0.9); hud.note(e.left ? `He blinked. ${e.left} more ${e.left === 1 ? "chance" : "chances"}.` : "He blinked. That was your last chance.", 2.4); fx.burst(player.pos, 24, 0x8fe0ff, 3, undefined, 1, 2); } break;
    case "pick": {
      const p = stage.posOf(e.loot), c = e.curio >= 0 ? 0xe59aff : 0xffd97a; fx.burst(p, e.gold ? 40 : 14, c, e.gold ? 4.5 : 2.6, undefined, 0.8, 9, 0.17);
      if (!me) break;
      if (e.curio >= 0) { sound.curio(); hud.note(`${CURIOS[e.curio].name}! Get it home for your shelf.`, 3); } else if (e.gold) { sound.gold(); hud.shout("Golden!", "good", 1); } else sound.pick(e.count);
      shake = Math.max(shake, 0.12);
      if (e.type === "crown") { hud.shout("THE CROWN!", "good", 1.6); sound.gold(); hud.note("Get it to the burrow. Everything depends on it.", 4); }
      else if (!lesson && !save().told.includes("home")) { save().told.push("home"); hud.note("Carry it to the glowing burrow. More loot at once pays more.", 4.5); }
      break;
    }
    case "sell": {
      const c = e.value * rate(), from = me ? player.pos : others.get(e.id)?.thief.joints[1] ?? LAIR; sold += e.count; bank();
      for (const id of e.curios) if (!save().curios.includes(id)) { save().curios.push(id); found.push(id); keeper.keep(); }
      if (e.sack >= 0) {
        save().pity = e.sack === 2 ? 0 : save().pity + 1; keeper.keep();
        if (me) { hud.shout("In the sack...", "trick", 0.9); later.push({ at: clock + 0.75, do: () => {
          if (e.sack === 2) { sound.fanfare(); hud.shout("JACKPOT!", "good", 2); shake = 0.7; for (const k of [0xffc53d, 0xff7a5a, 0x8fe0c0, 0xe59aff]) fx.burst(_v.copy(player.pos).setY(player.pos.y + 1), 40, k, 7, new THREE.Vector3(0, 11, 0), 1.8, 12, 0.3); }
          else if (e.sack === 1) { sound.gold(); hud.shout("A fat purse!", "good", 1.3); fx.burst(player.pos, 30, 0xffc53d, 4.5, new THREE.Vector3(0, 8, 0), 1.3, 13, 0.25); }
          else { sound.pick(3); hud.shout(["A bent spoon", "An old sock", "Somebody's lunch"][save().pity % 3], "trick", 1.1); } } }); }
      }
      sound.sell(e.count); if (e.gold) sound.gold(); fx.burst(from, 16 + e.count * 7, 0xffc53d, 3.5, new THREE.Vector3(0, 8, 0), 1.2, 14, 0.24); shake = Math.max(shake, me ? 0.25 : 0);
      if (c >= 0.5) hud.note(`+${short(Math.max(1, c))}${e.mult > 1 ? `  (x${+e.mult.toFixed(2)})` : ""}`, 1.9); if (e.curios.length) { sound.curio(); hud.note(`${CURIOS[e.curios[0]].name} is on your shelf!`, 2.6); }
      break;
    }
    case "throw": stage.throwLoot(e.loot, e.from, e.to, e.secs); sound.jump(); break;
    case "land": fx.cloud(stage.posOf(e.loot), 6, 0xd9c9a8, 0.35); sound.land(0.1); break;
    case "back": break;
    case "quirk": {
      const q = GIANTS[world.giant].quirk;
      if (e.what === "build") { const [text, len] = q === "sneeze" ? ["Aaah... aaah...", QUIRK.sneeze.build] : q === "roll" ? [`He's rolling to ${e.side < 0 ? "his left" : "his right"}!`, QUIRK.roll.build] : ["He's dreaming of a walk...", QUIRK.walk.build]; hud.shout(text, "trick", len); if (q === "sneeze") sound.sneezeIn(len); else sound.rumble(len); }
      if (e.what === "act") { if (q === "sneeze") { sound.sneeze(); hud.shout("TCHOO!", "trick", 0.8); shake = 0.8; sneezeT = QUIRK.sneeze.gust; for (let i = 0; i < 60; i++) fx.burst(stage.mouth, 1, 0xcfeaff, 6, _d.set((Math.random() - 0.5) * 30, 2, 22 + Math.random() * 14), 1.2, 1, 0.35); } else if (q === "roll") { sound.rumble(QUIRK.roll.turn, 0.9); shake = 0.45; } }
      break;
    }
    case "stomp":
      sound.stomp(); shake = Math.max(shake, 0.25 + near(0, 24, 40) * 0.3); fx.cloud(_v.set(e.side * 7, 0.6, 27), 10, 0xcfc4b0, 0.9);
      if (player.riding && player.pos.z > 12 && outT <= 0) { player.fling(_v.set(0, 6, 0)); hud.note("Bounced off!", 1); } break;
    case "bark": sound.bark(0.25 + near(e.x, e.z, 40)); break;
    case "sheep": sound.baa(); fx.cloud(_v.set(e.x, e.y + 0.5, e.z), 12, 0xffffff, 0.5); break;
    case "sheepGone": if (world.sheep || e.blown) sound.baa(); sound.puff(); break;
    case "powder": { sound.powder(); const p = e.id === session.me ? player.pos : others.get(e.id)?.thief.joints[1]; if (p) fx.cloud(p, 30, has(save().levels, "powder", 10) ? 0xb06aff : 0xbfe0ff, 0.9, new THREE.Vector3(0, 2.4, 0)); break; }
    case "crown": break;
    case "perfect": if (me) { sound.perfect(e.n); hud.shout(e.n > 1 ? `Perfect x${e.n}!` : "Perfect!", "good", 1); hud.note(`Nerves of steel: your next sale pays ${e.n * 15}% more.`, 2.4); $("flash").classList.remove("on"); void $("flash").offsetWidth; $("flash").classList.add("on"); fx.burst(player.pos, 26, 0xbff7ff, 4, undefined, 0.9, 3, 0.2); } break;
    case "job": sound.milestone(); hud.shout("Wish granted!", "good", 1.3); hud.note(`${jobText(e.job)}: +${short(Math.max(1, e.value * rate()))}`, 2.8); fx.burst(_v.copy(player.pos).setY(player.pos.y + 1), 30, 0x8fe0c0, 4, new THREE.Vector3(0, 7, 0), 1.2, 11, 0.22); break;
    case "newJob": hud.newJob(); break;
    case "cookie": sound.curio(); hud.note("A dream cookie has appeared. Ten seconds of anything you like!", 3.6); break;
    case "dream": sound.fanfare(); hud.shout("SWEET DREAMS!", "good", 1.5); hud.note("Nothing can wake him now. Run!", 2.6); shake = Math.max(shake, 0.4); stage.eatCookie(); fx.burst(player.pos, 50, 0xffb0e0, 6, new THREE.Vector3(0, 6, 0), 1.4, 8, 0.26); break;
    case "dreamEnd": sound.close(); hud.note("The dream is over. Tiptoe!", 1.8); break;
    case "dawn": sound.dawn(); hud.shout("Dawn rush!", "good", 1.5); hud.note("Everything pays half again as much until sunrise.", 3); break;
    case "hic":
      if (e.soon) { sound.hicSoon(); break; }
      sound.hic(); hud.shout("HIC!", "trick", 0.6); shake = Math.max(shake, 0.35); stage.hop();
      if (player.riding && outT <= 0 && !player.hooked) player.fling(_v.set(player.vel.x * 0.6, 9, player.vel.z * 0.6), 0.1); break;
    case "sooner": sound.no(); hud.shout(`Dawn is ${e.secs} s closer`, "warn", 1.5); hud.note("He can hardly sleep any more. Let him rest!", 2.6); break;
    case "slip": if (me) { sound.no(); hud.note("Too hot! It slipped out of your bag.", 1.8); } break;
    case "over": break;
  }
}

// ---------- a step ----------
const atCart = () => (perkMax((p) => p.cart) > 0 && Math.hypot(player.pos.x - PLACES.cart.x, player.pos.z - PLACES.cart.z) < PLACES.cart.r && player.pos.y < 3) || (perkMax((p) => +p.cart2) > 0 && Math.hypot(player.pos.x - PLACES.cart2.x, player.pos.z - PLACES.cart2.z) < PLACES.cart2.r && player.pos.y < 3);
const perkMax = (f: (p: typeof perks) => number) => Object.values(world.perks).reduce((m, p) => Math.max(m, f(p)), f(perks));
const report: Report = { id: "me", x: 0, y: 0, z: 0, emit: 0, bump: 0, moving: false, sneaking: false, ground: true, prying: -1, out: false };
let reports: Report[] = [], team = false;
function crewReports() {
  reports = [report]; if (!online()) return;
  for (const r of room!.remotes.values()) { const s = r.now; if (s) reports.push({ id: r.id, x: s.x, y: s.y, z: s.z, emit: 0, bump: 0, moving: false, sneaking: false, ground: !!(s.flags & F.ground), prying: -1, out: !!(s.flags & F.out) }); }
}
function findTarget() {
  target = null; if (outT > 0 || inLair()) return;
  let best = MOVE.reach + perks.reach;
  for (const l of world.loot) {
    if (l.state !== "there") continue;
    const d = stage.posOf(l.id).distanceTo(player.pos) - (l.type === "crown" ? 2.2 : 0);
    if (perks.magnet && d < 3 && (l.type === "crumb" || (perks.magnet > 1 && (l.type === "button" || l.type === "coin"))) && started && world.eye !== "open") session.act({ k: "grab", loot: l.id });
    if (d < best) { best = d; target = { id: l.id, ok: canTake(world, session.me, l.id) }; }
  }
}
const wish = new Set<string>();
function useTools() {
  if (outT > 0 || !started) return;
  if (wish.has("KeyQ") && perks.hook) {
    hooks = hooks.filter((t) => t > clock);
    if (hooks.length >= perks.hookShots) sound.no(); else if (!aim) { sound.no(); hud.note("Nothing to hook there. Aim at him, closer.", 1.4); }
    else { hooks.push(clock + perks.hookCool); player.hook(aim); sound.hook(perks.hookSilent); }
  }
  if (wish.has("KeyF") && perks.sheep) { if (ready(world, session.me, "sheep") || world.sheep) sound.no(); else { const p = _v.copy(player.pos).add(_d.set(Math.sin(player.facing), 0, Math.cos(player.facing)).multiplyScalar(1.7)); p.y += 1.5; drop1(p); session.act({ k: "sheep", x: p.x, y: p.y, z: p.z }); } }
  if (wish.has("KeyG") && perks.powder) { if (ready(world, session.me, "powder")) sound.no(); else session.act({ k: "powder" }); }
  if (wish.has("KeyR") && perks.throwing) {
    const items = carriedBy(world, session.me).filter((l) => l.type !== "crown" && l.curio < 0); if (!items.length) { sound.no(); return; }
    const from = thief.hands.clone(), cp = Math.max(-0.2, Math.min(1.1, 0.75 - pitch)), v = Math.sqrt(perks.throwing * 22), vel = _d.set(-Math.sin(yaw) * Math.cos(cp) * v, Math.sin(cp) * v, -Math.cos(yaw) * Math.cos(cp) * v), p = from.clone(); let t = 0;
    while (t < 4) { t += 1 / 50; vel.y -= 22 / 50; p.addScaledVector(vel, 1 / 50); if (t > 0.1 && worldSdf(p.x, p.y, p.z) < 0.25) break; }
    const home = Math.atan2(LAIR.x - from.x, LAIR.z - from.z), going = Math.atan2(p.x - from.x, p.z - from.z), off = Math.abs(Math.atan2(Math.sin(home - going), Math.cos(home - going)));
    if (perks.throwHome && (Math.hypot(p.x - LAIR.x, p.z - LAIR.z) < 9 || (off < 0.25 && Math.hypot(from.x - LAIR.x, from.z - LAIR.z) < perks.throwing * 1.4))) { p.copy(LAIR).setY(0.4); t = Math.max(0.6, t); }
    session.act({ k: "throw", from: [from.x, from.y, from.z], to: [p.x, p.y, p.z], secs: t, all: perks.throwAll });
  }
}
const drop1 = (p: THREE.Vector3) => { for (let i = 0; i < 40; i++) { const d = worldSdf(p.x, p.y, p.z); if (d < 0.06) break; p.y -= d * 0.8; } };
function tick() {
  if (!started && (input.x || input.y || jumpQueued)) { started = true; }
  const load = loadOf(world, session.me, team), ps = poseOf(world);
  setPose({ breath: breathCurve(world.breath), roll: ps.roll, legL: ps.legL, legR: ps.legR, shudder: ps.shudder });
  let bumped = 0;
  if (outT > 0) {
    thief.tumble(); outT -= STEP;
    if (outT <= 0) { thief.ragdoll = false; player.reset(); if (has(save().levels, "return", 15)) player.fling(_v.set(-3, 9, -5), 0); if (perks.backBurst) fx.cloud(player.pos, 10, 0xfff4d6, 0.5); }
  } else {
    const live = !paused;
    player.step(STEP, { x: live ? input.x : 0, y: live ? input.y : 0, run: input.run, sneak: input.sneak, jump: live && jumpQueued && (player.mode !== "air" || player.airJumped < perks.airJumps), yaw, hold: live && input.down("Space") }, load);
    bumped = player.bump;
    if (player.jumped) { jumpQueued = false; sound.jump(); if (player.mode === "air" && player.airJumped > 0 && has(save().levels, "double", 5)) fx.cloud(_v.copy(player.pos).setY(player.pos.y - 0.4), 9, 0xffffff, 0.4); }
    if (player.landed > 5) { sound.land(perks.landing * Math.min(1, player.landed / 20)); shake = Math.max(shake, Math.min(0.5, player.landed / 40)); fx.cloud(_v.copy(player.pos).setY(player.pos.y - 0.3), 5, 0xd9cdb4, 0.3); }
    if (player.mode !== "air") { stride += player.vel.length() * STEP; if (stride > 1.35) { stride = 0; sound.step((player.sneaking ? 0 : player.running ? 1 : 0.4) * perks.steps, player.riding); } }
    if ((puff += STEP) > 0.07) { puff = 0; const p = _v.copy(player.pos).setY(player.pos.y - 0.35); if (player.running && player.mode === "walk" && has(save().levels, "feet", 15)) fx.cloud(p, 1, 0xd9cdb4, 0.28); if (has(save().levels, "touch", 10) && player.vel.lengthSq() > 4) fx.burst(p, 1, 0xffd76a, 0.5, undefined, 0.9, 1, 0.13); }
    // The sneeze takes everybody who is not holding on.
    if (sneezeT > 0) { sneezeT -= STEP; if (player.riding && player.moving && !player.sneaking) { player.fling(_v.set((player.pos.x < 0 ? -1 : 1) * 6, 8, 11), 0.8); sneezeT = 0; hud.note("He sneezed you off! Stand still and hold on next time.", 2.8); } }
  }
  const night = modsOf(world.card); player.night.gravity = night.gravity; player.night.speed = night.speed * (world.dream ? DREAM.speed : 1);
  if (outT <= 0 && started && player.mode !== "air" && world.eye !== "open") {
    const b = board(player.pos);
    if (b) { player.ride(b.v, b.secs); sound.spring(); sound.whoosh(); shake = Math.max(shake, 0.3); fx.cloud(player.pos, 14, 0xfff4d6, 0.5); if (!save().told.includes(`camp${b.i}`)) { save().told.push(`camp${b.i}`); hud.note(`The ${CAMP[b.i].name.toLowerCase()}! ${CAMP[b.i].text}`, 3); } }
  }
  if (world.cookie?.there && outT <= 0 && started && stage.posOf(world.cookie.spot).distanceTo(player.pos) < MOVE.reach) session.act({ k: "cookie" });
  if (later.length) { for (const l of later.filter((x) => x.at <= clock)) l.do(); later = later.filter((x) => x.at > clock); }
  if (world.dream > 0 && world.dream < 3.05) { const s = Math.ceil(world.dream); if (s !== lastTick) { lastTick = s; sound.countdown(s); } } else lastTick = 0;
  if (player.mode !== "air") jumpQueued = false;
  findTarget(); if (!paused) useTools(); wish.clear();
  const events: GameEvent[] = []; prying = -1; let grabbing = false;
  if (target?.ok && !paused) {
    const l = world.loot[target.id];
    if (pryTime(world, session.me, l) > 0) { if (input.down("KeyE")) prying = target.id; }
    else if (grabQueued && started) { session.act({ k: "grab", loot: target.id }); grabbing = true; }
  }
  grabQueued = false;
  if (prying >= 0 && (pryTick += STEP) > 0.16) { pryTick = 0; sound.pry(); fx.burst(stage.posOf(prying), 2, 0xffe9a0, 2); }
  Object.assign(report, { id: session.me, x: player.pos.x, y: player.pos.y, z: player.pos.z, emit: outT > 0 ? 0 : player.emit, bump: bumped, moving: outT <= 0 && (player.moving || prying >= 0 || grabbing), sneaking: player.sneaking, ground: player.mode !== "air" && !player.riding, prying, out: outT > 0 });
  crewReports(); team = hasHelp(world, report, reports);
  if (started) {
    if (outT <= 0 && carriedBy(world, session.me).length) { if (inLair()) session.act({ k: "sell", at: "home" }); else if (atCart()) session.act({ k: "sell", at: "cart" }); }
    const pk: Packet = { x: player.pos.x, y: player.pos.y, z: player.pos.z, vx: player.vel.x, vy: player.vel.y, vz: player.vel.z, nx: player.normal.x, ny: player.normal.y, nz: player.normal.z, facing: player.facing, emit: report.emit, bump: 0, prying, flags: flags(report, { climbing: player.mode === "climb", air: player.mode === "air", running: player.running, gliding: player.gliding }) };
    session.tick(STEP, report, pk, events); world = session.world;
    if (omenAt > 0 && world.time > omenAt && world.eye === "sleep" && !world.quirk.on) { omenAt = -1; omen = 9; sound.omen(); shake = Math.max(shake, 0.55); if (!save().told.includes("omen")) { save().told.push("omen"); hud.note("What was THAT? It came from behind the hills...", 4); } }
  }
  events.forEach(onEvent); bank();
  if (lesson) {
    const was = lesson.done, i = lessonTarget();
    if (lesson.update(STEP, { yaw, speed: player.moving ? player.vel.length() : 0, sneaking: player.sneaking, height: player.riding || player.mode === "climb" ? player.pos.y : 0, toLoot: i < 0 ? 99 : stage.posOf(i).distanceTo(player.pos) }, world)) { sound.milestone(); fx.burst(_v.copy(player.pos).setY(player.pos.y + 1), 18, 0x8fe0c0, 3.4, new THREE.Vector3(0, 6, 0), 1, 10, 0.2); if (lesson.done) { if (online()) room!.learnt(); sound.fanfare(); hud.shout("Well done!", "good", 2); } }
    if (lesson.wake) { if (online()) room!.practice(); else world.tutorialAt = world.time; }
    teach(); if (was && !online() && (learnt += STEP) > 2.4) { graduate(false); return; }
  }
  if (world.over) finish();
}

// ---------- drawing ----------
const marks = new Map<string, { el: HTMLElement; used: boolean }>();
function mark(key: string, cls: string, text: string, p: THREE.Vector3, lift: number, clamp: boolean) {
  let m = marks.get(key); if (!m) { m = { el: document.createElement("div"), used: true }; $("marks").append(m.el); marks.set(key, m); }
  m.used = true; _n.copy(p).setY(p.y + lift).project(camera); const back = _n.z > 1, off = back || Math.abs(_n.x) > 0.92 || Math.abs(_n.y) > 0.72;
  if (off && !clamp) { m.el.style.display = "none"; return; }
  let x = _n.x, y = _n.y; if (off) { if (back) { x = -x; y = -Math.abs(y) - 0.3; } const k = Math.max(Math.abs(x) / 0.92, Math.abs(y) / 0.72); if (k > 1 || back) { x /= Math.max(k, 0.01); y /= Math.max(k, 0.01); } }
  m.el.style.display = ""; m.el.className = cls; if (m.el.textContent !== text) m.el.textContent = text; m.el.style.transform = `translate(${((x + 1) * 50).toFixed(2)}vw, ${((1 - y) * 50).toFixed(2)}vh) translate(-50%, -100%)`;
}
function drawMarks() {
  for (const m of marks.values()) m.used = false;
  const mine = carriedBy(world, session.me), lv = save().levels;
  if (world.cookie?.there) mark("cookie", "curio", "Dream cookie", stage.posOf(world.cookie.spot), 1.6, true);
  if (mine.length) mark("home", "home", "Burrow", LAIR, 3.4, true);
  if (lesson) lessonMark();
  if (has(lv, "appraiser", 10) && !mine.some((l) => LOOT[l.type].heavy)) { let b = null as null | World["loot"][0]; for (const l of world.loot) if (l.state === "there" && l.type !== "curio" && canTake(world, session.me, l.id) && (!b || valueOf(world, l) > valueOf(world, b))) b = l; if (b) mark("best", "best", b.gold ? `Golden ${LOOT[b.type].name}` : LOOT[b.type].name, stage.posOf(b.id), 1.4, false); }
  for (const l of world.loot) { if (l.state !== "there") continue; if (l.type === "crown") mark("crown", "home", "The crown", stage.posOf(l.id), 4, false); if (l.curio >= 0 && has(lv, "collector", 10)) mark(`c${l.id}`, "curio", "Curio", stage.posOf(l.id), 1.4, false); }
  if (world.dog && world.dog.alert > 0.2) mark("dog", "emote", world.dog.alert > 0.8 ? "!" : "?", _v.set(world.dog.x, 0, world.dog.z), 3.4, false);
  const now = performance.now();
  for (const [id, o] of others) { const s = room?.remotes.get(id)?.now; if (!s || s.flags & F.out) continue; const e = said.get(id); _v.copy(o.thief.joints[2]); if (e && e.until > now) mark(`n${id}`, "emote", EMOTES[e.n], _v, 0.7, true); else mark(`n${id}`, "name", o.name, _v, 0.6, false); }
  const e = said.get(session.me); if (e && e.until > now) mark("me", "emote", EMOTES[e.n], thief.joints[2], 0.7, false);
  for (const [k, m] of marks) if (!m.used) { m.el.remove(); marks.delete(k); }
}
function drawOthers(dt: number) {
  if (!online()) return;
  for (const [id, o] of others) {
    const r = room!.remotes.get(id), s = r?.sample(performance.now()); o.thief.group.visible = !!s; if (!s) continue;
    if (o.out > 0) { o.flown += dt; for (let k = 0; k < Math.max(1, Math.round(dt * 60)); k++) o.thief.tumble(); o.out -= dt; if (o.flown > 0.7 && !(s.flags & F.out)) { o.out = 0; o.thief.ragdoll = false; } }
    else if (s.flags & F.out) { o.thief.group.visible = false; continue; }
    const load = loadOf(world, id);
    if (!o.thief.ragdoll) o.thief.pose({ mode: s.flags & F.climbing ? "climb" : s.flags & F.air ? "air" : "walk", normal: _n.set(s.nx, s.ny, s.nz).normalize(), facing: s.facing, vel: _d.set(s.vx, s.vy, s.vz), sneaking: !!(s.flags & F.sneaking), running: !!(s.flags & F.running), gliding: !!(s.flags & F.gliding), landed: 0 }, _v.set(s.x, s.y, s.z), dt, load.heavy, s.prying >= 0);
    o.thief.draw(load.items.length - load.hands, dt, world.eye === "open");
  }
}
function aimCamera(dt: number, t: number) {
  _v.copy(outT > 0 ? thief.joints[1] : at).y += 0.9;
  camAt.lerp(_v, 1 - Math.exp(-dt * (outT > 0 ? 6 : 18)));
  const cp = Math.cos(pitch), dir = _d.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp), want = outT > 0 ? 9 : innerHeight > innerWidth ? 8 : 6.6; let d = 0.5;
  while (d < want) { const s = worldSdf(camAt.x + dir.x * d, camAt.y + dir.y * d, camAt.z + dir.z * d) - 0.3; if (s < 0.05) break; d += Math.min(s, 0.8); }
  dist += (Math.min(d, want) - dist) * (1 - Math.exp(-dt * (d < dist ? 25 : 5)));
  camera.position.copy(camAt).addScaledVector(dir, dist); camera.lookAt(_n.copy(camAt).setY(camAt.y + 0.95 * Math.min(1, dist / 5))); rattle(dt, t, world.eye === "warn" ? 0.05 : 0);
}
function rattle(dt: number, t: number, extra: number) {
  const k = shake * shake * 0.35 + extra;
  if (settings.shake) { camera.position.x += Math.sin(t * 61) * k; camera.position.y += Math.sin(t * 53 + 1) * k; camera.rotation.z += Math.sin(t * 47) * k * 0.06; }
  shake = Math.max(0, shake - dt * 1.8);
}
function findAim() {
  aim = null; $("aim").hidden = true; if (!perks.hook || outT > 0) return;
  camera.getWorldDirection(_d); const p = camera.position.clone().addScaledVector(_d, dist); let far = dist;
  for (let i = 0; i < 60 && far < perks.hook + dist + 4; i++) { const s = worldSdf(p.x, p.y, p.z); if (s < 0.12) { const l = p.distanceTo(player.pos); worldNormal(p.x, p.y, p.z, _n); if (l < perks.hook && l > 2.5 && _n.y > -0.5) { aim = p.addScaledVector(_n, 0.3); $("aim").hidden = false; $("aim").style.transform = `translate(${innerWidth / 2}px, ${innerHeight / 2}px)`; } return; } p.addScaledVector(_d, Math.max(0.1, s * 0.9)); far += s * 0.9; }
}
function drawNight(dt: number, t: number) {
  at.lerpVectors(player.prev, player.pos, Math.min(1, acc / STEP));
  const load = loadOf(world, session.me, team), ps = poseOf(world);
  if (!thief.ragdoll) thief.pose(player, at, dt, load.heavy, prying >= 0);
  thief.draw(load.items.length - load.hands, dt, world.eye === "open" && outT <= 0);
  drawOthers(dt); followHead();
  stage.drawLoot(world, dt, t, (id) => (id === session.me ? thief.hands : others.get(id)?.thief.hands ?? null), false);
  let eyeOn = outT > 0 ? thief.joints[0] : at; const seen = world.caught.find((id) => id !== session.me); if (seen && !world.caught.includes(session.me)) eyeOn = others.get(seen)?.thief.joints[0] ?? eyeOn;
  stage.drawFace(world, dt, t, eyeOn, ps.roll); stage.drawAnimals(world, dt, t, levelOf(save().levels, "sheep"));
  drawCamp(t, dt); stage.drawCookie(world, dt, t); mood.value += ((isDawn(world) ? 0.3 * (1 - world.left / 30) + 0.1 : 0) - mood.value) * Math.min(1, dt * 2);
  const pop = drawCharm(t, dt, breathCurve(world.breath), world.eye === "sleep" ? 1 : 0); if (pop) fx.burst(pop, 26, 0xc9ecff, 5, undefined, 0.6, 6, 0.22);
  stage.drawRats(dt, t, { n: load.heavy && outT <= 0 ? +has(save().levels, "lift", 5) + +has(save().levels, "lift", 15) : 0, at, dir: player.facing, speed: player.vel.length() });
  stage.drawRope(player.hooked ? thief.joints[4] : null, player.hooked, has(save().levels, "hook", 10));
  omen = Math.max(0, omen - dt); stage.drawOmen(Math.min(1, omen / 2, (9 - omen) / 1.5), t);
  aimCamera(dt, t); findAim(); aimMoon(camAt, 30); drawMarks();
  hooks = hooks.filter((h) => h > clock); let locked = "";
  if (world.loot[30].state === "gone" && world.mode === "night" && save().crowns <= world.giant && !world.crown && stage.posOf(30).distanceTo(player.pos) < 6) locked = `The crown is stuck. It comes loose after ${ECONOMY.crownLevels - giantLevels(save().levels, world.giant + 1)} more levels of his gear.`;
  const peek = world.peek, lit = !!peek && world.eye === "sleep" && !world.quirk.hush && Math.hypot(peek.x - at.x, peek.z - at.z) < QUIRK.peek.radius && outT <= 0;
  hud.update(dt, { world, me: session.me, perks, rate: rate(), target: world.eye === "open" || outT > 0 ? null : target, locked, hook: hooks.length < perks.hookShots ? 0 : Math.min(...hooks) - clock, calm: settings.calm, team, lit, showTools: true });
  const asleep = world.eye === "sleep"; sound.update(dt, world.breath, asleep, world.eye === "open", world.noise, near(stage.mouth.x, stage.mouth.z, 46)); sound.tune(world.breath, asleep && started, world.noise, world.giant, load.items.length > 0, world.dream > 0);
}
let breath = 0;
function drawBurrow(dt: number, t: number) {
  breath = (breath + dt / 5) % 1; setPose({ breath: breathCurve(breath), roll: 0, legL: 0, legR: 0, shudder: 0 }); followHead();
  cheer = Math.max(0, cheer - dt); at.copy(LAIR).add(_v.set(-0.4, 0.45, -0.6)); player.facing = porch.rotation.y; player.mode = "walk"; player.normal.set(0, 1, 0); player.vel.set(0, 0, 0); player.sneaking = player.running = player.gliding = false; player.landed = 0;
  thief.pose(player, at, dt, false, false, cheer > 0 ? 1 : 0); thief.draw(Math.min(8, Math.log10(1 + save().coins) * 2), dt); for (const o of others.values()) o.thief.group.visible = false;
  drawCamp(t, dt); mood.value *= Math.exp(-dt * 3); stage.drawCookie(SLEEPING, dt, t); drawCharm(t, dt, breathCurve(breath), 1); stage.drawRats(dt, t, { n: 0, at, dir: 0, speed: 0 }); stage.drawRope(null, null, false); stage.drawOmen(0, t);
  const tall = innerHeight > innerWidth, w = innerWidth, h = innerHeight, shelves = tab === "shelf" && save().curios.length > 0, panel = $("panel").getBoundingClientRect();
  const from = porch.localToWorld(shelves ? _v.set(4.2, 3.2, 12) : _v.set(Math.sin(t * 0.12) * 0.8, 3.9, tall ? 15 : 14)).clone(), to = porch.localToWorld(shelves ? _v.set(7.2, 2.5, 2) : _v.set(0.3, 2, 1)).clone();
  if (performance.now() - shopAt < 60) { camera.position.copy(from); shopLook.copy(to); } camera.position.lerp(from, 1 - Math.exp(-dt * 4)); shopLook.lerp(to, 1 - Math.exp(-dt * 4)); camera.lookAt(shopLook);
  if (tall) camera.setViewOffset(w, h, 0, Math.round(panel.height / 2), w, h); else camera.setViewOffset(w, h, Math.round(panel.width / 2), 0, w, h);
  rattle(dt, t, 0); aimMoon(LAIR, 22); stage.drawFace(SLEEPING, dt, t, at, 0); sound.update(dt, breath, true, false, 0); sound.tune(breath, true, 0, save().giant - 1, false);
}
/** The title picture: all of him asleep, and one small thief on the way out with a full bag. */
function drawMenu(dt: number, t: number) {
  breath = (breath + dt / 5) % 1; setPose({ breath: breathCurve(breath), roll: 0, legL: 0, legR: 0, shudder: 0 }); followHead();
  at.copy(MENU.thief); at.y = groundHeight(at.x, at.z) + 0.45; player.facing = MENU.turn; player.mode = "walk"; player.normal.set(0, 1, 0); player.vel.set(0, 0, 0); player.sneaking = true; player.running = player.gliding = false; player.landed = 0;
  thief.pose(player, at, dt, false, false, 0); thief.draw(7, dt); for (const o of others.values()) o.thief.group.visible = false;
  drawCamp(t, dt); mood.value *= Math.exp(-dt * 3); stage.drawCookie(SLEEPING, dt, t); drawCharm(t, dt, breathCurve(breath), 1); stage.drawRats(dt, t, { n: 0, at, dir: 0, speed: 0 }); stage.drawRope(null, null, false); stage.drawOmen(0, t);
  const w = innerWidth, h = innerHeight, tall = h > w;
  camera.position.copy(tall ? MENU.tallFrom : MENU.from); camera.position.x += Math.sin(t * 0.16) * 0.7; camera.position.y += Math.sin(t * 0.11) * 0.3; camera.lookAt(tall ? MENU.tallTo : MENU.to);
  rattle(dt, t, 0); aimMoon(_v.copy(at), 40); stage.drawFace(SLEEPING, dt, t, at, 0); sound.update(dt, breath, true, false, 0); sound.tune(breath, true, 0, shown.giant, false);
}
const MENU = { thief: new THREE.Vector3(17, 0, 24), turn: 0.6, from: new THREE.Vector3(20, 4.5, 33), to: new THREE.Vector3(4, 7, 0), tallFrom: new THREE.Vector3(22, 6, 38), tallTo: new THREE.Vector3(6, 4, 0) };
const shopLook = new THREE.Vector3(), SLEEPING = new Solo({}).world;

function frame(now: number) {
  requestAnimationFrame(frame);
  const ms = now - last, dt = Math.min(0.1, ms / 1000); last = now; resize(); keepUp(ms);
  if (view === "load" || loading) { input.endFrame(); return; }
  if (view === "story") { clock += dt; time.value = clock; story?.update(dt); if (story?.done) void closeStory(); input.endFrame(); return; }
  if (view === "play") {
    const stop = paused && !online(), sens = 0.0023 * settings.sensitivity;
    if (!paused) {
      yaw -= input.dx * sens; pitch = Math.max(-1.2, Math.min(1.35, pitch + input.dy * sens));
      if (input.hit("Space")) jumpQueued = true; if (input.hit("KeyE")) grabQueued = true;
      for (const k of ["KeyQ", "KeyF", "KeyG", "KeyR"]) if (input.hit(k)) wish.add(k);
      for (let i = 0; i < 6; i++) if (input.hit(`Digit${i + 1}`)) emote(i);
      if (input.hit("Escape", "KeyP")) setPaused(true);
    } else if (now - pausedAt > 300 && input.hit("Escape", "KeyP")) setPaused(false);
    if (!stop && !ended) { acc += dt; while (acc >= STEP) { acc -= STEP; tick(); if (ended || view !== "play") { acc = 0; break; } } if (!input.down("Space")) jumpQueued = false; }
    if (!stop) { clock += dt; time.value = clock; fx.update(dt); if (view === "play") drawNight(dt, clock); }
  } else { clock += dt; time.value = clock; fx.update(dt); if (view === "menu") drawMenu(dt, clock); else drawBurrow(dt, clock); if (room?.lobby.starts) redraw(); }
  lampLight.intensity = 13 + Math.sin(clock * 9) * 2 + Math.sin(clock * 23) * 1.5;
  input.endFrame(); if (import.meta.env.DEV) { const o = (window as unknown as { game: { view0?: { from: [number, number, number]; to: [number, number, number]; fov: number } } }).game.view0; if (o) { camera.position.set(...o.from); camera.lookAt(...o.to); camera.fov = o.fov; camera.updateProjectionMatrix(); } } present(renderer, scene, camera);
}

// ---------- menus ----------
const field = (id: string) => $(id) as HTMLInputElement;
function setPaused(on: boolean) {
  if (view !== "play" || ended || paused === on) return;
  paused = on; pausedAt = performance.now(); $("pause").hidden = !on; input.release(); if (!online()) sound.mute(on);
  $("pTitle").textContent = "Shhh. Paused."; $("resume").textContent = "Keep stealing"; $("home").hidden = false;
  $("home").textContent = lesson && (!online() || room!.room.isHost) ? "Skip the tutorial" : online() ? "Leave the crew and go home" : "Go home with what is sold";
  if (on) { document.exitPointerLock?.(); $("resume").focus(); } else { (document.activeElement as HTMLElement | null)?.blur(); void input.lock(); }
}
field("sVol").value = String(settings.volume); field("sSens").value = String(settings.sensitivity); field("sShake").checked = settings.shake; field("sMusic").checked = settings.music; field("sCalm").checked = settings.calm;
field("sVol").oninput = () => { settings.volume = +field("sVol").value; sound.volume = settings.volume; if (online() || view === "menu") sound.setVolume(settings.volume); saveSettings(settings); };
field("sSens").oninput = () => { settings.sensitivity = +field("sSens").value; saveSettings(settings); };
for (const [id, k] of [["sShake", "shake"], ["sMusic", "music"], ["sCalm", "calm"]] as const) field(id).onchange = () => { settings[k] = field(id).checked; sound.musicOn = settings.music; saveSettings(settings); };
/** The same card as the pause, opened from the title. */
function settingsOpen(on: boolean) { $("pTitle").textContent = "Settings"; $("resume").textContent = "Done"; $("home").hidden = true; $("pause").hidden = !on; $(on ? "resume" : "mSettings").focus(); }
$("resume").onclick = () => (view === "menu" ? settingsOpen(false) : setPaused(false));
$("mPlay").onclick = () => { sound.click(); if (save().rounds === 0) void start(0, "night"); else { tab = "gear"; openShop(); } };
$("mFriends").onclick = () => { sound.click(); crewOpen = true; drawCrew(); if (patchApi()?.has("rooms")) void gather("create"); };
$("mCrew").onclick = async (e) => {
  const m = (e.target as HTMLElement).closest("button")?.dataset.m; if (!m) return; e.preventDefault(); sound.click();
  if (m === "create") void gather("create"); else if (m === "invite") void invite();
  else if (m === "join") { const c = ($("mCode") as HTMLInputElement).value; if (c.trim().length < 4) { roomMessage = "Type the code your friend sees."; drawCrew(); return; } leaveCrew(); await gather("join", c); }
  else if (m === "back") { leaveCrew(); crewOpen = false; roomMessage = ""; drawCrew(); $("mFriends").focus(); }
  else if (m === "go") { if (save().rounds === 0) void start(0, "night"); else { tab = "gear"; openShop(); } }
};
$("mCrew").addEventListener("submit", (e) => e.preventDefault());
$("mLearn").onclick = () => { sound.click(); void start(0, "night", "", true); };
$("mSettings").onclick = () => { sound.click(); settingsOpen(true); };
$("toMenu").onclick = () => { sound.click(); openMenu(); };
addEventListener("keydown", (e) => {
  if (view === "shop" && e.code === "Escape" && !room && performance.now() - shopAt > 350) { openMenu(); return; }
  if (view !== "menu") return;
  if (!$("pause").hidden) { if (e.code === "Escape") settingsOpen(false); return; }
  if (crewOpen) return;
  const step = { ArrowDown: 1, ArrowUp: -1, KeyS: 1, KeyW: -1 }[e.code]; if (!step) return;
  const all = [...$("menu").querySelectorAll("button")], i = all.indexOf(document.activeElement as HTMLButtonElement); all[i < 0 ? 0 : (i + step + all.length) % all.length].focus(); e.preventDefault();
}); $("tpause").onclick = () => setPaused(true);
$("home").onclick = () => { $("pause").hidden = true; paused = false; sound.mute(false); if (lesson && online() && room!.room.isHost) { room!.learnt(true); return; } if (online()) { room!.leave(); drop(); } world.over = true; finish(true); };
$("skip").onclick = () => story?.skip();
$("say").onclick = () => { $("emotes").hidden = !$("emotes").hidden; };
$("emotes").innerHTML = EMOTES.map((e, i) => `<button data-e="${i}">${e}</button>`).join(""); $("emotes").onclick = (e) => { const n = (e.target as HTMLElement).dataset.e; if (n) emote(+n); };
const go = () => { if (performance.now() - shopAt < 350) return; sound.click(); void start(pick, mode); };
const play = (n: number) => { const c = hand()[n]; if (!c || performance.now() - shopAt < 350 || (room && !room.room.isHost)) return; sound.pick(4); void start(pick, mode, c.id); };
$("cards").onclick = (e) => { const n = (e.target as HTMLElement).closest("button")?.dataset.n; if (n) play(+n); };
addEventListener("keydown", (e) => { if (view === "shop" && !e.repeat && /^Digit[123]$/.test(e.code) && !(e.target instanceof HTMLInputElement)) play(+e.code[5] - 1); });
$("next").onclick = go;
$("tabs").onclick = (e) => { const t = (e.target as HTMLElement).closest("button")?.dataset.tab as Tab | undefined; if (!t) return; tab = t; sound.click(); redraw(); if (t === "friends") void loadBoards(); };
$("amount").onclick = (e) => { const n = (e.target as HTMLElement).dataset.n; if (!n) return; amount = n === "max" ? "max" : +n; sound.click(); redraw(); };
$("nights").onclick = (e) => { const b = (e.target as HTMLElement).closest("button"); if (!b) return; if (b.dataset.giant) { pick = +b.dataset.giant - 1; mode = "night"; } else mode = b.dataset.mode as Mode; sound.click(); redraw(); };
$("page").onclick = (e) => {
  const b = (e.target as HTMLElement).closest("button"); if (!b) return;
  if (b.dataset.buy) buy(b.dataset.buy);
  else if (b.dataset.color) { save().color = +b.dataset.color; repaint(); keeper.keep(); room?.room.setMyData({ look: save().color, levels: save().levels }); redraw(); }
  else if (b.dataset.do === "create" || b.dataset.do === "quick") void gather(b.dataset.do);
  else if (b.dataset.do === "join") void gather("join", field("codeIn").value);
  else if (b.dataset.do === "invite") void invite();
  else if (b.dataset.do === "leave") { leaveCrew(); roomMessage = ""; redraw(); }
  else if (b.dataset.do === "signin") void patchApi()?.signIn({ reason: "Keep your burrow on every device" }).then(async (p) => { if (p) { signedIn = true; await keeper.load(); pick = save().giant - 1; repaint(); openShop(); } }).catch(() => { /* closed */ });
};
$("page").addEventListener("keydown", (e) => { if (e.code === "Enter" && e.target === document.getElementById("codeIn")) void gather("join", field("codeIn").value); });
let hero = thief;
function repaint() { const t = new Thief(COLORS[save().color % 6]); t.wear(save().levels); scene.remove(hero.group); hero = t; scene.add(t.group); Object.assign(thief, t); }
canvas.addEventListener("click", () => { if (view === "play" && !paused) void input.lock(); });
document.addEventListener("pointerlockchange", () => { if (!input.locked && view === "play" && !ended) setPaused(true); });
addEventListener("blur", () => { if (view === "play" && started && !online()) setPaused(true); });
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (view === "play") bank(); keeper.keep(); void keeper.flush(); if (!online()) { if (view === "play") setPaused(true); else sound.mute(true); } } else if (view !== "play") sound.mute(false); });
addEventListener("pagehide", () => { if (view === "play") bank(); keeper.keep(); void keeper.flush(); });
addEventListener("qualitychange", () => applyQuality());

if (import.meta.env.DEV) {
  addEventListener("keydown", (e) => { // shortcuts that a release does not have: coins, and on to the next giant
    if (e.code === "F8") { save().coins += 1000 * 60 ** (save().giant - 1); redraw(); }
    if (e.code === "F9" && save().giant < 6) { save().giant++; save().crowns = save().giant - 1; save().coins = 0; pick = save().giant - 1; openShop(); }
  });
  Object.assign(window, { game: {
    get world() { return world; }, get view() { return view; }, get save() { return save(); }, get out() { return outT; }, get paused() { return paused; }, get yaw() { return yaw; }, get room() { return room; }, get perks() { return perks; }, get loading() { return loading; }, get reports() { return reports; },
    player, thief, camera, renderer, scene, others, get rung() { return rungNow(); }, keepUp, stage, campAt, sdf: worldSdf, upgrades: UPGRADES, get loot() { return stage.pieces; }, look(y: number, p: number) { yaw = y; pitch = p; }, put(x: number, y: number, z: number) { player.pos.set(x, y, z); player.prev.copy(player.pos); player.vel.set(0, 0, 0); player.mode = "air"; player.riding = false; },
    set(o: object) { Object.assign(save(), o); keeper.keep(); pick = save().giant - 1; openShop(); }, start, buy, openShop, openMenu, MENU, get lesson() { return lesson; }, redraw, NOISE, TEAM_REACH, headToWorld, groundHeight,
  } });
}

// ---------- here we go ----------
async function boot() {
  const wanted = keeper.load(); applyQuality(); startLight(); resize();
  await wanted; const s = save(), p = patchApi(); pick = s.giant - 1; if (s.color) repaint();
  try { signedIn = !!(await p?.getPlayer()); } catch { /* a guest */ }
  await showGiant(s.giant - 1); stage.furnish(s.levels, s.curios);
  // The rats kept busy, a little.
  const hours = s.last ? Math.min(ECONOMY.offlineHours, (Date.now() - s.last) / 3.6e6) : 0, rats = levelOf(s.levels, "rats");
  if (rats && hours > 0.15) { const c = hours * ECONOMY.offlinePerHour * ECONOMY.firstRound * rate() * (0.4 + rats * 0.03); s.coins += c; tally = `<h1>Welcome back</h1><p>Your rats found ${short(c)} coins while you were away.</p>`; keeper.keep(); }
  let code: string | null = null; try { code = (await p?.getLaunch())?.room ?? null; } catch { /* no invitation */ }
  view = "shop";
  if (code) { if (s.rounds === 0) { openMenu(); crewOpen = true; } else openShop(); await gather("join", code); tab = room ? "gear" : "friends"; if (!room || session !== room) redraw(); }
  else openMenu();
  await warm(renderer, scene, camera); last = performance.now(); requestAnimationFrame(frame);
  requestAnimationFrame(() => requestAnimationFrame(() => { $("loading").classList.add("done"); setTimeout(() => $("loading").remove(), 500); }));
}
boot().catch((e) => { console.error(e); $("loading").innerHTML = "<p>The giant did not load. Reload the page to try again.</p>"; });
