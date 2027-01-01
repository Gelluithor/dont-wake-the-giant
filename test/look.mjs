// node test/look.mjs <giant 1-6> ...: pictures of the giants
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] });
await Promise.all(process.argv.slice(2).map(async (a) => {
  const g = +a - 1, p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(20000);
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.text().slice(0, 1500))); p.on("pageerror", (e) => console.log("ERR", e.message));
  await p.goto("http://localhost:5180/view.html"); await p.waitForFunction(() => window.shoot);
  const s = async (n, ...x) => { const t = await p.evaluate((x) => window.shoot(...x), [g, ...x]); await p.screenshot({ path: `shots/g${a}-${n}.png` }); return t; };
  console.log(a, await s("wide", [40, 24, 38], [0, 6, -4], { stage: 4 })); await s("face", [9, 20, 1], [0, 14, -24], { open: 1 });
  if (process.env.MORE) { await s("spawn", [21, 4.2, 34], [6, 7, -6]); await s("den", [13, 4.5, 21], [21, 2, 33], { stage: 4 }); }
}));
await b.close();
