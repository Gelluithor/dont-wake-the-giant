// All sound is made on the spot with Web Audio: no files, nothing to license.
export class Sound {
  private ctx?: AudioContext;
  private out!: GainNode;
  private noiseBuf!: AudioBuffer;
  private snoreGain!: GainNode; private snoreFilter!: BiquadFilterNode; private flutter!: GainNode;
  private tensionGain!: GainNode;
  private beat = 0;
  volume = 0.7;

  start() {
    if (this.ctx) { if (this.ctx.state === "suspended") void this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext());
    const squash = c.createDynamicsCompressor();
    this.out = c.createGain(); this.out.gain.value = this.volume;
    this.out.connect(squash).connect(c.destination);
    const b = (this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate));
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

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
  setVolume(v: number) { this.volume = v; if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03); }
  mute(on: boolean) { if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : this.volume, this.ctx.currentTime, 0.05); }

  /** Every frame: the snore follows his breath, a heartbeat comes with the noise. */
  update(dt: number, phase: number, asleep: boolean, open: boolean, noise: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const inhale = phase < 0.55;
    const env = Math.sin(Math.PI * (inhale ? phase / 0.55 : (phase - 0.55) / 0.45));
    this.snoreGain.gain.setTargetAtTime(asleep ? env * (inhale ? 0.5 : 0.24) : 0, t, 0.05);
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

  step(loud: number) { this.hiss(700 + Math.random() * 300, 220, 0.07, 0.04 + loud * 0.2); }
  jump() { this.tone(260, 480, 0.12, 0.1); }
  land(k: number) { this.tone(120, 45, 0.2, 0.15 + k * 0.5, "sine"); this.hiss(500, 120, 0.15, 0.1 + k * 0.3); }
  pick(count: number) { const f = 440 * 2 ** (Math.min(12, count * 2) / 12); this.tone(f, f, 0.09, 0.18); this.tone(f * 1.5, f * 1.5, 0.16, 0.18, "triangle", 0.07); }
  pry() { this.tone(150 + Math.random() * 90, 90, 0.09, 0.14, "sawtooth"); }
  sell(count: number) {
    for (let i = 0; i < Math.min(10, count + 2); i++) {
      const f = 880 * 2 ** ([0, 4, 7, 12, 16, 19, 24, 28, 31, 36][i] / 12);
      this.tone(f, f, 0.14, 0.13, "triangle", i * 0.055);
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
  end() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.3, 0.16, "triangle", i * 0.11)); }
}
