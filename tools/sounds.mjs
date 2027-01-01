// Cuts the recordings into one sheet of short, clean, equally loud pieces: node tools/sounds.mjs
// Sources: bigsoundbank.com by Joseph Sardin, all CC0. The numbers are the numbers of the sounds there. See CREDITS.md.
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const RATE = 32000;
// name: [recording, highpass, lowpass, [from, to] ...] in seconds
const CUT = {
  snore: ["0170", 60, 9000, [0.44, 1.72], [8.62, 10.05], [12.68, 14.02], [24.9, 26.14]], out: ["2195", 90, 9000, [1.4, 2.5], [5.22, 6.3], [12.74, 13.95]], in: ["2195", 90, 9000, [0.28, 1.1], [4.02, 4.88], [7.8, 8.6]],
  sneeze: ["0609", 80, 12000, [1.93, 2.5], [3.36, 3.9], [6.2, 6.75]], bark: ["0916", 120, 10000, [3.84, 4.1], [6.78, 7.05], [12.88, 13.15], [16.1, 16.35]], baaA: ["2343", 120, 11000, [0.12, 0.84]], baaB: ["2345", 120, 11000, [0.06, 0.88]],
  coins: ["0193", 700, 15500, [0.24, 0.9], [1.96, 2.84], [3.92, 4.56], [5.7, 6.4], [14.76, 15.4]], coin: ["0194", 700, 15500, [3.38, 3.62], [5.33, 5.62], [7.71, 7.97], [14.39, 14.67], [17, 17.21], [22.57, 22.83]], cup: ["0339", 300, 15500, [0.05, 0.85]],
  grass: ["1253", 160, 10000, [0.1, 0.52], [1.22, 1.52], [2.05, 2.47], [2.96, 3.46], [4.9, 5.32], [7, 7.28]], cloth: ["1104", 160, 9000, [0.34, 0.8], [1.37, 1.8], [3.5, 3.74], [4.53, 4.8], [5.05, 5.4], [6.37, 6.72]],
  whoosh: ["0572", 60, 12000, [0, 0.42], [2.24, 2.66], [4.56, 4.98]], pop: ["0211", 120, 9000, [0, 0.16], [1.41, 1.57]], yawn: ["1406", 80, 9000, [0.3, 1.5]], crickets: ["1020", 900, 12000, [0.56, 7.1]], owl: ["1763", 200, 6000, [0.16, 0.95], [5.2, 6.45]],
};
mkdirSync("recordings", { recursive: true });
for (const n of new Set(Object.values(CUT).map((c) => c[0]))) if (!existsSync(`recordings/${n}.mp3`)) writeFileSync(`recordings/${n}.mp3`, Buffer.from(await (await fetch(`https://bigsoundbank.com/UPLOAD/mp3/${n}.mp3`)).arrayBuffer()));
const b = await chromium.launch(), p = await b.newPage(); await p.setContent("<p>");
const files = Object.fromEntries([...new Set(Object.values(CUT).map((c) => c[0]))].map((n) => [n, readFileSync(`recordings/${n}.mp3`).toString("base64")]));
const { index, data } = await p.evaluate(async ({ CUT, files, RATE }) => {
  const src = {}; for (const [n, x] of Object.entries(files)) src[n] = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(Uint8Array.from(atob(x), (c) => c.charCodeAt(0)).buffer);
  const index = {}, parts = []; let at = 0;
  for (const [name, [n, hp, lp, ...spans]] of Object.entries(CUT)) for (const [from, to] of spans) {
    const len = to - from, o = new OfflineAudioContext(1, Math.ceil(len * RATE), RATE), s = o.createBufferSource(); s.buffer = src[n];
    const h = o.createBiquadFilter(), l = o.createBiquadFilter(), g = o.createGain(); h.type = "highpass"; h.frequency.value = hp; l.type = "lowpass"; l.frequency.value = lp;
    const fade = name === "crickets" ? 0.012 : Math.min(0.06, len * 0.2); g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(1, 0.006); g.gain.setValueAtTime(1, len - fade); g.gain.linearRampToValueAtTime(0, len);
    s.connect(h).connect(l).connect(g).connect(o.destination); s.start(0, from, len); const d = (await o.startRendering()).getChannelData(0);
    // The same loudness for all: the loudest 50 ms at -14 dB, never over -0.5 dB.
    let loud = 0, peak = 0; const w = RATE / 20; for (let i = 0; i < d.length; i += w / 2) { let e = 0, c = 0; for (let j = i; j < Math.min(d.length, i + w); j++) { e += d[j] ** 2; c++; peak = Math.max(peak, Math.abs(d[j])); } if (c > w / 3) loud = Math.max(loud, Math.sqrt(e / c)); }
    // Sharp clicks are bent over instead of keeping everything else quiet.
    const k = Math.min(0.2 / loud, 3 / peak); for (let i = 0; i < d.length; i++) { const v = d[i] * k; d[i] = Math.abs(v) < 0.6 ? v : Math.sign(v) * (0.6 + 0.34 * Math.tanh((Math.abs(v) - 0.6) / 0.34)); }
    (index[name] ??= []).push([+(at / RATE).toFixed(4), +len.toFixed(3)]); parts.push(d); at += d.length + Math.round(RATE * 0.03);
  }
  const all = new Int16Array(at); let q = 0; for (const d of parts) { for (let i = 0; i < d.length; i++) all[q + i] = Math.round(Math.max(-1, Math.min(1, d[i])) * 32767); q += d.length + Math.round(RATE * 0.03); }
  let bin = ""; const u = new Uint8Array(all.buffer); for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768)); return { index, data: btoa(bin) };
}, { CUT, files, RATE });
await b.close();
const pcm = Buffer.from(data, "base64"), head = Buffer.alloc(44); head.write("RIFF", 0); head.writeUInt32LE(36 + pcm.length, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(pcm.length, 40);
writeFileSync("public/sounds.wav", Buffer.concat([head, pcm])); writeFileSync("src/sounds.json", JSON.stringify(index) + "\n"); console.log("sounds.wav", (pcm.length / 1e6).toFixed(2), "MB,", Object.values(index).flat().length, "pieces");
