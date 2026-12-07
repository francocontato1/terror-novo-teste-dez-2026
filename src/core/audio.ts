// Motor de áudio: Web Audio nativo, HRTF, oclusão, reverb por ambiente, tratamentos de voz em tempo real.
import { settings, onSettings } from './settings';

export type Bus = 'sfx' | 'amb' | 'music' | 'voice' | 'ui';
export type VoiceFx = 'direct' | 'radio' | 'tape' | 'phone' | 'recorder' | 'am1994' | 'whisper' | 'thought';
export type ReverbKind = 'outdoor' | 'room' | 'hall' | 'attic' | 'none';

export interface Vec3Like { x: number; y: number; z: number }

export interface ManifestEntry { file: string; dur: number; loop?: boolean; gain_db?: number }

export interface PlayOpts {
  bus?: Bus;
  pos?: Vec3Like | (() => Vec3Like);
  gain?: number; // linear
  rate?: number;
  loop?: boolean;
  offset?: number;
  fadeIn?: number;
  refDistance?: number;
  maxDistance?: number;
  rolloff?: number;
  reverb?: number; // nível de envio
  lowpass?: number; // Hz
  detune?: number; // cents
}

export interface Handle {
  readonly id: string;
  readonly duration: number;
  playing: boolean;
  stop(fade?: number): void;
  setGain(g: number, ramp?: number): void;
  setRate(r: number): void;
  setPos(p: Vec3Like): void;
  setOcclusion(k: number): void; // 0 livre .. 1 muito ocluso
  onEnd(fn: () => void): void;
  readonly startedAt: number;
}

const DB = (db: number) => Math.pow(10, db / 20);

export class AudioEngine {
  ctx: AudioContext;
  private master: GainNode;
  private buses: Record<Bus, GainNode>;
  private reverbs: Record<Exclude<ReverbKind, 'none'>, { conv: ConvolverNode; send: GainNode }>;
  private reverbIn: GainNode;
  private manifest: Record<string, ManifestEntry> = {};
  private voIndex: Record<string, { dur: number; cues: { t0: number; t1: number; text: string }[] }> = {};
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private ext: 'webm' | 'm4a' = 'webm';
  private base: string;
  private handles = new Set<HandleImpl>();
  private noiseBuf: AudioBuffer | null = null;
  ducker: GainNode; // abaixa ambiente/música quando há voz
  unlocked = false;

