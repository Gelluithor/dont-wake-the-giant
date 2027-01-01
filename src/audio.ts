// All sound is made on the spot with Web Audio: no files, nothing to license.
export class Sound {
  private ctx?: AudioContext;
  private out!: GainNode;
  private noiseBuf!: AudioBuffer;
  private snoreGain!: GainNode; private snoreFilter!: BiquadFilterNode; private flutter!: GainNode;
  private tensionGain!: GainNode;
  private beat = 0; private music!: GainNode; private step16 = -1; private bar = 0;
  volume = 0.7; musicOn = true;

  start() {
    if (this.ctx) { if (this.ctx.state === "suspended") void this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext());
    const squash = c.createDynamicsCompressor();
    this.out = c.createGain(); this.out.gain.value = this.volume;
    this.out.connect(squash).connect(c.destination);
    const b = (this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate));
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    this.music = c.createGain(); this.music.gain.value = 0.9; this.music.connect(this.out);

    // Snore: filtered noise chopped by a slow flutter.
    const src = c.createBufferSource(); src.buffer = b; src.loop = true;
    this.snoreFilter = c.createBiquadFilter(); this.snoreFilter.type = "bandpass"; this.snoreFilter.Q.value = 1.6;
    this.flutter = c.createGain(); this.flutter.gain.value = 0.5;
    const lfo = c.createOscillator(); lfo.type = "sawtooth"; lfo.frequency.value = 23;
    const depth = c.createGain(); depth.gain.value = 0.5;
    lfo.connect(depth).connect(this.flutter.gain); lfo.start();
    this.snoreGain = c.createGain(); this.snoreGain.gain.value = 0;
    src.connect(this.snoreFilter).connect(this.flutter).connect(this.snoreGain).connect(this.out); src.start();

