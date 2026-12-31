import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--mute-audio"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("console", (m) => { if (["error", "warning"].includes(m.type())) console.log("CONSOLE", m.type(), m.text()); });
p.on("pageerror", (e) => console.log("PAGEERROR", e.message));
const t0 = Date.now();
await p.goto(process.env.URL ?? "http://localhost:5180/");
await p.waitForFunction(() => window.game);
console.log("ready ms", Date.now() - t0);
await p.waitForTimeout(800);
await p.screenshot({ path: "shots/1-start.png" });
const cam = async (name, pos, at) => {
  const url = await p.evaluate(([pos, at]) => {
    const g = window.game, c = g.camera.clone();
    c.position.set(...pos); c.lookAt(...at); g.renderer.render(g.scene, c);
    return g.renderer.domElement.toDataURL("image/jpeg", 0.85);
  }, [pos, at]);
  const { writeFileSync } = await import("node:fs");
  writeFileSync(`shots/${name}.jpg`, Buffer.from(url.split(",")[1], "base64"));
};
await cam("2-over", [42, 34, 42], [0, 6, -2]);
await cam("3-face", [6, 24, 0], [0, 12, -24]);
await cam("4-side", [48, 12, -6], [0, 7, -2]);
console.log(await p.evaluate(() => ({ loot: window.game.loot.map((l, i) => window.game.world.loot[i].type + " " + l.pos.toArray().map((v) => v.toFixed(1))), p: window.game.player.pos.toArray(), mode: window.game.player.mode, tris: window.game.renderer.info.render.triangles })));
await b.close();
