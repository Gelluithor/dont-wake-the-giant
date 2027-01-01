// A real frame of the running game, as a stand-in cover: node test/cover.mjs
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.setDefaultTimeout(10000);
await p.goto("http://localhost:5180/"); await p.waitForFunction(() => window.game); await p.waitForTimeout(400);
await p.evaluate(() => { const g = window.game; g.world.tutorialAt = -1; g.put(3.2, 14, -9); g.world.noise = 100; });
await p.keyboard.press("KeyW", { delay: 30 });
await p.waitForFunction(() => window.game.world.eye === "open"); await p.waitForTimeout(700);
const url = await p.evaluate(() => { const g = window.game, c = g.camera.clone(); c.position.set(6.5, 17, 0.5); c.lookAt(0.8, 15.2, -22); c.rotation.z = 0; g.renderer.render(g.scene, c); return g.renderer.domElement.toDataURL("image/png"); });
mkdirSync("store", { recursive: true }); writeFileSync("store/cover-temporary.png", Buffer.from(url.split(",")[1], "base64"));
await b.close();