    // A thin uneasy hum while the eye is open.
    this.tensionGain = c.createGain(); this.tensionGain.gain.value = 0;
    for (const f of [311, 329.6, 622]) {
      const o = c.createOscillator(); o.type = "triangle"; o.frequency.value = f; o.connect(this.tensionGain); o.start();
    }
    this.tensionGain.connect(this.out);
  }
  /** One breath is two bars of four: the snore is the metronome. Each giant has his own tune. */
  tune(phase: number, asleep: boolean, noise: number, giant: number, busy: boolean, dream = false) {
    if (!this.ctx || !this.musicOn) return;
    if (!asleep) { this.step16 = -1; return; }
    if (dream) { // twice as fast and up in the clouds
      const q = Math.floor(phase * 32); if (q === this.step16) return; this.step16 = q; const n = [72, 76, 79, 84, 79, 76, 74, 77, 81, 86, 81, 77, 76, 79, 83, 88][q % 16], h = (x: number) => 440 * 2 ** ((x - 69) / 12);
      this.pluck(h(n), 0.22, 0.1, "square"); if (q % 4 === 0) this.pluck(h(n - 36), 0.25, 0.2, "triangle"); this.tick(q % 2 ? 0.05 : 0.02); return;
    }
    const s = Math.floor(phase * 16);
    if (s === this.step16) return;
    if (s < this.step16) this.bar = (this.bar + 1) % 4;
    this.step16 = s;
    const T = TUNES[giant % TUNES.length], root = T.root + T.chords[this.bar], f = (n: number) => 440 * 2 ** ((n - 69) / 12), note = (d: number) => root + T.scale[((d % T.scale.length) + T.scale.length) % T.scale.length] + 12 * Math.floor(d / T.scale.length);
    const b = T.bass[s % 8]; if (b !== 9) this.pluck(f(note(b) - 12), 0.34, 0.15, "triangle");
    const m = T.tune[this.bar % 2][s]; if (m !== 99) this.pluck(f(note(m) + 12), 0.28, 0.06, T.wave);
    if (s % 4 === 2) this.tick(0.03); if (busy && s % 2) this.tick(0.018 + noise * 0.0003);
  }
  private pluck(f: number, len: number, vol: number, type: OscillatorType) {
    const c = this.ctx!, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter();
    l.type = "lowpass"; l.frequency.setValueAtTime(f * 6, t); l.frequency.exponentialRampToValueAtTime(f * 1.6, t + len);
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(l).connect(g).connect(this.music); o.start(t); o.stop(t + len + 0.02);
  }
  private tick(vol: number) { this.hiss(6500, 5200, 0.045, vol, 2); }
  setVolume(v: number) { this.volume = v; if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03); }
  mute(on: boolean) { if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : this.volume, this.ctx.currentTime, 0.05); }

  /** Every frame: the snore follows his breath, a heartbeat comes with the noise. */
  update(dt: number, phase: number, asleep: boolean, open: boolean, noise: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const inhale = phase < 0.55;
    const env = Math.sin(Math.PI * (inhale ? phase / 0.55 : (phase - 0.55) / 0.45));
    this.snoreGain.gain.setTargetAtTime(asleep ? env * (inhale ? 1.9 : 0.85) : 0, t, 0.05);
    this.snoreFilter.frequency.setTargetAtTime(inhale ? 130 + env * 130 : 420 - env * 160, t, 0.05);
    this.tensionGain.gain.setTargetAtTime(open ? 0.05 : 0, t, open ? 0.05 : 0.15);
    if (noise > 60 && asleep) {
      this.beat -= dt;
      if (this.beat <= 0) {
        const k = (noise - 60) / 40;
        this.beat = 0.85 - k * 0.45;
        this.tone(62, 40, 0.13, 0.3 + k * 0.4, "sine");
        this.tone(55, 36, 0.12, 0.2 + k * 0.3, "sine", 0.14);
      }
    } else this.beat = 0;
  }

  private tone(f0: number, f1: number, len: number, vol: number, type: OscillatorType = "triangle", delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.02);
  }
  private hiss(f0: number, f1: number, len: number, vol: number, q = 1, attack = 0.01, type: BiquadFilterType = "bandpass") {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + len + 0.02);
  }

  step(loud: number) { this.hiss(700 + Math.random() * 300, 220, 0.08, 0.12 + loud * 0.45); }
  jump() { this.tone(260, 480, 0.12, 0.2); }
  land(k: number) { this.tone(120, 45, 0.2, 0.15 + k * 0.5, "sine"); this.hiss(500, 120, 0.15, 0.1 + k * 0.3); }
  pick(count: number) { const f = 440 * 2 ** (Math.min(12, count * 2) / 12); this.tone(f, f, 0.09, 0.26); this.tone(f * 1.5, f * 1.5, 0.16, 0.24, "triangle", 0.07); }
  pry() { this.tone(150 + Math.random() * 90, 90, 0.09, 0.24, "sawtooth"); }
  sell(count: number) {
    for (let i = 0; i < Math.min(10, count + 2); i++) {
      const f = 880 * 2 ** ([0, 4, 7, 12, 16, 19, 24, 28, 31, 36][i] / 12);
      this.tone(f, f, 0.16, 0.22, "triangle", i * 0.055);
    }
  }
  /** The grunt: a rising growl that lasts as long as the warning. */
  warn(len: number) {
    this.tone(48, 105, len + 0.1, 0.55, "sawtooth"); this.tone(72, 158, len + 0.1, 0.3, "square");
    this.hiss(120, 420, len + 0.1, 0.4, 0.8, len * 0.7);
  }
  open() { this.tone(1320, 1240, 0.5, 0.18, "square"); this.tone(1400, 1310, 0.5, 0.18, "square"); this.tone(80, 40, 0.5, 0.6, "sine"); }
  close() { this.tone(300, 120, 0.5, 0.18, "sine"); }
  blow() { this.hiss(260, 1300, 1.3, 0.9, 0.7, 0.16); this.hiss(90, 300, 1.1, 0.6, 0.7, 0.1, "lowpass"); this.tone(900, 180, 1.4, 0.12, "sine", 0.15); }
  gold() { [1319, 1568, 1976, 2637, 3136].forEach((f, i) => this.tone(f, f, 0.35, 0.1, "sine", i * 0.06)); }
  curio() { [523, 659, 784, 988, 1175].forEach((f, i) => this.tone(f, f, 0.5, 0.1, "triangle", i * 0.09)); }
  buy(n: number) { const f = 392 * 2 ** (Math.min(20, n) / 24); this.tone(f, f, 0.1, 0.24, "square"); this.tone(f * 1.5, f * 1.5, 0.18, 0.14, "triangle", 0.06); this.hiss(3000, 5000, 0.1, 0.06); }
  milestone() { [392, 523, 659, 784, 1047].forEach((f, i) => { this.tone(f, f, 0.4, 0.15, "triangle", i * 0.08); this.tone(f * 2, f * 2, 0.3, 0.05, "sine", i * 0.08 + 0.03); }); }
  no() { this.tone(170, 120, 0.16, 0.16, "square"); }
  click() { this.tone(520, 430, 0.05, 0.09); }
  sneezeIn(len: number) { this.hiss(500, 1800, len, 0.35, 1.4, len * 0.9); this.tone(190, 420, len, 0.16, "sawtooth"); }
  sneeze() { this.hiss(2600, 300, 0.7, 1, 0.5, 0.01); this.tone(360, 70, 0.4, 0.5, "sawtooth"); }
  rumble(len = 1.6, vol = 0.5) { this.hiss(70, 110, len, vol, 0.6, len * 0.4, "lowpass"); this.tone(44, 34, len, vol * 0.7, "sine"); }
  stomp() { this.tone(95, 32, 0.28, 0.7, "sine"); this.hiss(300, 80, 0.2, 0.35, 0.8); }
  bark(near: number) { for (const d of [0, 0.15]) { this.tone(420, 190, 0.11, 0.3 * near, "sawtooth", d); this.tone(640, 260, 0.08, 0.16 * near, "square", d); } }
  baa() { for (let i = 0; i < 6; i++) this.tone(430 + (i % 2) * 45, 400 + (i % 2) * 40, 0.09, 0.15, "sawtooth", i * 0.075); }
  hook(quiet: boolean) { this.tone(700, 1500, 0.16, quiet ? 0.05 : 0.14, "square"); this.hiss(1500, 4000, 0.2, 0.1); }
  puff() { this.hiss(900, 300, 0.3, 0.3, 0.7, 0.03); }
  powder() { [1568, 1319, 1047, 784, 659].forEach((f, i) => this.tone(f, f * 0.98, 0.5, 0.08, "sine", i * 0.1)); this.puff(); }
  dodge() { this.tone(300, 1200, 0.18, 0.2, "sine"); this.tone(1200, 1200, 0.3, 0.1, "triangle", 0.14); }
  emote(n: number) { const f = [660, 440, 880, 520, 760, 350][n] ?? 600; this.tone(f, f * 1.3, 0.1, 0.24, "triangle"); this.tone(f * 1.3, f * 1.1, 0.12, 0.2, "triangle", 0.09); }
  /** Something far bigger than him breathes out, beyond the hills. */
  omen() { this.hiss(60, 95, 3.4, 0.75, 1, 1.5, "lowpass"); this.tone(38, 27, 3.2, 0.5, "sawtooth"); this.tone(57, 41, 3, 0.25, "sine", 0.1); }
  fanfare() { [[392, 0], [392, 0.16], [392, 0.32], [523, 0.48], [659, 0.8], [587, 1.0], [659, 1.2], [784, 1.45]].forEach(([f, d]) => { this.tone(f, f, 0.45, 0.16, "sawtooth", d); this.tone(f / 2, f / 2, 0.5, 0.14, "triangle", d); }); }
  perfect(n: number) { const k = 2 ** ((n - 1) / 6); [1047, 1568, 2093].forEach((f, i) => this.tone(f * k, f * k, 0.4, 0.16, "triangle", i * 0.05)); this.hiss(5000, 9000, 0.3, 0.1); }
  dawn() { [392, 494, 587, 784, 988].forEach((f, i) => this.tone(f, f, 0.7, 0.12, "triangle", i * 0.11)); this.tone(1976, 2637, 0.12, 0.07, "sine", 0.7); this.tone(2349, 1976, 0.14, 0.07, "sine", 0.86); }
  spring() { this.tone(180, 720, 0.28, 0.22, "triangle"); this.tone(240, 960, 0.24, 0.1, "square", 0.03); }
  countdown(s: number) { this.tone(s === 1 ? 880 : 660, s === 1 ? 880 : 660, 0.14, 0.2, "square"); }
  hicSoon() { this.tone(150, 230, 0.7, 0.16, "sawtooth"); }
  hic() { this.tone(210, 620, 0.13, 0.4, "square"); this.tone(90, 40, 0.2, 0.5, "sine"); }
  whoosh() { this.hiss(200, 2400, 1.6, 0.35, 0.8, 1); }
  end() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.3, 0.16, "triangle", i * 0.11)); }
}

