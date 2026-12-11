/**
 * DUSTFALL — procedural audio engine.
 * Every sound is synthesized at runtime (zero asset downloads) so the whole
 * game ships as a single self-contained file.
 */

type WeaponSfx = "rifle" | "smg" | "shotgun" | "rail";

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private padGain: GainNode | null = null;
  private padNodes: AudioNode[] = [];
  private heartTimer = 0;
  muted = false;
  private lastShot = 0;
  private lastEnemy = 0;

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const AC: typeof AudioContext =
      (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    this.master.connect(comp).connect(this.ctx.destination);

    // pre-baked noise buffer
    const len = Math.floor(this.ctx.sampleRate * 1.2);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx)
      this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.05);
  }

  private get t() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  private env(
    node: AudioNode,
    attack: number,
    decay: number,
    peak = 1,
    delay = 0,
  ): GainNode | null {
    if (!this.ctx || !this.master) return null;
    const g = this.ctx.createGain();
    const t0 = this.t + delay;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
    node.connect(g);
    g.connect(this.master);
    return g;
  }

  private noiseSrc(playbackRate = 1) {
    if (!this.ctx) return null;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.playbackRate.value = playbackRate;
    return s;
  }

  private tone(
    freq: number,
    type: OscillatorType,
    attack: number,
    decay: number,
    peak: number,
    freqEnd?: number,
    delay = 0,
  ) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    o.type = type;
    const t0 = this.t + delay;
    o.frequency.setValueAtTime(freq, t0);
    if (freqEnd)
      o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + attack + decay);
    this.env(o, attack, decay, peak, delay);
    o.start(t0);
    o.stop(t0 + attack + decay + 0.05);
  }

  /* ------------------------------ SFX ------------------------------ */

  shot(kind: WeaponSfx) {
    if (!this.ctx || this.muted) return;
    const now = this.t;
    if (now - this.lastShot < 0.02) return;
    this.lastShot = now;

    const cfg = {
      rifle: { rate: 1.5, bp: 1500, q: 0.7, dec: 0.16, peak: 0.5, thump: 130 },
      smg: { rate: 1.9, bp: 2400, q: 0.9, dec: 0.09, peak: 0.34, thump: 165 },
      shotgun: { rate: 0.7, bp: 700, q: 0.5, dec: 0.34, peak: 0.62, thump: 85 },
      rail: { rate: 1.1, bp: 3200, q: 3.5, dec: 0.4, peak: 0.42, thump: 210 },
    }[kind];

    const n = this.noiseSrc(cfg.rate);
    if (!n) return;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = cfg.bp;
    bp.Q.value = cfg.q;
    n.connect(bp);
    this.env(bp, 0.002, cfg.dec, cfg.peak);
    n.start();
    n.stop(this.t + cfg.dec + 0.08);

    this.tone(cfg.thump, "sine", 0.004, cfg.dec * 1.4, cfg.peak * 0.55, cfg.thump * 0.4);
    if (kind === "rail") {
      this.tone(180, "sawtooth", 0.02, 0.3, 0.16, 2400);
    }
  }

  enemyShot() {
    if (!this.ctx || this.muted) return;
    const now = this.t;
    if (now - this.lastEnemy < 0.05) return;
    this.lastEnemy = now;
    const n = this.noiseSrc(1.2);
    if (!n) return;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 900;
    bp.Q.value = 0.8;
    n.connect(bp);
    this.env(bp, 0.003, 0.12, 0.16);
    n.start();
    n.stop(this.t + 0.2);
  }

  hit() {
    this.tone(1250, "square", 0.002, 0.05, 0.16, 700);
  }

  hurt() {
    this.tone(190, "sawtooth", 0.004, 0.18, 0.22, 90);
    const n = this.noiseSrc(0.6);
    if (n && this.ctx) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 500;
      n.connect(lp);
      this.env(lp, 0.004, 0.22, 0.28);
      n.start();
      n.stop(this.t + 0.3);
    }
  }

  kill() {
    this.tone(660, "triangle", 0.005, 0.12, 0.2);
    this.tone(990, "triangle", 0.005, 0.22, 0.2, 1180, 0.07);
    this.tone(1320, "sine", 0.005, 0.3, 0.12, 1600, 0.14);
  }

  explosion() {
    if (!this.ctx || this.muted) return;
    const n = this.noiseSrc(0.45);
    if (!n) return;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2400, this.t);
    lp.frequency.exponentialRampToValueAtTime(120, this.t + 0.7);
    n.connect(lp);
    this.env(lp, 0.01, 0.75, 0.8);
    n.start();
    n.stop(this.t + 0.9);
    this.tone(70, "sine", 0.01, 0.6, 0.6, 32);
  }

  pickup() {
    this.tone(520, "triangle", 0.004, 0.1, 0.16);
    this.tone(780, "triangle", 0.004, 0.14, 0.14, 900, 0.06);
    this.tone(1040, "sine", 0.004, 0.2, 0.1, 1200, 0.12);
  }

  dash() {
    if (!this.ctx || this.muted) return;
    const n = this.noiseSrc(1.6);
    if (!n) return;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(400, this.t);
    bp.frequency.exponentialRampToValueAtTime(3000, this.t + 0.22);
    bp.Q.value = 1.2;
    n.connect(bp);
    this.env(bp, 0.01, 0.2, 0.3);
    n.start();
    n.stop(this.t + 0.3);
  }

  reload() {
    this.tone(320, "square", 0.002, 0.05, 0.1);
    this.tone(480, "square", 0.002, 0.06, 0.1, 300, 0.16);
  }

  alarm() {
    for (let i = 0; i < 3; i++)
      this.tone(300, "sawtooth", 0.01, 0.16, 0.13, 240, i * 0.22);
  }

  victory() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) =>
      this.tone(f, "triangle", 0.01, 0.5, 0.2, f * 1.002, i * 0.13),
    );
  }

  defeat() {
    const notes = [440, 349, 261, 174];
    notes.forEach((f, i) => this.tone(f, "sawtooth", 0.02, 0.5, 0.16, f * 0.7, i * 0.16));
  }

  ui() {
    this.tone(880, "square", 0.002, 0.05, 0.07, 1200);
  }

  /** low-health heartbeat, driven from the loop */
  tickHeart(dt: number, hpFrac: number) {
    if (!this.ctx || this.muted || hpFrac > 0.35) return;
    this.heartTimer -= dt;
    if (this.heartTimer <= 0) {
      this.heartTimer = 0.55 + hpFrac;
      this.tone(58, "sine", 0.01, 0.16, 0.42, 40);
      this.tone(52, "sine", 0.01, 0.2, 0.3, 38, 0.19);
    }
  }

  /* --------------------------- ambient pad --------------------------- */
  startAmbient() {
    if (!this.ctx || this.padGain) return;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(0.09, this.t, 2);
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 420;
    g.connect(lp).connect(this.master!);

    const freqs = [55, 82.5, 110, 164.8];
    freqs.forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      o.type = i % 2 ? "sawtooth" : "triangle";
      o.frequency.value = f;
      const detune = this.ctx!.createOscillator();
      detune.frequency.value = 0.05 + i * 0.017;
      const dg = this.ctx!.createGain();
      dg.gain.value = 3 + i;
      detune.connect(dg).connect(o.detune);
      detune.start();
      const og = this.ctx!.createGain();
      og.gain.value = 0.22 / (i + 1);
      o.connect(og).connect(g);
      o.start();
      this.padNodes.push(o, detune);
    });

    // desert wind
    const wind = this.noiseSrc(0.25);
    if (wind) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 620;
      bp.Q.value = 0.6;
      const wg = this.ctx.createGain();
      wg.gain.value = 0.5;
      wind.connect(bp).connect(wg).connect(g);
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lg = this.ctx.createGain();
      lg.gain.value = 0.35;
      lfo.connect(lg).connect(wg.gain);
      lfo.start();
      wind.start();
      this.padNodes.push(wind, lfo);
    }

    this.padGain = g;
  }

  stopAmbient() {
    if (!this.ctx || !this.padGain) return;
    this.padGain.gain.setTargetAtTime(0, this.t, 0.6);
    const nodes = this.padNodes;
    const g = this.padGain;
    this.padNodes = [];
    this.padGain = null;
    setTimeout(() => {
      nodes.forEach((n) => {
        try {
          (n as OscillatorNode).stop?.();
        } catch {
          /* noop */
        }
        n.disconnect();
      });
      g.disconnect();
    }, 1800);
  }

  dispose() {
    this.stopAmbient();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.master = null;
    }
  }
}
