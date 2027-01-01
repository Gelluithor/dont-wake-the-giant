// Every sound of the game. Three things make them feel right:
//  - an important sound is a hit, a body and a tail, so it reads on a phone and still has weight on speakers;
//  - what repeats (steps, coins, snores) has several takes and never comes twice at the same pitch;
//  - the meadow goes silent when he opens his eye. Nothing says "freeze" like that.
// Recordings are CC0 (see CREDITS.md), the rest is made on the spot with Web Audio.
import { BREATH_SECONDS as BREATH } from "../shared/config.ts";
import SHEET from "./sounds.json";
type Take = keyof typeof SHEET;
type Voice = "marimba" | "box" | "glass" | "reed" | "pizz";
/** Partials of a struck thing: times the note, how loud, how long. */
const VOICES: Record<Voice, [number, number, number][]> = {
  marimba: [[1, 1, 1], [3.93, 0.22, 0.28], [9.2, 0.07, 0.1]], box: [[1, 0.8, 1.5], [2.01, 0.3, 0.9], [5.4, 0.16, 0.35]], glass: [[1, 0.9, 2.2], [2.76, 0.16, 1.1], [1.003, 0.4, 2]],
  reed: [[1, 0.6, 0.9], [2, 0.34, 0.7], [3, 0.3, 0.55], [5, 0.1, 0.4]], pizz: [[1, 1, 0.7], [2, 0.4, 0.3], [3, 0.16, 0.14]],
};
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12), some = (a: number, b: number) => a + Math.random() * (b - a);
interface Play { rate?: number; to?: number; vol?: number; delay?: number; bus?: AudioNode; pan?: number; low?: number; wet?: number; from?: number }

