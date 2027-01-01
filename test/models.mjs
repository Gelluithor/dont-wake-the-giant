import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=metal"] });
await Promise.all(process.argv.slice(2).map(async (w) => { const p = await b.newPage({ viewport: { width: 1400, height: 800 } }); p.on("pageerror", (e) => console.log("ERR", e.message)); p.on("console", (m) => m.type() === "error" && console.log(m.text())); await p.goto("http://localhost:5180/view.html"); await p.waitForFunction(() => window.models); await p.evaluate((w) => window.models(w), w); await p.screenshot({ path: `shots/m-${w}.png` }); }));
await b.close();