/** Scale degrees; 9 in the bass and 99 in the tune are rests. */
const TUNES: { root: number; scale: number[]; chords: number[]; bass: number[]; tune: number[][]; wave: OscillatorType }[] = [
  { root: 50, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 0, 5, -2], bass: [0, 9, 9, 4, 0, 9, 4, 9], tune: [[0, 99, 2, 99, 4, 99, 99, 2, 99, 99, 1, 99, 0, 99, 99, 99], [4, 99, 99, 5, 99, 4, 2, 99, 1, 99, 2, 99, 99, 99, 99, 99]], wave: "triangle" },
  { root: 53, scale: [0, 2, 4, 7, 9], chords: [0, -3, 5, 7], bass: [0, 9, 3, 9, 0, 9, 3, 3], tune: [[2, 99, 2, 3, 99, 2, 99, 1, 0, 99, 99, 99, 1, 99, 99, 99], [3, 99, 3, 4, 99, 3, 99, 2, 1, 99, 2, 99, 99, 99, 99, 99]], wave: "square" },
  { root: 48, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, 9, 5, 7], bass: [0, 9, 4, 9, 2, 9, 4, 9], tune: [[4, 4, 99, 5, 99, 4, 99, 2, 99, 2, 3, 99, 4, 99, 99, 99], [6, 99, 5, 99, 4, 99, 3, 99, 2, 99, 1, 99, 0, 99, 99, 99]], wave: "square" },
  { root: 52, scale: [0, 2, 3, 7, 8], chords: [0, 0, -4, -2], bass: [0, 9, 9, 9, 3, 9, 9, 9], tune: [[4, 99, 99, 99, 3, 99, 99, 99, 2, 99, 99, 1, 99, 99, 99, 99], [5, 99, 99, 4, 99, 99, 3, 99, 99, 99, 2, 99, 99, 99, 99, 99]], wave: "sine" },
  { root: 50, scale: [0, 2, 4, 5, 7, 9, 10], chords: [0, 5, 0, 7], bass: [0, 9, 4, 4, 0, 9, 4, 9], tune: [[0, 2, 4, 99, 4, 99, 2, 99, 5, 99, 4, 99, 99, 99, 99, 99], [4, 5, 6, 99, 4, 99, 2, 99, 1, 99, 0, 99, 99, 99, 99, 99]], wave: "triangle" },
  { root: 47, scale: [0, 1, 4, 5, 7, 8, 11], chords: [0, 0, 1, -2], bass: [0, 9, 0, 4, 9, 4, 0, 9], tune: [[0, 99, 1, 99, 2, 99, 1, 99, 0, 99, 99, 99, 4, 99, 99, 99], [5, 99, 4, 99, 2, 99, 1, 99, 2, 99, 99, 99, 0, 99, 99, 99]], wave: "sawtooth" },
];