export class Sound {
  private ctx?: AudioContext;
  private out!: GainNode; private sfx!: GainNode; private giant!: GainNode; private nature!: GainNode; private music!: GainNode; private duck!: GainNode; private hall!: GainNode;
  private noiseBuf!: AudioBuffer; private sheet: AudioBuffer | null = null; private last: Partial<Record<Take, number>> = {};
  private file: Promise<ArrayBuffer | null> = fetch(`${import.meta.env.BASE_URL}sounds.wav`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  private tensionGain!: GainNode; private rumbleGain!: GainNode; private breathing: { g: GainNode; s: AudioBufferSourceNode } | null = null; private half = -1; private hoot = 9; private face = 0; private near = 1;
  private beat = 0; private step16 = -1; private bar = 0;
  volume = 0.7; musicOn = true;

  start() {
    if (this.ctx) { if (this.ctx.state === "suspended") void this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext()), gain = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const limit = c.createDynamicsCompressor(); limit.threshold.value = -7; limit.ratio.value = 14; limit.knee.value = 5; limit.attack.value = 0.002; limit.release.value = 0.16; limit.connect(c.destination);
    this.out = gain(this.volume ** 2 * 1.6, limit);
    // A wide valley: soft and dark, with one late answer from the hills.
    const n = c.sampleRate * 1.9, ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate, a = Math.exp(-t * 4.2) + (t > 0.33 + ch * 0.02 ? 0.4 * Math.exp(-(t - 0.33) * 7) : 0); y += ((Math.random() * 2 - 1) * a - y) * (0.5 - Math.min(0.36, t * 0.3)); d[i] = y; } }
    const room = c.createConvolver(); room.buffer = ir; room.connect(gain(0.8, this.out)); this.hall = gain(1, room);
    this.sfx = gain(1, this.out); this.sfx.connect(gain(0.1, this.hall)); this.giant = gain(1, this.out); this.giant.connect(gain(0.45, this.hall)); this.nature = gain(1, this.out);
    this.duck = gain(1, this.out); this.duck.connect(gain(0.3, this.hall)); this.music = gain(0.9, this.duck);
    const d = (this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)).getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // His chest under the snore, and a light wind that is always there.
    const loop = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => { const s = c.createBufferSource(), k = c.createBiquadFilter(); s.buffer = this.noiseBuf; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; s.connect(k).connect(to); s.start(); return k; };
    this.rumbleGain = gain(0, this.giant); loop("lowpass", 105, 1.2, this.rumbleGain);
    const wind = loop("bandpass", 330, 0.5, gain(0.06, this.nature)), sway = c.createOscillator(); sway.frequency.value = 0.07; sway.connect(gain(140, wind.frequency as unknown as AudioNode)); sway.start();
    // A thin uneasy chord while the eye is open.
    this.tensionGain = gain(0, this.out); const dark = c.createBiquadFilter(); dark.type = "lowpass"; dark.frequency.value = 1300; dark.connect(this.tensionGain);
    for (const f of [233, 247, 466, 494.5]) { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.connect(dark); o.start(); }
    void this.file.then((b) => b && c.decodeAudioData(b)).then((a) => {
      if (!a) return; this.sheet = a; const s = c.createBufferSource(), [at, len] = SHEET.crickets[0]; s.buffer = a; s.loop = true; s.loopStart = at; s.loopEnd = at + len; s.playbackRate.value = 0.86; const l = c.createBiquadFilter(); l.type = "lowpass"; l.frequency.value = 5200; s.connect(l).connect(gain(0.08, this.nature)); s.start(0, at);
    }).catch(() => { /* an old browser: the made sounds still play */ });
  }

  // ---------- building blocks ----------
  /** A take nobody has just heard. */
  private take(name: Take, o: Play = {}) {
    if (!this.ctx || !this.sheet) return null;
    const c = this.ctx, all = SHEET[name]; let i = Math.floor(Math.random() * all.length); if (all.length > 1 && i === this.last[name]) i = (i + 1) % all.length; this.last[name] = i;
    const [at, len] = all[i], t = c.currentTime + (o.delay ?? 0), r = o.rate ?? 1, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.sheet; s.playbackRate.setValueAtTime(r, t); if (o.to) s.playbackRate.linearRampToValueAtTime(o.to, t + len / r);
    g.gain.value = o.vol ?? 0.5; let end: AudioNode = s; if (o.low) { const l = c.createBiquadFilter(); l.type = "lowpass"; l.frequency.value = o.low; end.connect(l); end = l; } end.connect(g); let tail: AudioNode = g;
    if (o.pan) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); g.connect(p); tail = p; } tail.connect(o.bus ?? this.sfx); if (o.wet) { const w = c.createGain(); w.gain.value = o.wet; tail.connect(w).connect(this.hall); }
    const skip = (o.from ?? 0) * len; s.start(t, at + skip, len - skip); return { g, s };
  }
  /** A struck note. */
  private note(voice: Voice, n: number, vol: number, delay = 0, len = 0.5, bus: AudioNode = this.sfx) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + Math.max(0, delay), f = hz(n);
    for (const [k, v, l] of VOICES[voice]) { if (f * k > 11000) continue; const o = c.createOscillator(), g = c.createGain(), e = Math.max(0.05, len * l); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + (voice === "reed" ? 0.025 : 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + e); o.connect(g).connect(bus); o.start(t); o.stop(t + e + 0.02); }
  }
  private tone(f0: number, f1: number, len: number, vol: number, type: OscillatorType = "triangle", delay = 0, low = 0, bus: AudioNode = this.sfx, attack = 0.008) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    if (low) { const l = c.createBiquadFilter(); l.type = "lowpass"; l.frequency.value = low; o.connect(l).connect(g); } else o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + 0.02);
  }
  private hiss(f0: number, f1: number, len: number, vol: number, q = 1, attack = 0.01, type: BiquadFilterType = "bandpass", bus: AudioNode = this.sfx, delay = 0) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + len + 0.02);
  }
  /** Weight: what you feel rather than hear. */
  private thump(f: number, len: number, vol: number, delay = 0, bus: AudioNode = this.sfx) { this.tone(f * 2.2, f, len * 0.3, vol * 0.5, "sine", delay, 0, bus, 0.003); this.tone(f * 1.15, f * 0.6, len, vol, "sine", delay, 0, bus, 0.004); }
  /** A thief's small voice: a hum pushed through a mouth. */
  private squeak(f0: number, f1: number, len: number, vol: number, mouth: number, delay = 0) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(), v = c.createOscillator(), vd = c.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + len); v.frequency.value = 11; vd.gain.value = f0 * 0.02; v.connect(vd).connect(o.frequency); v.start(t); v.stop(t + len);
    for (const [k, q, a] of [[mouth, 5, 1], [mouth * 2.6, 7, 0.5]]) { const b = c.createBiquadFilter(), ga = c.createGain(); b.type = "bandpass"; b.frequency.setValueAtTime(k * 0.7, t); b.frequency.linearRampToValueAtTime(k, t + len * 0.5); b.Q.value = q; ga.gain.value = a; o.connect(b).connect(ga).connect(g); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol, t + len * 0.6); g.gain.linearRampToValueAtTime(0, t + len); g.connect(this.sfx); o.start(t); o.stop(t + len + 0.02);
  }

  // ---------- music, breath and night ----------
  /** One breath is two bars of four: the snore is the metronome. Each giant has his own tune. Notes are set one step ahead, so they land on the beat and not on a frame. */
  tune(phase: number, asleep: boolean, noise: number, giant: number, busy: boolean, dream = false) {
    if (!this.ctx || !this.musicOn) return; this.face = giant % 6;
    if (!asleep) { this.step16 = -1; return; }
    const of = dream ? 32 : 16, now = Math.floor(phase * of); if (now === this.step16) return; if (now < this.step16) this.bar = (this.bar + 1) % 4; this.step16 = now;
    const wait = ((now + 1) / of - phase) * BREATH, s = (now + 1) % of, bar = s ? this.bar : (this.bar + 1) % 4, m = this.music;
    if (dream) { const q = [72, 76, 79, 84, 79, 76, 74, 77, 81, 86, 81, 77, 76, 79, 83, 88][s % 16]; this.note("box", q, 0.13, wait, 0.4, m); if (s % 4 === 0) this.note("pizz", q - 36, 0.3, wait, 0.5, m); this.shaker(s % 2 ? 0.05 : 0.025, wait); return; }
    const T = TUNES[giant % TUNES.length], root = T.root + T.chords[bar], at = (d: number) => root + T.scale[((d % T.scale.length) + T.scale.length) % T.scale.length] + 12 * Math.floor(d / T.scale.length);
    const b = T.bass[s % 8]; if (b !== 9) this.note("pizz", at(b) - 12, s % 8 ? 0.2 : 0.27, wait, 0.62, m);
    const t = T.tune[bar % 2][s]; if (t !== 99) this.note(T.voice, at(t) + 12, (T.voice === "reed" ? 0.06 : 0.1) * some(0.85, 1.1), wait, 0.55, m);
    if (s % 8 === 4) for (const d of [0, 2, 4]) this.note("marimba", at(d), 0.035, wait + d * 0.012, 0.35, m);
    if (s % 4 === 2) this.shaker(0.03, wait); if (busy && s % 2) this.shaker(0.02 + noise * 0.0004, wait);
  }
  private shaker(vol: number, delay: number) { this.hiss(7200, 5600, 0.05, vol, 1.6, 0.012, "bandpass", this.music, delay); }
  /** The slider is squared, so it changes evenly over its whole length. */
  setVolume(v: number) { this.volume = v; if (this.ctx) this.out.gain.setTargetAtTime(v ** 2 * 1.6, this.ctx.currentTime, 0.03); }
  mute(on: boolean) { if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : this.volume ** 2 * 1.6, this.ctx.currentTime, 0.05); }

  /** Every frame. `near`: 1 at his mouth, 0 at the far end of the meadow. */
  update(dt: number, phase: number, asleep: boolean, open: boolean, noise: number, near = 0.6) {
    if (!this.ctx) return; const t = this.ctx.currentTime, inhale = phase < 0.55, k = inhale ? phase / 0.55 : (phase - 0.55) / 0.45, env = Math.sin(Math.PI * k); this.near += (near - this.near) * Math.min(1, dt * 3);
    const loud = 0.45 + this.near * 0.75;
    this.rumbleGain.gain.setTargetAtTime(asleep ? env * (inhale ? 0.42 : 0.18) * loud : 0, t, 0.05);
    this.tensionGain.gain.setTargetAtTime(open ? 0.028 : 0, t, 0.06);
    this.duck.gain.setTargetAtTime(asleep ? 1 : 0, t, asleep ? 0.3 : 0.05); this.nature.gain.setTargetAtTime(open ? 0 : asleep ? 1 : 0.35, t, open ? 0.03 : 0.5);
    // In: a deep snore. Out: a long breath with a little whistle, as in every cartoon.
    const h = asleep ? +!inhale : -1;
    if (h !== this.half) {
      this.half = h; if (this.breathing) { this.breathing.g.gain.setTargetAtTime(0, t, 0.05); this.breathing.s.stop(t + 0.4); this.breathing = null; }
      const size = [1, 1.1, 0.94, 0.9, 1.06, 0.8][this.face], left = 1 - k;
      if (h >= 0 && left > 0.3) { const secs = (inhale ? 0.55 : 0.45) * BREATH * 0.95; this.breathing = this.take(inhale ? "snore" : "out", { rate: (inhale ? 1.28 : 1.12) / secs * size * some(0.97, 1.04), vol: (inhale ? 0.6 : 0.3) * loud, bus: this.giant, low: inhale ? 2600 : 3400 }); if (!inhale) { const f = some(620, 760) * size; this.tone(f, f * 0.62, secs * 0.7, 0.032 * loud, "sine", secs * 0.12, 0, this.giant, 0.3); } }
    }
    if (asleep && (this.hoot -= dt) < 0) { this.hoot = some(17, 38); this.take("owl", { rate: some(0.9, 1.04), vol: 0.13, bus: this.nature, pan: some(-0.9, 0.9), wet: 0.16, low: 2800 }); }
    if (noise > 60) { this.beat -= dt; if (this.beat <= 0) { const k = (noise - 60) / 40; this.beat = 0.85 - k * 0.45; this.thump(46, 0.16, 0.34 + k * 0.4); this.thump(40, 0.15, 0.22 + k * 0.3, 0.15); this.tone(150, 90, 0.05, 0.05 + k * 0.08, "triangle"); } } else this.beat = 0;
  }

  // ---------- the thief ----------
  step(loud: number, cloth = false) { this.take(cloth ? "cloth" : "grass", { rate: some(1.15, 1.5), vol: 0.09 + loud * 0.46, low: 2500 + loud * 6000, pan: some(-0.12, 0.12) }); if (loud > 0.2) this.thump(some(70, 86), 0.07, 0.05 + loud * 0.14); }
  jump() { this.take("cloth", { rate: 1.7, vol: 0.28 }); this.squeak(430, 720, 0.13, 0.3, 900); this.thump(90, 0.06, 0.12); }
  land(k: number) { this.thump(62, 0.16 + k * 0.1, 0.2 + k * 0.45); this.take("grass", { rate: some(0.8, 0.95), vol: 0.12 + k * 0.4 }); }
  /** Each further piece in the bag sounds a step higher. */
  pick(count: number) { const n = 67 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, Math.max(0, count - 1))]; this.take("pop", { rate: some(1.5, 1.7), vol: 0.3 }); this.note("marimba", n, 0.3, 0, 0.3); this.note("marimba", n + 7, 0.26, 0.075, 0.45); this.take("coin", { rate: some(1, 1.2), vol: 0.14, delay: 0.04 }); }
  pry() { this.take("cloth", { rate: some(0.55, 0.75), vol: 0.6, low: 2600 }); this.tone(some(150, 190), some(95, 120), 0.07, 0.26, "triangle"); }
  sell(count: number) {
    const n = Math.min(10, count + 1); this.thump(72, 0.16, 0.34); this.take("coins", { rate: some(0.95, 1.05), vol: 0.34 });
    for (let i = 0; i < n; i++) { this.note("marimba", 72 + [0, 4, 7, 12, 16, 19, 24, 28, 31, 36][i], 0.2, i * 0.062, 0.4); if (i % 2) this.take("coin", { rate: 1 + i * 0.05, vol: 0.17, delay: i * 0.062, pan: some(-0.4, 0.4) }); }
    if (count > 2) this.take("cup", { rate: 1.1, vol: 0.24, delay: n * 0.062 }); this.note("box", 72 + [0, 4, 7, 12, 16, 19, 24, 28, 31, 36][n - 1], 0.12, n * 0.062, 0.8);
  }
  no() { this.note("pizz", 47, 0.3, 0, 0.16); this.note("pizz", 44, 0.3, 0.1, 0.2); }
  click() { this.take("pop", { rate: 2.1, vol: 0.12 }); this.note("marimba", 79, 0.07, 0, 0.1); }
  dodge() { this.take("whoosh", { rate: 1.3, vol: 0.35 }); this.squeak(700, 420, 0.24, 0.3, 1100, 0.06); this.note("box", 84, 0.12, 0.16, 0.5); }
  hook(quiet: boolean) { this.take("whoosh", { rate: 1.9, vol: quiet ? 0.1 : 0.34 }); this.tone(620, 1350, 0.16, quiet ? 0.02 : 0.06, "triangle"); this.note("marimba", 60, quiet ? 0.08 : 0.2, 0.15, 0.12); }
  emote(n: number) { const [a, b, m] = [[500, 660, 800], [420, 330, 500], [760, 980, 1000], [390, 560, 650], [640, 480, 900], [330, 250, 450]][n] ?? [500, 600, 800]; this.squeak(a, a * 1.06, 0.12, 0.45, m); this.squeak(b * 0.96, b, 0.17, 0.45, m * 1.15, 0.15); }

  // ---------- him ----------
  /** He chokes on his snore, and something big turns towards you for as long as the warning lasts. */
  warn(len: number) {
    this.take("snore", { rate: 0.95, to: 1.35, vol: 0.85, bus: this.giant, from: 0.45 }); this.thump(52, 0.3, 0.5, 0, this.giant);
    this.tone(55, 112, len + 0.08, 0.5, "sawtooth", 0.02, 420, this.giant, len * 0.8); this.tone(164, 330, len + 0.08, 0.1, "sawtooth", 0.02, 1500, this.giant, len * 0.85); this.tone(174, 349, len + 0.08, 0.1, "sawtooth", 0.02, 1500, this.giant, len * 0.85);
    for (let i = 0, t = 0; t < len; i++) { this.thump(58, 0.08, 0.1 + 0.25 * (t / len), t, this.giant); t += 0.14 - 0.07 * (t / len); }
  }
  /** One hard stab, then silence. */
  open() { this.thump(44, 0.7, 0.85, 0, this.giant); for (const n of [46, 52, 58, 59, 65]) this.tone(hz(n), hz(n) * 0.985, 0.55, 0.11, "sawtooth", 0, 2200, this.giant, 0.006); this.hiss(3800, 900, 0.16, 0.2, 0.7); this.note("glass", 94, 0.1, 0, 0.5); }
  close() { this.take("out", { rate: 0.62, vol: 0.55, bus: this.giant, low: 2400 }); this.note("marimba", 67, 0.12, 0.12, 0.5); this.note("marimba", 60, 0.12, 0.3, 0.7); }
  blow() { this.take("whoosh", { rate: 0.34, vol: 1, bus: this.giant }); this.take("out", { rate: 0.8, vol: 0.9, bus: this.giant }); this.hiss(240, 1100, 1.2, 0.55, 0.7, 0.14, "bandpass", this.giant); this.thump(50, 0.4, 0.5, 0, this.giant); this.squeak(980, 260, 1.1, 0.17, 1100, 0.12); }
  sneezeIn(len: number) { for (let i = 0; i < 3; i++) this.take("in", { rate: 0.72 + i * 0.17, vol: 0.4 + i * 0.2, bus: this.giant, delay: (len / 3) * i }); this.tone(190, 460, len, 0.07, "triangle", 0, 0, this.giant, len * 0.9); }
  sneeze() { this.take("sneeze", { rate: 0.58, vol: 1.1, bus: this.giant, wet: 0.4 }); this.take("whoosh", { rate: 0.5, vol: 0.7, bus: this.giant, delay: 0.05 }); this.thump(48, 0.45, 0.7, 0.02, this.giant); this.hiss(2600, 400, 0.6, 0.3, 0.5, 0.01, "bandpass", this.giant); }
  rumble(len = 1.6, vol = 0.5) { this.hiss(80, 120, len, vol * 1.3, 0.6, len * 0.4, "lowpass", this.giant); this.tone(46, 36, len, vol * 0.6, "sine", 0, 0, this.giant, len * 0.3); this.take("cloth", { rate: 0.35, vol: vol * 0.5, bus: this.giant, low: 1400 }); this.take("yawn", { rate: 0.55, vol: vol * 0.7, bus: this.giant, low: 1800 }); }
  stomp() { this.thump(42, 0.34, 0.85, 0, this.giant); this.take("grass", { rate: 0.5, vol: 0.4, bus: this.giant }); }
  hicSoon() { this.take("in", { rate: 1, vol: 0.5, bus: this.giant }); this.tone(150, 240, 0.7, 0.06, "triangle", 0, 0, this.giant, 0.5); }
  hic() { this.tone(200, 640, 0.11, 0.28, "sawtooth", 0, 1800, this.giant, 0.004); this.take("pop", { rate: 0.6, vol: 0.6, bus: this.giant }); this.thump(50, 0.25, 0.6, 0, this.giant); }
  /** Something far bigger than him breathes out, beyond the hills. */
  omen() { this.take("yawn", { rate: 0.27, vol: 0.5, bus: this.giant, low: 600, wet: 0.9 }); this.hiss(60, 95, 3.4, 0.6, 1, 1.5, "lowpass", this.giant); this.tone(39, 28, 3.2, 0.34, "sawtooth", 0, 220, this.giant, 1); this.tone(58, 41, 3, 0.26, "sine", 0.1, 0, this.giant, 1); }

  // ---------- animals and things ----------
  bark(near: number) { this.take("bark", { rate: some(0.8, 0.9), vol: 0.5 * near, wet: 0.2 }); this.take("bark", { rate: some(0.84, 0.94), vol: 0.45 * near, delay: some(0.24, 0.3), wet: 0.2 }); }
  baa() { this.take(Math.random() < 0.5 ? "baaA" : "baaB", { rate: some(1.05, 1.2), vol: 0.45 }); }
  puff() { this.take("whoosh", { rate: 0.9, vol: 0.28, low: 1800 }); this.hiss(900, 300, 0.3, 0.16, 0.7, 0.03); }
  powder() { [88, 84, 81, 76, 72].forEach((n, i) => this.note("glass", n, 0.07, i * 0.1, 0.5)); this.puff(); }
  spring() { this.take("pop", { rate: 0.8, vol: 0.4 }); this.tone(170, 680, 0.3, 0.16, "triangle"); for (let i = 0; i < 4; i++) this.tone(420 + (i % 2) * 130, 480 + (i % 2) * 130, 0.06, 0.07 / (i + 1), "triangle", 0.26 + i * 0.06); }
  whoosh() { this.take("whoosh", { rate: 0.45, vol: 0.5 }); this.hiss(220, 2000, 1.5, 0.2, 0.8, 0.9); }
  countdown(s: number) { this.note("marimba", s === 1 ? 84 : 77, 0.3, 0, 0.25); }

  // ---------- good news ----------
  gold() { [88, 91, 95, 100, 103].forEach((n, i) => this.note("box", n, 0.17, i * 0.055, 0.7)); this.take("coin", { rate: 1.3, vol: 0.18, delay: 0.1 }); this.hiss(6000, 9500, 0.5, 0.05, 1, 0.2); }
  curio() { [72, 76, 79, 83, 86].forEach((n, i) => this.note("glass", n, 0.13, i * 0.1, 0.7)); }
  buy(n: number) { const k = 67 + Math.min(20, n) / 2; this.take("coin", { rate: 1.05, vol: 0.26 }); this.take("pop", { rate: 1.1 + n * 0.015, vol: 0.28 }); this.note("marimba", k, 0.28, 0.02, 0.3); this.note("marimba", k + 7, 0.24, 0.085, 0.45); }
  milestone() { this.thump(65, 0.2, 0.3); [67, 72, 76, 79, 84].forEach((n, i) => { this.note("marimba", n, 0.2, i * 0.075, 0.5); this.note("box", n + 12, 0.07, i * 0.075 + 0.02, 0.8); }); }
  perfect(n: number) { this.take("whoosh", { rate: 1.5, vol: 0.2 }); [84, 91, 96].forEach((k, i) => this.note("glass", k + (n - 1) * 2, 0.15, i * 0.05, 0.6)); this.note("marimba", 60 + (n - 1) * 2, 0.25, 0, 0.4); this.hiss(6000, 9500, 0.3, 0.06); }
  dawn() { [67, 71, 74, 79, 83].forEach((n, i) => this.note("box", n, 0.13, i * 0.1, 1)); for (const d of [0.62, 0.74, 0.95]) this.tone(2300 + d * 500, 3100, 0.07, 0.04, "sine", d); }
  fanfare() { this.thump(58, 0.3, 0.5); ([[67, 0], [67, 0.15], [67, 0.3], [72, 0.45], [76, 0.75], [74, 0.95], [76, 1.15], [79, 1.4]] as const).forEach(([n, d]) => { const l = d === 1.4 ? 1.1 : 0.4; for (const [k, v] of [[0, 0.1], [-5, 0.05], [-12, 0.08]]) this.tone(hz(n + k), hz(n + k), l, v, "sawtooth", d, 1900, this.sfx, 0.02); this.note("marimba", n + 12, 0.12, d, 0.5); }); this.take("coins", { vol: 0.25, delay: 1.4 }); }
  end() { [72, 76, 79, 84].forEach((n, i) => { this.note("marimba", n, 0.2, i * 0.11, 0.6); this.note("pizz", n - 24, 0.16, i * 0.11, 0.4); }); }
}


