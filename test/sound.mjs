// Loudness of every sound, measured at the speakers' end: node test/sound.mjs
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio", "--autoplay-policy=no-user-gesture-required"] }), p = await b.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message));
await p.route("**/blank.html", (r) => r.fulfill({ contentType: "text/html", body: "<p>" })); await p.goto("http://localhost:5180/blank.html");
const rows = await p.evaluate(async () => {
  const { Sound } = await import("/src/audio.ts"); const calls = { step: [0.5], jump: [], land: [0.5], pick: [2], pry: [], sell: [4], warn: [1], open: [], close: [], blow: [], gold: [], curio: [], buy: [5], milestone: [], sneeze: [], rumble: [], stomp: [], bark: [1], baa: [], hook: [false], powder: [], dodge: [], emote: [0], omen: [], fanfare: [], perfect: [1], dawn: [], spring: [], countdown: [1], hic: [], hicSoon: [], whoosh: [], end: [] };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const one = async (name, go, ms = 1300, each) => {
    const s = new Sound(); const real = AudioNode.prototype.connect; let tap; AudioNode.prototype.connect = function (to, ...a) { if (to === this.context.destination) { tap = this.context.createAnalyser(); tap.fftSize = 2048; real.call(this, tap); } return real.call(this, to, ...a); }; s.start(); AudioNode.prototype.connect = real; await s.ctx.resume(); for (let i = 0; i < 60 && !s.sheet; i++) await wait(25); if (!s.sheet) throw new Error("no recordings"); s.nature.gain.value = 0;
    const buf = new Float32Array(2048); let peak = 0, loud = 0; go(s); const t0 = performance.now(); let last = t0; while (performance.now() - t0 < ms) { const n = performance.now(); each?.(s, (n - last) / 1000, (n - t0) / 1000); last = n; if (!each) s.nature.gain.value = 0; tap.getFloatTimeDomainData(buf); let e = 0; for (const v of buf) { peak = Math.max(peak, Math.abs(v)); e += v * v; } loud = Math.max(loud, Math.sqrt(e / buf.length)); await wait(15); } await s.ctx.close();
    return [name, +peak.toFixed(2), +(20 * Math.log10(loud + 1e-6)).toFixed(1)];
  };
  const jobs = Object.entries(calls).map(([k, a]) => () => one(k, (s) => s[k](...a)));
  jobs.push(() => one("NIGHT", (s) => { s.nature.gain.value = 1; }, 1500, (s) => { s.nature.gain.value = 1; }), () => one("SNORE", () => {}, 4200, (s, dt, t) => s.update(dt, (t / 4) % 1, true, false, 0)), () => one("HEARTBEAT 95", () => {}, 2500, (s, dt) => s.update(dt, 0.99, true, false, 95)));
  for (let g = 0; g < 6; g++) jobs.push(() => one(`MUSIC ${g + 1}`, () => {}, 4200, (s, dt, t) => s.tune((t / 4) % 1, true, 0, g, true)));
  jobs.push(() => one("DREAM", () => {}, 3000, (s, dt, t) => s.tune((t / 4) % 1, true, 0, 0, true, true)));
  const out = []; for (let i = 0; i < jobs.length; i += 4) out.push(...await Promise.all(jobs.slice(i, i + 4).map((j) => j()))); return out;
});
rows.sort((a, b) => b[2] - a[2]).forEach((r) => console.log(r[0].padEnd(14), "peak", r[1], " loudest", r[2], "dB", r[1] > 1 ? "CLIPS" : "")); await b.close();
