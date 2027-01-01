// The cover, made of real frames of the running game: node test/cover.mjs [WxH] [out] [cam x,y,z] [look x,y,z] [fov]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [size = "2560x1440", out = "store/cover.png", from = "7.5,15.8,1.5", to = "1.5,18.2,-22", fov = "44", title = "wide", spots = "[[0.44,0.25,0.2,1.2,1],[0.6,0.76,-0.2,1.7],[0.655,0.5,0.3,1.3],[0.775,0.86,-0.5,1.5,1]]"] = process.argv.slice(2), [W, H] = size.split("x").map(Number);
const b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] }), p = await b.newPage({ viewport: { width: W / 2, height: H / 2 }, deviceScaleFactor: 2 }); p.setDefaultTimeout(25000);
p.on("pageerror", (e) => console.log("ERR", e.stack.slice(0, 500)));
await p.goto("http://localhost:5180/"); await p.waitForFunction(() => window.game && window.game.view !== "load" && !document.getElementById("loading"));
await p.evaluate(async ([from, to, fov]) => {
  const g = window.game; g.set({ rounds: 9, giant: 1, crowns: 0, levels: {} }); await g.start(0, "night", ""); g.put(1, 15, -8.5);
  g.view0 = { from: from.split(",").map(Number), to: to.split(",").map(Number), fov: +fov };
}, [from, to, fov]);
await p.keyboard.press("KeyW", { delay: 30 }); await p.waitForTimeout(900); await p.evaluate(() => { game.world.extras = false; game.world.noise = 100; }); await p.waitForFunction(() => game.world.eye === "open"); await p.evaluate(() => { game.world.eyeLen = 99; }); await p.waitForTimeout(900);
console.log(await p.evaluate((spots) => {
  const g = window.game, P = g.player.pos, me = g.thief.group, tint = (o, c) => o.traverse((m) => { if (!m.isMesh || !m.material.color) return; const h = {}; m.material.color.getHSL(h); if (h.s > 0.55 && h.h < 0.06 && h.l > 0.2 && h.l < 0.75) { m.material = m.material.clone(); m.material.color.set(c); } });
  const ground = (x, z) => { let y = 30; for (let i = 0; i < 500; i++) { const d = g.sdf(x, y, z); if (d < 0.02) break; y -= Math.max(0.01, d * 0.6); } return y; };
  const rows = [], V = P.constructor, up = new V(0, 1, 0), at = JSON.parse(spots), y0 = P.y - 0.5;
  g.stage.pieces.forEach((q) => { q.pillar.scale.setScalar(0); q.star.scale.setScalar(0); });
  g.scene.traverse((m) => { if (m.isMesh && m.geometry.type === "ConeGeometry" && m.material.transparent && m.material.opacity < 0.2) m.visible = false; });
  const cam = g.camera; cam.updateMatrixWorld();
  at.forEach(([u, v, twist, k, top], n) => { const ray = new V(u * 2 - 1, 1 - v * 2, 0.5).unproject(cam).sub(cam.position).normalize(), h = cam.position.clone(); for (let i = 0; i < 600; i++) { const d = g.sdf(h.x, h.y, h.z); if (d < 0.03) break; h.addScaledVector(ray, Math.max(0.02, d * 0.7)); } const x = h.x, z = h.z, turn = Math.atan2(cam.position.x - x, cam.position.z - z) + twist - g.player.facing; const o = n ? me.clone(true) : me.clone(true); tint(o, [0xe2572f, 0x2fa08f, 0xe0b02a, 0x8a5fd0][n]); const y = top ? ground(x, z) : h.y + 0.15, c = new V(P.x, y0, P.z).applyAxisAngle(up, turn).multiplyScalar(k); o.rotation.y = turn; o.scale.setScalar(k); o.position.set(x - c.x, y - c.y, z - c.z); g.scene.add(o); rows.push([x, +y.toFixed(1), z]); }); me.visible = false;
  return JSON.stringify({ facing: g.player.facing, rows, eye: g.headToWorld(0, 0, 8)?.toArray?.() });
}, spots));
await p.evaluate(async () => { const all = []; game.scene.traverse((o) => { if (o.type === "Group" && o.position.distanceTo(game.camera.position) < 22) all.push([o, o.position.clone()]); }); await new Promise((r) => setTimeout(r, 300)); for (const [o, q] of all) if (o !== game.thief.group && o.position.distanceTo(q) > 0.15 && o.children.length) o.scale.setScalar(0.0001); });
await p.addStyleTag({ content: `#hud,#vignette,#flash,#touch{display:none!important} #t{position:fixed;${title === "wide" ? "left:4%;bottom:5%;font-size:15.5vh;text-align:left" : "left:0;right:0;bottom:5%;font-size:14.5vw;text-align:center"};font-family:"Lilita One";font-weight:400;line-height:.9;color:#fff3d0;text-shadow:0 .035em 0 #a3331f,0 .07em 0 #6a1d1a,0 .1em .25em #1a0d2a;-webkit-text-stroke:.012em #6a1d1a;transform:rotate(-2deg)}` });
await p.evaluate(() => { const t = document.createElement("div"); t.id = "t"; t.innerHTML = "Don't Wake<br>the Giant"; document.body.append(t); }); await p.waitForTimeout(500);
mkdirSync("store", { recursive: true }); await p.screenshot({ path: out }); await b.close();