/** Scale degrees; 9 in the bass and 99 in the tune are rests. */
const TUNES: { root: number; scale: number[]; chords: number[]; bass: number[]; tune: number[][]; voice: Voice }[] = [
  { root: 50, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 0, 5, -2], bass: [0, 9, 9, 4, 0, 9, 4, 9], tune: [[0, 99, 2, 99, 4, 99, 99, 2, 99, 99, 1, 99, 0, 99, 99, 99], [4, 99, 99, 5, 99, 4, 2, 99, 1, 99, 2, 99, 99, 99, 99, 99]], voice: "marimba" },
  { root: 53, scale: [0, 2, 4, 7, 9], chords: [0, -3, 5, 7], bass: [0, 9, 3, 9, 0, 9, 3, 3], tune: [[2, 99, 2, 3, 99, 2, 99, 1, 0, 99, 99, 99, 1, 99, 99, 99], [3, 99, 3, 4, 99, 3, 99, 2, 1, 99, 2, 99, 99, 99, 99, 99]], voice: "box" },
  { root: 48, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, 9, 5, 7], bass: [0, 9, 4, 9, 2, 9, 4, 9], tune: [[4, 4, 99, 5, 99, 4, 99, 2, 99, 2, 3, 99, 4, 99, 99, 99], [6, 99, 5, 99, 4, 99, 3, 99, 2, 99, 1, 99, 0, 99, 99, 99]], voice: "marimba" },
  { root: 52, scale: [0, 2, 3, 7, 8], chords: [0, 0, -4, -2], bass: [0, 9, 9, 9, 3, 9, 9, 9], tune: [[4, 99, 99, 99, 3, 99, 99, 99, 2, 99, 99, 1, 99, 99, 99, 99], [5, 99, 99, 4, 99, 99, 3, 99, 99, 99, 2, 99, 99, 99, 99, 99]], voice: "glass" },
  { root: 50, scale: [0, 2, 4, 5, 7, 9, 10], chords: [0, 5, 0, 7], bass: [0, 9, 4, 4, 0, 9, 4, 9], tune: [[0, 2, 4, 99, 4, 99, 2, 99, 5, 99, 4, 99, 99, 99, 99, 99], [4, 5, 6, 99, 4, 99, 2, 99, 1, 99, 0, 99, 99, 99, 99, 99]], voice: "marimba" },
  { root: 47, scale: [0, 1, 4, 5, 7, 8, 11], chords: [0, 0, 1, -2], bass: [0, 9, 0, 4, 9, 4, 0, 9], tune: [[0, 99, 1, 99, 2, 99, 1, 99, 0, 99, 99, 99, 4, 99, 99, 99], [5, 99, 4, 99, 2, 99, 1, 99, 2, 99, 99, 99, 0, 99, 99, 99]], voice: "reed" },
];
