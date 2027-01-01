// Pictures of play for the store page, HUD and all: node test/gallery.mjs [name ...]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const L = (n, ...ids) => Object.fromEntries(ids.map((i) => [i, n])), one = L(13, "fence", "bag", "boots", "feet", "gloves"), two = { ...one, ...L(11, "cloth", "pocket", "padding", "arms", "double") }, three = { ...two, ...L(11, "rats", "nerves", "lullaby", "hook", "crowbar") }, four = { ...three, ...L(11, "appraiser", "cart", "glider", "sheep", "return") };
const SHOTS = {
  "1-bumble": { save: { rounds: 9, giant: 1, levels: L(5, "fence", "bag", "boots") }, giant: 0, at: [13, 2, 24], look: [0, 12, -12], take: 2 },
  "2-freeze": { save: { rounds: 9, giant: 1, levels: one }, giant: 0, at: [3, 15, -2], look: [-3, 21, -24], pitch: -0.3, take: 4, eye: true },
  "4-strider": { save: { rounds: 90, giant: 4, crowns: 3, levels: three }, giant: 3, at: [3, 16, 0], look: [0, 18, -24], take: 6 },
  "5-sniffles": { save: { rounds: 50, giant: 2, crowns: 1, levels: two }, giant: 1, at: [15, 2, 12], look: [2, 12, -18], take: 3 },
  "6-squint": { save: { rounds: 170, giant: 6, crowns: 5, levels: four }, giant: 5, at: [14, 2, 22], look: [0, 12, -12], take: 5 },
  "7-burrow": { save: { rounds: 30, giant: 2, crowns: 1, coins: 2400, levels: two, curios: [0, 3, 5, 8, 11, 14] }, shop: true },
  "8-ron": { save: { rounds: 70, giant: 3, crowns: 2, levels: three }, giant: 2, at: [16, 2, 16], look: [0, 12, -10], take: 4 },
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SHOTS), b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] }); mkdirSync("store/shots", { recursive: true });
await Promise.all([0, 1, 2].map(async (lane) => { for (const name of names.filter((_, i) => i % 3 === lane)) {
  const S = SHOTS[name], p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 }); p.setDefaultTimeout(40000); p.on("pageerror", (e) => console.log(name, "ERR", e.stack.slice(0, 300)));
  await p.goto("http://localhost:5180/"); await p.waitForFunction(() => window.game && game.view !== "load" && !document.getElementById("loading"));
  await p.evaluate(async (S) => { game.set(S.save); game.save.told.push("home", "snore", "snore ", "lighter", "omen"); if (S.shop) game.openShop(); else await game.start(S.giant, "night", ""); }, S);
  if (!S.shop) {
    await p.keyboard.press("KeyW", { delay: 30 }); await p.waitForTimeout(3500);
    await p.evaluate((S) => { const w = game.world; w.left = 104; for (const l of w.loot.filter((l) => l.state === "there" && ["crumb", "button", "coin"].includes(l.type)).slice(0, S.take)) { l.state = "carried"; l.by = l.owner = l.who = w.loot.find((x) => x.by)?.by ?? l.by; } game.put(...S.at); const P = game.player.pos; game.look(Math.atan2(P.x - S.look[0], P.z - S.look[2]), S.pitch ?? 0.02); }, S);
    await p.waitForTimeout(1600); await p.keyboard.down("KeyW"); await p.waitForTimeout(350); await p.keyboard.up("KeyW");
    if (S.eye) { await p.evaluate(() => { game.world.noise = 100; }); await p.waitForFunction(() => game.world.eye === "open"); await p.waitForTimeout(1000); }
  } else await p.waitForTimeout(2500);
  await p.screenshot({ path: `store/shots/${name}.png` }); await p.close();
} })); await b.close();