  constructor(base: string) {
    this.base = base;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC({ latencyHint: 'interactive' });
    const c = this.ctx;
    this.master = c.createGain();
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -6; limiter.knee.value = 4; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.2;
    this.master.connect(limiter).connect(c.destination);
    this.ducker = c.createGain();
    this.ducker.connect(this.master);
    this.buses = {
      sfx: c.createGain(), amb: c.createGain(), music: c.createGain(), voice: c.createGain(), ui: c.createGain(),
    };
    this.buses.sfx.connect(this.master);
    this.buses.voice.connect(this.master);
    this.buses.ui.connect(this.master);
    this.buses.amb.connect(this.ducker);
    this.buses.music.connect(this.ducker);
    this.reverbIn = c.createGain();
    this.reverbs = {
      outdoor: this.makeReverb(3.2, 0.5, 0.0),
      room: this.makeReverb(0.6, 2.6, 0.6),
      hall: this.makeReverb(3.6, 1.4, 0.4),
      attic: this.makeReverb(0.35, 3.5, 0.8),
    };
    this.setReverb('outdoor', 0);
    this.applySettings();
    onSettings(() => this.applySettings());
    // ruído branco compartilhado (estática, chiado)
    const len = c.sampleRate * 2;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  private makeReverb(seconds: number, decay: number, damp: number) {
    const c = this.ctx;
    const len = Math.max(1, Math.floor(c.sampleRate * seconds));
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const n = Math.random() * 2 - 1;
        lp = lp + (n - lp) * (1 - damp * t * 0.95);
        d[i] = lp * Math.pow(1 - t, decay) * (i < c.sampleRate * 0.004 ? i / (c.sampleRate * 0.004) : 1);
      }
    }
    const conv = c.createConvolver();
    conv.buffer = buf;
    const send = c.createGain();
    send.gain.value = 0;
    this.reverbIn.connect(send).connect(conv).connect(this.master);
    return { conv, send };
  }

  setReverb(kind: ReverbKind, ramp = 1.5): void {
    const t = this.ctx.currentTime;
    const levels: Record<Exclude<ReverbKind, 'none'>, number> = { outdoor: 0, room: 0, hall: 0, attic: 0 };
    if (kind !== 'none') levels[kind] = kind === 'outdoor' ? 0.35 : kind === 'hall' ? 0.7 : 0.55;
    for (const k of Object.keys(levels) as (keyof typeof levels)[]) {
      this.reverbs[k].send.gain.setTargetAtTime(levels[k], t, Math.max(0.01, ramp / 3));
    }
  }

  applySettings(): void {
    const s = settings();
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.masterVol, t, 0.05);
    this.buses.music.gain.setTargetAtTime(s.musicVol, t, 0.05);
    this.buses.sfx.gain.setTargetAtTime(s.sfxVol, t, 0.05);
    this.buses.amb.gain.setTargetAtTime(s.sfxVol, t, 0.05);
    this.buses.voice.gain.setTargetAtTime(s.voiceVol, t, 0.05);
    this.buses.ui.gain.setTargetAtTime(s.sfxVol, t, 0.05);
  }

  /** Chamar dentro de um gesto do usuário (toque/clique/tecla). */
  async unlock(): Promise<void> {
    try {
      const nav = navigator as unknown as { audioSession?: { type: string } };
      if (nav.audioSession) nav.audioSession.type = 'playback';
    } catch { /* ignora */ }
    if (this.ctx.state !== 'running') {
      try { await this.ctx.resume(); } catch { /* ignora */ }
    }
    // destrava iOS com um buffer mudo
    const b = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
    const s = this.ctx.createBufferSource();
    s.buffer = b; s.connect(this.ctx.destination); s.start();
    this.unlocked = this.ctx.state === 'running';
  }

  async init(): Promise<void> {
    // detecta Opus/WebM decodificando um arquivo real (canPlayType não é confiável no Safari)
    try {
      const r = await fetch(this.base + 'audio/probe.webm');
      const ab = await r.arrayBuffer();
      await new Promise<void>((res, rej) => this.ctx.decodeAudioData(ab, () => res(), (e) => rej(e)));
      this.ext = 'webm';
    } catch {
      this.ext = 'm4a';
    }
    try {
      const m = await fetch(this.base + 'audio/manifest.json');
      if (m.ok) this.manifest = await m.json();
    } catch { /* sem manifesto: sons ausentes ficam mudos */ }
    try {
      const v = await fetch(this.base + 'audio/vo/index.json');
      if (v.ok) this.voIndex = await v.json();
    } catch { /* idem */ }
  }

  has(id: string): boolean { return !!this.manifest[id]; }
  entry(id: string): ManifestEntry | undefined { return this.manifest[id]; }
  voiceInfo(id: string) { return this.voIndex[id]; }
  get format() { return this.ext; }

  /** Lista de ids com prefixo (variações numeradas: step_mud_1..n). */
  variants(prefix: string): string[] {
    return Object.keys(this.manifest).filter((k) => k.startsWith(prefix + '_') && /_\d+$/.test(k));
  }

  load(id: string, path?: string): Promise<AudioBuffer | null> {
    const key = path ?? id;
    let p = this.buffers.get(key);
    if (p) return p;
    const file = path ?? this.manifest[id]?.file;
    if (!file) return Promise.resolve(null);
    p = fetch(`${this.base}audio/${file}.${this.ext}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))))
      .then((ab) => new Promise<AudioBuffer>((res, rej) => this.ctx.decodeAudioData(ab, res, rej)))
      .catch(() => null);
    this.buffers.set(key, p);
    return p;
  }

  preload(ids: string[]): Promise<unknown> {
    return Promise.all(ids.map((i) => this.load(i)));
  }

  setListener(pos: Vec3Like, fwd: Vec3Like, up: Vec3Like): void {
    const l = this.ctx.listener;
    const t = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(pos.x, t, 0.015); l.positionY.setTargetAtTime(pos.y, t, 0.015); l.positionZ.setTargetAtTime(pos.z, t, 0.015);
      l.forwardX.setTargetAtTime(fwd.x, t, 0.015); l.forwardY.setTargetAtTime(fwd.y, t, 0.015); l.forwardZ.setTargetAtTime(fwd.z, t, 0.015);
      l.upX.setTargetAtTime(up.x, t, 0.015); l.upY.setTargetAtTime(up.y, t, 0.015); l.upZ.setTargetAtTime(up.z, t, 0.015);
    } else {
      (l as unknown as { setPosition(x: number, y: number, z: number): void }).setPosition(pos.x, pos.y, pos.z);
      (l as unknown as { setOrientation(a: number, b: number, c: number, d: number, e: number, f: number): void }).setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
    }
  }

  /** Nível de ambiente+música (1 = normal, 0.5 = abaixado para a voz, 0 = mudo). */
  duck(level: number, ramp = 0.4): void {
    this.ducker.gain.setTargetAtTime(level, this.ctx.currentTime, ramp / 3);
  }

  play(id: string, opts: PlayOpts = {}): Handle {
    const h = new HandleImpl(this, id, opts);
    this.handles.add(h);
    const e = this.manifest[id];
    const g = (opts.gain ?? 1) * (e?.gain_db !== undefined ? DB(e.gain_db) : 1);
    this.load(id).then((buf) => { if (buf) h.begin(buf, g); else h.fail(); });
    return h;
  }

  /** Toca uma variação aleatória (prefixo_1..n). */
  playVar(prefix: string, opts: PlayOpts = {}): Handle {
    const v = this.variants(prefix);
    const id = v.length ? v[Math.floor(Math.random() * v.length)] : prefix;
    return this.play(id, opts);
  }

  playBuffer(buf: AudioBuffer, opts: PlayOpts & { id?: string } = {}): Handle {
    const h = new HandleImpl(this, opts.id ?? 'buffer', opts);
    this.handles.add(h);
    h.begin(buf, opts.gain ?? 1);
    return h;
  }

  /** Fala com tratamento (rádio, fita, celular...). */
  playLine(lineId: string, fx: VoiceFx, opts: PlayOpts = {}): Handle {
    const h = new HandleImpl(this, lineId, { ...opts, bus: 'voice' }, fx);
    this.handles.add(h);
    this.load(lineId, `vo/${lineId}`).then((buf) => { if (buf) h.begin(buf, opts.gain ?? 1); else h.fail(); });
    return h;
  }

  stopAll(fade = 0.5, filter?: (h: Handle) => boolean): void {
    for (const h of [...this.handles]) if (!filter || filter(h)) h.stop(fade);
  }

  /** @internal */ _out(bus: Bus): GainNode { return this.buses[bus]; }
  /** @internal */ _reverbIn(): GainNode { return this.reverbIn; }
  /** @internal */ _noise(): AudioBuffer { return this.noiseBuf!; }
  /** @internal */ _release(h: HandleImpl): void { this.handles.delete(h); }

  pauseAll(): Promise<void> { return this.ctx.suspend(); }
  resumeAll(): Promise<void> { return this.ctx.resume(); }
}

class HandleImpl implements Handle {
  readonly id: string;
  duration = 0;
  playing = false;
  startedAt = 0;
  private eng: AudioEngine;
  private opts: PlayOpts;
  private fx: VoiceFx | null;
  private src: AudioBufferSourceNode | null = null;
  private gain: GainNode;
  private occl: BiquadFilterNode;
  private occlGain: GainNode;
  private panner: PannerNode | null = null;
  private send: GainNode | null = null;
  private extra: AudioNode[] = [];
  private extraSrc: AudioScheduledSourceNode[] = [];
  private ended: (() => void)[] = [];
  private stopped = false;
  /** finish() já rodou (nós desligados, handle solto do motor) */
  private done = false;
  private posFn: (() => Vec3Like) | null = null;
  private raf = 0;

  constructor(eng: AudioEngine, id: string, opts: PlayOpts, fx: VoiceFx | null = null) {
    this.eng = eng; this.id = id; this.opts = opts; this.fx = fx;
    const c = eng.ctx;
    this.gain = c.createGain();
    this.gain.gain.value = 0;
    this.occl = c.createBiquadFilter();
    this.occl.type = 'lowpass';
    this.occl.frequency.value = opts.lowpass ?? 20000;
    this.occlGain = c.createGain();
  }

  begin(buf: AudioBuffer, gain: number): void {
    if (this.stopped) return;
    const c = this.eng.ctx;
    const o = this.opts;
    this.duration = buf.duration;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = !!o.loop;
    src.playbackRate.value = o.rate ?? 1;
    if (o.detune) src.detune.value = o.detune;
    this.src = src;
    let node: AudioNode = src;
    if (this.fx) node = this.buildFx(node, this.fx);
    node.connect(this.occl);
    this.occl.connect(this.occlGain);
    this.occlGain.connect(this.gain);
    let tail: AudioNode = this.gain;
    if (o.pos) {
      const p = c.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.refDistance = o.refDistance ?? 1.5;
      p.maxDistance = o.maxDistance ?? 60;
      p.rolloffFactor = o.rolloff ?? 1;
      this.panner = p;
      if (typeof o.pos === 'function') this.posFn = o.pos;
      this.setPos(typeof o.pos === 'function' ? o.pos() : o.pos);
      this.gain.connect(p);
      tail = p;
    }
    tail.connect(this.eng._out(o.bus ?? 'sfx'));
    const rv = o.reverb ?? (o.bus === 'music' || o.bus === 'ui' ? 0 : this.fx === 'thought' ? 0 : 0.6);
    if (rv > 0) {
      this.send = c.createGain();
      this.send.gain.value = rv;
      tail.connect(this.send).connect(this.eng._reverbIn());
    }
    const t = c.currentTime;
    const fade = o.fadeIn ?? 0.006;
    this.gain.gain.setValueAtTime(0, t);
    this.gain.gain.linearRampToValueAtTime(gain, t + fade);
    src.start(t, o.offset ?? 0);
    this.startedAt = t;
    this.playing = true;
    src.onended = () => this.finish();
    if (this.posFn) {
      const tick = () => {
        if (!this.playing) return;
        this.setPos(this.posFn!());
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    }
  }

  private buildFx(input: AudioNode, fx: VoiceFx): AudioNode {
    const c = this.eng.ctx;
    const bq = (type: BiquadFilterType, f: number, q = 0.7) => {
      const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; this.extra.push(b); return b;
    };
    const noise = (level: number, hp: number, lp: number) => {
      const n = c.createBufferSource(); n.buffer = this.eng._noise(); n.loop = true;
      const g = c.createGain(); g.gain.value = level;
      n.connect(bq('highpass', hp)).connect(bq('lowpass', lp)).connect(g);
      n.start();
      this.extraSrc.push(n);
      return g;
    };
    const shaper = (amount: number) => {
      const w = c.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.tanh(x * amount) / Math.tanh(amount); }
      w.curve = curve; this.extra.push(w); return w;
    };
    const mix = c.createGain();
    switch (fx) {
      case 'radio': {
        input.connect(bq('highpass', 420)).connect(bq('lowpass', 2900)).connect(shaper(3.2)).connect(bq('peaking', 1800, 1)).connect(mix);
        noise(0.035, 600, 4500).connect(mix);
        break;
      }
      case 'tape': {
        const d = c.createDelay(0.05); d.delayTime.value = 0.012;
        const lfo = c.createOscillator(); lfo.frequency.value = 0.6;
        const lg = c.createGain(); lg.gain.value = 0.0012;
        lfo.connect(lg).connect(d.delayTime); lfo.start(); this.extraSrc.push(lfo);
        input.connect(bq('highpass', 140)).connect(bq('lowpass', 5200)).connect(d).connect(shaper(1.4)).connect(mix);
        noise(0.018, 2000, 9000).connect(mix);
        this.extra.push(d, lg);
        break;
      }
      case 'phone': {
        input.connect(bq('highpass', 320)).connect(bq('lowpass', 3400)).connect(shaper(1.8)).connect(mix);
        break;
      }
      case 'recorder': {
        input.connect(bq('highpass', 160)).connect(bq('lowpass', 7000)).connect(mix);
        noise(0.008, 3000, 9000).connect(mix);
        break;
      }
      case 'am1994': {
        input.connect(bq('highpass', 280)).connect(bq('lowpass', 3600)).connect(shaper(2.5)).connect(mix);
        noise(0.03, 300, 5000).connect(mix);
        break;
      }
      case 'whisper': {
        input.connect(bq('highpass', 700)).connect(bq('peaking', 3500, 1.2)).connect(mix);
        break;
      }
      case 'thought': {
        input.connect(bq('lowpass', 9000)).connect(mix);
        break;
      }
      default:
        input.connect(mix);
    }
    this.extra.push(mix);
    return mix;
  }

  fail(): void { this.finish(); }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.playing = false;
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    for (const s of this.extraSrc) { try { s.stop(); } catch { /* ok */ } }
    try { this.src?.disconnect(); this.gain.disconnect(); this.panner?.disconnect(); this.send?.disconnect(); } catch { /* ok */ }
    for (const n of this.extra) { try { n.disconnect(); } catch { /* ok */ } }
    this.eng._release(this);
    const cbs = this.ended; this.ended = [];
    for (const f of cbs) f();
  }

  stop(fade = 0.05): void {
    if (this.stopped) return;
    // parado antes de o buffer chegar: finish() precisa rodar de verdade (antes a guarda o pulava e o handle ficava
    // para sempre no conjunto do motor, sem disparar onEnd)
    if (!this.src) { this.finish(); return; }
    const t = this.eng.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(t);
    this.gain.gain.setValueAtTime(this.gain.gain.value, t);
    this.gain.gain.linearRampToValueAtTime(0, t + Math.max(0.01, fade));
    try { this.src.stop(t + Math.max(0.01, fade) + 0.02); } catch { this.finish(); }
  }

  setGain(g: number, ramp = 0.1): void {
    this.gain.gain.setTargetAtTime(g, this.eng.ctx.currentTime, Math.max(0.005, ramp / 3));
  }

  setRate(r: number): void { if (this.src) this.src.playbackRate.setTargetAtTime(r, this.eng.ctx.currentTime, 0.05); }

  setPos(p: Vec3Like): void {
    const pn = this.panner;
    if (!pn) return;
    const t = this.eng.ctx.currentTime;
    if (pn.positionX) {
      pn.positionX.setTargetAtTime(p.x, t, 0.02); pn.positionY.setTargetAtTime(p.y, t, 0.02); pn.positionZ.setTargetAtTime(p.z, t, 0.02);
    } else (pn as unknown as { setPosition(x: number, y: number, z: number): void }).setPosition(p.x, p.y, p.z);
  }

  setOcclusion(k: number): void {
    const t = this.eng.ctx.currentTime;
    const base = this.opts.lowpass ?? 20000;
    const f = base * Math.pow(1 - Math.min(0.97, k), 2.2);
    this.occl.frequency.setTargetAtTime(Math.max(260, f), t, 0.08);
    this.occlGain.gain.setTargetAtTime(1 - k * 0.55, t, 0.08);
  }

  onEnd(fn: () => void): void {
    if (this.done) fn(); else this.ended.push(fn);
  }
}
