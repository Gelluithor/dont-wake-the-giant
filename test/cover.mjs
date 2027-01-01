// The covers, from store/key-art.png: small repairs, 2560x1440, and a tall poster with the title set again. node test/cover.mjs
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
const b = await chromium.launch(), p = await b.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto("http://localhost:5180/"); await p.evaluate(() => document.fonts.load("100px 'Lilita One'"));
const out = await p.evaluate(async (url) => {
  const img = new Image(); img.src = url; await img.decode();
  const make = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; return [c, x]; };
  const [art, a] = make(img.width, img.height); a.drawImage(img, 0, 0);
  const d = a.getImageData(0, 0, art.width, art.height), px = d.data, at = (x, y) => (y * art.width + x) * 4;
  // a stray stick in the purple one's hand: each row gets the cloth on its two sides back
  for (let y = 718; y < 757; y++) { const tip = y < 729, x0 = tip ? 1432 : 1430, x1 = tip ? 1445 : 1450, edge = 1434 + (y - 716) * 0.11; for (let x = x0 + 1; x < x1; x++) for (let k = 0; k < 3; k++) { const t = tip ? (x - x0) / (x1 - x0) : Math.max(0, Math.min(1, (x - edge) / 2)); px[at(x, y) + k] = px[at(x0, y) + k] * (1 - t) + px[at(x1, y) + k] * t; } }
  // the teal one's cheek blushes like everyone else's
  for (let y = 562; y < 584; y++) for (let x = 1114; x < 1140; x++) { const i = at(x, y), e = ((x - 1126) / 8.5) ** 2 + ((y - 573) / 6.5) ** 2; if (e < 1 && px[i] < px[i + 1] + 25) { const m = (px[i] + px[i + 1] + px[i + 2]) / 3 / 120; px[i] = Math.min(255, 238 * m); px[i + 1] = 118 * m; px[i + 2] = 104 * m; } }
  a.putImageData(d, 0, 0);
  const crisp = (c, x, amount) => { const [s, q] = make(c.width, c.height); q.filter = "blur(2.2px)"; q.drawImage(c, 0, 0); const A = x.getImageData(0, 0, c.width, c.height), B = q.getImageData(0, 0, c.width, c.height).data, D = A.data; for (let i = 0; i < D.length; i++) if (i % 4 < 3) D[i] = D[i] + (D[i] - B[i]) * amount; x.putImageData(A, 0, 0); };
  const [wide, w] = make(2560, 1440); w.drawImage(art, 0, 0, art.width, art.width * 9 / 16, 0, 0, 2560, 1440); crisp(wide, w, 0.55);
  // tall: the old title goes, beard grows over it, and the title is set again below
  const [patch, q] = make(300, 360); q.translate(300, 0); q.scale(-1, 1); q.drawImage(art, 960, 690, 250, 200, 0, 0, 300, 360); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "destination-in"; const fade = q.createLinearGradient(190, 0, 300, 0); fade.addColorStop(0, "#000"); fade.addColorStop(1, "#0000"); q.fillStyle = fade; q.fillRect(0, 0, 300, 360);
  a.drawImage(patch, 660, 640, 300, 300);
  a.save(); a.filter = "blur(3px)"; a.fillStyle = "#1a0a14"; a.fillRect(690, 548, 62, 104); a.restore();
  const [tall, t] = make(1200, 1800), cw = art.height * 2 / 3; t.drawImage(art, 718, 0, cw, art.height, 0, 0, 1200, 1800); crisp(tall, t, 0.55);
  const shade = t.createLinearGradient(0, 1150, 0, 1800); shade.addColorStop(0, "#3a080000"); shade.addColorStop(1, "#3a0800b0"); t.fillStyle = shade; t.fillRect(0, 1150, 1200, 650);
  const word = (s, x, y, size, tilt, top, low, under) => {
    t.save(); t.translate(x, y); t.rotate(tilt); t.font = `${size}px "Lilita One"`; t.lineJoin = "round"; t.textBaseline = "alphabetic";
    if (under) { t.shadowColor = "#1a0408c0"; t.shadowBlur = 34; t.shadowOffsetY = 16; t.strokeStyle = "#4a0f10"; t.lineWidth = size * 0.2; t.strokeText(s, 0, size * 0.05); t.shadowColor = "transparent"; t.strokeText(s, 0, 0); t.restore(); return; }
    t.lineWidth = size * 0.035; t.strokeStyle = t.fillStyle = "#d8401c"; t.fillText(s, 0, size * 0.045); t.strokeText(s, 0, size * 0.045);
    const g = t.createLinearGradient(0, -size * 0.72, 0, 0); g.addColorStop(0, top); g.addColorStop(1, low); t.fillStyle = g; t.fillText(s, 0, 0); t.restore();
  };
  for (const under of [true, false]) { word("Don’t", 62, 1248, 255, -0.045, "#fffdf2", "#ffe9bd", under); word("Wake the", 62, 1456, 255, -0.045, "#fffdf2", "#ffe9bd", under); word("Giant", 165, 1752, 360, -0.045, "#ffe23a", "#ffb400", under); }
  return [wide, tall].map((c) => c.toDataURL("image/png").split(",")[1]);
}, "data:image/png;base64," + readFileSync("store/key-art.png", "base64"));
["cover", "cover-tall"].forEach((n, i) => writeFileSync(`store/${n}.png`, Buffer.from(out[i], "base64"))); await b.close();
