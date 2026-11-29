/**
 * 玄机声景：纯 Web Audio 实时合成（零音频文件，静态托管即可）
 * - 殿堂混响：程序生成的卷积脉冲响应
 * - 古琴拨弦：Karplus-Strong 物理建模，五声音阶（宫商角徵羽）
 * - 磬 / 钟：非谐波分音叠加
 * - 木鱼、水声、点香、铜钱撞击、欧拉盘式旋转落定等
 */

const PENTA = [0, 2, 4, 7, 9];
const BASE_FREQ = 146.83; // D3 为宫
const SOUND_KEY = 'xuanji_sound';

type Disposable = { stop: () => void };

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private ksCache = new Map<string, AudioBuffer>();
  private ambient: Disposable | null = null;
  private water: { gain: GainNode; filter: BiquadFilterNode; src: AudioBufferSourceNode } | null = null;
  private rattleTimer: number | null = null;
  enabled: boolean;

  constructor() {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(SOUND_KEY);
    } catch {
      stored = null;
    }
    this.enabled = stored !== 'off';
  }

  /** 必须在用户手势中调用一次（iOS / 微信内置浏览器的自动播放限制） */
  unlock() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  get ready() {
    return Boolean(this.ctx);
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    try {
      localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    } catch {
      /* ignore */
    }
    if (on) this.unlock();
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.12);
    }
  }

  private init() {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.enabled ? 1 : 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    master.connect(comp).connect(ctx.destination);
    this.master = master;

    // 殿堂混响
    const reverb = ctx.createConvolver();
    reverb.buffer = this.makeImpulse(3.4, 2.4);
    const wet = ctx.createGain();
    wet.gain.value = 0.38;
    reverb.connect(wet).connect(master);

    const out = ctx.createGain();
    out.gain.value = 0.9;
    out.connect(master);
    out.connect(reverb);
    this.out = out;

    const len = ctx.sampleRate * 2;
    const nb = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = nb;
  }

  private makeImpulse(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const early = i < ctx.sampleRate * 0.012 ? 0.2 : 1;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * early;
      }
    }
    return buf;
  }

  private c(): AudioContext | null {
    if (!this.enabled || !this.ctx || !this.out) return null;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  private noiseSrc(ctx: AudioContext, loop = false) {
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = loop;
    if (!loop) src.loopStart = Math.random();
    return src;
  }

  private env(param: AudioParam, t: number, attack: number, peak: number, decay: number) {
    param.cancelScheduledValues(t);
    param.setValueAtTime(0.0001, t);
    param.linearRampToValueAtTime(peak, t + attack);
    param.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  private panner(ctx: AudioContext, pan: number): AudioNode {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      p.connect(this.out!);
      return p;
    }
    return this.out!;
  }

  // ───────────────────────── 古琴 ─────────────────────────

  private ksBuffer(freq: number, bright: number): AudioBuffer {
    const key = `${freq.toFixed(2)}-${bright}`;
    const cached = this.ksCache.get(key);
    if (cached) return cached;
    const ctx = this.ctx!;
    const sr = ctx.sampleRate;
    const dur = 3.6;
    const N = Math.max(2, Math.round(sr / freq));
    const buf = ctx.createBuffer(1, Math.floor(sr * dur), sr);
    const d = buf.getChannelData(0);
    const ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    // 柔化激励（指肉拨弦而非指甲）
    for (let pass = 0; pass < 3 - bright; pass++) {
      for (let i = 1; i < N; i++) ring[i] = 0.5 * (ring[i] + ring[i - 1]);
    }
    const decay = freq < 200 ? 0.9985 : freq < 400 ? 0.997 : 0.995;
    let idx = 0;
    for (let i = 0; i < d.length; i++) {
      const next = (idx + 1) % N;
      const v = ring[idx];
      d[i] = v;
      ring[idx] = decay * 0.5 * (v + ring[next]);
      idx = next;
    }
    // 去直流 + 起音淡入
    for (let i = 0; i < 64 && i < d.length; i++) d[i] *= i / 64;
    this.ksCache.set(key, buf);
    return buf;
  }

  /** 拨一音。degree：五声音阶级数（0=宫，5=高八度宫…） */
  pluck(degree: number, opts: { vol?: number; when?: number; pan?: number; bright?: number } = {}) {
    const ctx = this.c();
    if (!ctx) return;
    const { vol = 0.35, when = 0, pan = 0, bright = 1 } = opts;
    const oct = Math.floor(degree / 5);
    const semis = PENTA[((degree % 5) + 5) % 5] + 12 * oct;
    const freq = BASE_FREQ * Math.pow(2, semis / 12);
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.ksBuffer(freq, bright);
    // 琴身共鸣
    const body = ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 210;
    body.Q.value = 1.2;
    body.gain.value = 5;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.setTargetAtTime(0.0001, t + 2.2, 0.5);
    src.connect(body).connect(lp).connect(g).connect(this.panner(ctx, pan));
    src.start(t);
    src.stop(t + 3.6);
  }

  /** 琴音琶音（散音泛起） */
  arpeggio(degrees: number[], gap = 0.16, vol = 0.3) {
    degrees.forEach((dg, i) => this.pluck(dg, { when: i * gap, vol, pan: (i / Math.max(1, degrees.length - 1)) * 0.6 - 0.3 }));
  }

  // ───────────────────────── 磬 / 钟 ─────────────────────────

  bell(opts: { freq?: number; vol?: number; decay?: number; when?: number; pan?: number } = {}) {
    const ctx = this.c();
    if (!ctx) return;
    const { freq = 392, vol = 0.22, decay = 5, when = 0, pan = 0 } = opts;
    const t = ctx.currentTime + when;
    const dest = this.panner(ctx, pan);
    const partials: Array<[number, number, number]> = [
      [1, 1, 1],
      [2.32, 0.55, 0.72],
      [4.25, 0.32, 0.5],
      [6.63, 0.18, 0.34],
      [9.38, 0.08, 0.22],
    ];
    partials.forEach(([ratio, amp, dk]) => {
      [-0.6, 0.6].forEach((detune) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = freq * ratio + detune;
        const g = ctx.createGain();
        this.env(g.gain, t, 0.004, (vol * amp) / 2, decay * dk);
        o.connect(g).connect(dest);
        o.start(t);
        o.stop(t + decay * dk + 0.1);
      });
    });
    // 敲击瞬态
    const n = this.noiseSrc(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq * 6;
    bp.Q.value = 1.4;
    const ng = ctx.createGain();
    this.env(ng.gain, t, 0.001, vol * 0.25, 0.05);
    n.connect(bp).connect(ng).connect(dest);
    n.start(t, Math.random());
    n.stop(t + 0.1);
  }

  /** 木鱼：清脆空灵的「笃」 */
  woodfish(vol = 0.4, when = 0) {
    const ctx = this.c();
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(640, t);
    o.frequency.exponentialRampToValueAtTime(420, t + 0.06);
    const g = ctx.createGain();
    this.env(g.gain, t, 0.002, vol, 0.16);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 520;
    bp.Q.value = 3;
    o.connect(bp).connect(g).connect(this.out!);
    o.start(t);
    o.stop(t + 0.25);
    const n = this.noiseSrc(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 1800;
    const ng = ctx.createGain();
    this.env(ng.gain, t, 0.001, vol * 0.3, 0.025);
    n.connect(hp).connect(ng).connect(this.out!);
    n.start(t, Math.random());
    n.stop(t + 0.05);
  }

  // ───────────────────────── 环境声 ─────────────────────────

  startAmbient() {
    const ctx = this.c();
    if (!ctx || this.ambient) return;
    const t = ctx.currentTime;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, t);
    bus.gain.linearRampToValueAtTime(1, t + 5);
    bus.connect(this.master!);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    lp.connect(bus);

    const nodes: Array<{ stop: (t?: number) => void }> = [];
    // 低沉颂钵嗡鸣
    [73.42, 110.0, 146.83 * 1.004, 220.4].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = [0.05, 0.03, 0.018, 0.008][i];
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05 + i * 0.031;
      const lg = ctx.createGain();
      lg.gain.value = g.gain.value * 0.6;
      lfo.connect(lg).connect(g.gain);
      o.connect(g).connect(lp);
      o.start();
      lfo.start();
      nodes.push(o, lfo);
    });
    // 夜风 / 殿内空气
    const wind = this.noiseSrc(ctx, true);
    const wlp = ctx.createBiquadFilter();
    wlp.type = 'lowpass';
    wlp.frequency.value = 380;
    const wg = ctx.createGain();
    wg.gain.value = 0.05;
    const wl = ctx.createOscillator();
    wl.frequency.value = 0.06;
    const wlg = ctx.createGain();
    wlg.gain.value = 0.035;
    wl.connect(wlg).connect(wg.gain);
    const fl = ctx.createOscillator();
    fl.frequency.value = 0.043;
    const flg = ctx.createGain();
    flg.gain.value = 160;
    fl.connect(flg).connect(wlp.frequency);
    wind.connect(wlp).connect(wg).connect(bus);
    wind.start();
    wl.start();
    fl.start();
    nodes.push(wind, wl, fl);

    // 远处偶尔一声磬 / 风铃
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (Math.random() < 0.55) {
          this.bell({ freq: [196, 220, 293.66][Math.floor(Math.random() * 3)], vol: 0.06, decay: 6, pan: Math.random() * 1.2 - 0.6 });
        } else {
          const base = 10 + Math.floor(Math.random() * 3);
          [0, 1, 2].forEach((k) =>
            this.pluck(base + k * (Math.random() < 0.5 ? 1 : 2), { vol: 0.05, when: k * (0.25 + Math.random() * 0.3), pan: 0.5 - Math.random(), bright: 2 }),
          );
        }
        schedule();
      }, 16000 + Math.random() * 18000);
    };
    schedule();

    this.ambient = {
      stop: () => {
        window.clearTimeout(timer);
        const now = ctx.currentTime;
        bus.gain.cancelScheduledValues(now);
        bus.gain.setTargetAtTime(0.0001, now, 0.8);
        nodes.forEach((n) => {
          try {
            n.stop(now + 3);
          } catch {
            /* ignore */
          }
        });
        window.setTimeout(() => bus.disconnect(), 3500);
      },
    };
  }

  stopAmbient() {
    this.ambient?.stop();
    this.ambient = null;
  }

  // ───────────────────────── 水 ─────────────────────────

  startWater() {
    const ctx = this.c();
    if (!ctx || this.water) return;
    const src = this.noiseSrc(ctx, true);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 600;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    src.connect(filter).connect(gain).connect(this.out!);
    src.start();
    this.water = { gain, filter, src };
  }

  /** 搅水强度 0..1 */
  setWater(intensity: number) {
    const ctx = this.ctx;
    if (!ctx || !this.water) return;
    const x = Math.max(0, Math.min(1, intensity));
    this.water.gain.gain.setTargetAtTime(0.0001 + x * 0.16, ctx.currentTime, 0.09);
    this.water.filter.frequency.setTargetAtTime(420 + x * 1100 + Math.random() * 200, ctx.currentTime, 0.05);
  }

  stopWater() {
    if (!this.water || !this.ctx) return;
    const w = this.water;
    w.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.2);
    window.setTimeout(() => {
      try {
        w.src.stop();
      } catch {
        /* ignore */
      }
    }, 1200);
    this.water = null;
  }

  /** 水滴「叮咚」 */
  drip(vol = 0.18) {
    const ctx = this.c();
    if (!ctx) return;
    const t = ctx.currentTime;
    const f0 = 500 + Math.random() * 500;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 2.6, t + 0.09);
    const g = ctx.createGain();
    this.env(g.gain, t, 0.003, vol, 0.13);
    o.connect(g).connect(this.panner(ctx, Math.random() - 0.5));
    o.start(t);
    o.stop(t + 0.2);
  }

  // ───────────────────────── 火 / 香 ─────────────────────────

  ignite() {
    const ctx = this.c();
    if (!ctx) return;
    const t = ctx.currentTime;
    const n = this.noiseSrc(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.7;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(1600, t + 0.35);
    const g = ctx.createGain();
    this.env(g.gain, t, 0.06, 0.16, 0.5);
    n.connect(bp).connect(g).connect(this.out!);
    n.start(t, Math.random());
    n.stop(t + 0.7);
    for (let i = 0; i < 7; i++) this.crackle(0.05 + Math.random() * 0.6);
  }

  crackle(when = 0, vol = 0.08) {
    const ctx = this.c();
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const n = this.noiseSrc(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2200 + Math.random() * 2000;
    const g = ctx.createGain();
    this.env(g.gain, t, 0.0008, vol * (0.4 + Math.random()), 0.012);
    n.connect(hp).connect(g).connect(this.out!);
    n.start(t, Math.random());
    n.stop(t + 0.03);
  }

  /** 挥香熄焰的气流声 */
  whoosh(vol = 0.1) {
    const ctx = this.c();
    if (!ctx) return;
    const t = ctx.currentTime;
    const n = this.noiseSrc(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(500, t);
    bp.frequency.linearRampToValueAtTime(1200, t + 0.15);
    bp.frequency.linearRampToValueAtTime(400, t + 0.35);
    const g = ctx.createGain();
    this.env(g.gain, t, 0.12, vol, 0.25);
    n.connect(bp).connect(g).connect(this.out!);
    n.start(t, Math.random());
    n.stop(t + 0.45);
  }

  // ───────────────────────── 铜钱 ─────────────────────────

  /** 铜钱撞击木案 / 锦垫 */
  coinHit(intensity = 1, seed = 0, pan = 0) {
    const ctx = this.c();
    if (!ctx) return;
    const t = ctx.currentTime;
    const dest = this.panner(ctx, pan);
    const base = 2350 + seed * 430 + Math.random() * 120;
    const v = Math.max(0.05, Math.min(1, intensity));
    [
      [1, 1, 0.42],
      [1.51, 0.55, 0.3],
      [2.43, 0.38, 0.2],
      [3.36, 0.2, 0.12],
    ].forEach(([r, a, d]) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = base * r;
      const g = ctx.createGain();
      this.env(g.gain, t, 0.001, 0.09 * a * v, d * (0.5 + v * 0.6));
      o.connect(g).connect(dest);
      o.start(t);
      o.stop(t + 0.7);
    });
    // 落在锦垫上的闷声
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(190, t);
    o2.frequency.exponentialRampToValueAtTime(90, t + 0.05);
    const g2 = ctx.createGain();
    this.env(g2.gain, t, 0.001, 0.18 * v, 0.06);
    o2.connect(g2).connect(dest);
    o2.start(t);
    o2.stop(t + 0.1);
    const n = this.noiseSrc(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3500;
    const ng = ctx.createGain();
    this.env(ng.gain, t, 0.0005, 0.07 * v, 0.01);
    n.connect(hp).connect(ng).connect(dest);
    n.start(t, Math.random());
    n.stop(t + 0.03);
  }

  /** 铜钱旋转趋停的细碎「嗒」声 */
  coinWobble(amp: number, seed = 0, pan = 0) {
    const ctx = this.c();
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = 3100 + seed * 380;
    const g = ctx.createGain();
    this.env(g.gain, t, 0.0008, 0.035 * amp + 0.006, 0.045);
    o.connect(g).connect(this.panner(ctx, pan));
    o.start(t);
    o.stop(t + 0.08);
  }

  /** 龟甲中铜钱摇动声（持续） */
  startRattle() {
    const ctx = this.c();
    if (!ctx || this.rattleTimer !== null) return;
    const tick = () => {
      const c = this.c();
      if (!c) return;
      const t = c.currentTime;
      const f = 1900 + Math.random() * 1500;
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      const g = c.createGain();
      this.env(g.gain, t, 0.001, 0.05 + Math.random() * 0.05, 0.09);
      o.connect(lp).connect(g).connect(this.out!);
      o.start(t);
      o.stop(t + 0.12);
      // 龟甲本身的木质闷响
      if (Math.random() < 0.45) {
        const k = c.createOscillator();
        k.type = 'triangle';
        k.frequency.setValueAtTime(260 + Math.random() * 90, t);
        k.frequency.exponentialRampToValueAtTime(120, t + 0.05);
        const kg = c.createGain();
        this.env(kg.gain, t, 0.001, 0.12, 0.06);
        k.connect(kg).connect(this.out!);
        k.start(t);
        k.stop(t + 0.08);
      }
      this.rattleTimer = window.setTimeout(tick, 45 + Math.random() * 95);
    };
    tick();
  }

  stopRattle() {
    if (this.rattleTimer !== null) window.clearTimeout(this.rattleTimer);
    this.rattleTimer = null;
  }

  // ───────────────────────── 笔墨 / 气息 ─────────────────────────

  brush(dur = 0.45, vol = 0.07) {
    const ctx = this.c();
    if (!ctx) return;
    const t = ctx.currentTime;
    const n = this.noiseSrc(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp).connect(g).connect(this.out!);
    n.start(t, Math.random());
    n.stop(t + dur + 0.05);
  }

  /** 调息引导：吸气时柔和升起，呼气时落下 */
  breath(kind: 'in' | 'out', dur: number) {
    const ctx = this.c();
    if (!ctx) return;
    const t = ctx.currentTime;
    const n = this.noiseSrc(ctx, true);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.5;
    const g = ctx.createGain();
    if (kind === 'in') {
      lp.frequency.setValueAtTime(250, t);
      lp.frequency.linearRampToValueAtTime(900, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05, t + dur * 0.8);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
    } else {
      lp.frequency.setValueAtTime(800, t);
      lp.frequency.linearRampToValueAtTime(200, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.04, t + 0.3);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
    }
    n.connect(lp).connect(g).connect(this.out!);
    n.start(t);
    n.stop(t + dur + 0.05);
  }

  /** 成卦：深沉钟声 + 古琴泛音 */
  revealGong() {
    this.bell({ freq: 110, vol: 0.4, decay: 8 });
    this.bell({ freq: 220.5, vol: 0.12, decay: 6, when: 0.02 });
    this.arpeggio([5, 7, 9, 10, 12], 0.22, 0.22);
  }

  vibrate(pattern: number | number[]) {
    if (!this.enabled) return;
    try {
      navigator.vibrate?.(pattern);
    } catch {
      /* ignore */
    }
  }
}

export const audio = new AudioEngine();
