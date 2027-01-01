// node test/sheet.mjs out.png a.png b.png ...: pictures side by side
import { chromium } from "playwright"; import { readFileSync } from "node:fs";
const [out, ...f] = process.argv.slice(2), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 450 * Math.ceil(f.length / 2) } });
await p.setContent(`<style>body{margin:0;display:grid;grid-template-columns:1fr 1fr}img{width:800px;height:450px;object-fit:contain;background:#000}</style>` + f.map((x) => `<img src="data:image/png;base64,${readFileSync(x).toString("base64")}">`).join(""));
await p.screenshot({ path: out }); await b.close();
