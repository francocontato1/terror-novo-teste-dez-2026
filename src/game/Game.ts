// Motor do jogo: cena, loop, física, interação, portas, esconderijos, zonas, pausa, checkpoints e falas.
import * as THREE from 'three/webgpu';
import type { RenderContext } from '../core/renderer';
import type { AudioEngine, Handle, VoiceFx, ReverbKind } from '../core/audio';
import { Input } from '../core/input';
import { settings, onSettings, isTouch } from '../core/settings';
import { writeSave, type SaveData } from '../core/save';
import { Physics } from './physics';
import { Player } from './player';
import { Hud, type NotebookEntry } from '../ui/hud';
import { el, openSettings, openHelp, confirmBox } from '../ui/menus';
import { loadMaterials, type MatSet } from '../world/materials';
import { makeSkyDome, makeMoonSprite, makeWaterNormalTexture } from '../world/skyWater';
import { WATER_Y, WORLD } from '../world/terrain';
import { buildLevel } from '../world/level';
import { Creature } from './creature';
import { Story } from './story';
import { loadHands } from './actors';
import { Cancelled, type HideSpot, type LevelData } from './types';
import linesJson from '../content/lines.json';

export interface StartOpts {
  rc: RenderContext;
  audio: AudioEngine;
  ui: HTMLElement;
  canvas: HTMLCanvasElement;
  base: string;
  save: SaveData | null;
  onLoaded: () => void;
  onQuitToTitle: () => void;
}

interface LineDef { id: string; speaker: string; fx: VoiceFx; say: string }
const LINES = new Map<string, LineDef>((linesJson as { lines: LineDef[] }).lines.map((l) => [l.id, l]));
const SPEAKERS = (linesJson as { speakers: Record<string, { label: string }> }).speakers;

export interface Interactable {
  id: string;
  pos: THREE.Vector3;
  /** alcance (m) */
  reach?: number;
  label: string | (() => string | null);
  enabled?: boolean;
  /** segurar por N s para usar */
  hold?: number;
  /** dono: 'level' persiste entre reinícios; 'story' é limpo ao reiniciar checkpoint */
  owner?: 'level' | 'story';
  onUse: () => void;
}

export interface Trigger {
  id: string;
  /** esfera (x,z,r) com altura ignorada se y não for dado, ou id de zona */
  x?: number; z?: number; r?: number; y?: number; dy?: number;
  zone?: string;
  once?: boolean;
  cond?: () => boolean;
  fn: () => void;
  inside?: boolean;
  owner?: 'level' | 'story';
}

interface Waiter { at: number; res: () => void; rej: (e: unknown) => void; epoch: number; pred?: () => boolean }

const tmpV = new THREE.Vector3();

export class Game {
  opts: StartOpts;
  rc: RenderContext;
  audio: AudioEngine;
  ui: HTMLElement;
  scene = new THREE.Scene();
  ph!: Physics;
  input: Input;
  hud: Hud;
  player!: Player;
  mats!: MatSet;
  level!: LevelData;
  creature!: Creature;
  story!: Story;
  moon!: THREE.DirectionalLight;
  hemi!: THREE.HemisphereLight;
  /** intensidade base da luz ambiente da noite (o roteiro e o relâmpago voltam a ela) */
  readonly hemiBase = 1.1;
  /** de onde vem a lua (relativo à jogadora): sul-sudeste, sobre a represa — ilumina as fachadas da Rua Direita
   *  voltadas para o sul e a torre de quem desce a estrada; o disco aparece sobre a água, como no título */
  readonly moonOff = new THREE.Vector3(28, 62, 58);
  private hemiScale = 1;
  /** intensidade da lua pedida pelo céu (o roteiro escreve aqui; o Game aplica, atenuando sob telhado sem sombras) */
  moonSkyI = 1.45;
  private moonK = 1;
  water!: THREE.Mesh;
  private waterTex!: THREE.Texture;
  sky!: THREE.Group;

  /** tempo de jogo (s), não avança em pausa */
  t = 0;
  playTime = 0;
  epoch = 0;
  paused = false;
  ended = false;
  flags: Record<string, number | string | boolean> = {};
  inventory = new Set<string>();
  checkpointName = 'prologue';
  interactables = new Map<string, Interactable>();
  triggers: Trigger[] = [];
  private waiters: Waiter[] = [];
  private focusI: Interactable | null = null;
  private holdT = 0;
  hidden: HideSpot | null = null;
  private hideCooldown = 0;
  zoneId = '';
  zoneKind = '';
  indoor = false;
  /** intensidade de medo 0..1 calculada pela criatura/roteiro */
  fear = 0;
  fearTarget = 0;
  private ambs: Record<string, Handle> = {};
  private reverb: ReverbKind = 'outdoor';
  private pauseEl: HTMLElement | null = null;
  private last = performance.now();
  private acc = 0;
  private perfEl: HTMLElement | null;
  private fpsAcc = 0; private fpsN = 0;
  /** relâmpago */
  private flashT = 0;
  lightningAuto = false;
  private nextLightning = 20;
  rain = 0;
  /** voz atual (para não sobrepor falas) */
  private voice: Handle | null = null;
  inputBlocked = false;
  private unsubs: (() => void)[] = [];

  constructor(opts: StartOpts) {
    this.opts = opts;
    this.rc = opts.rc;
    this.audio = opts.audio;
    this.ui = opts.ui;
    this.input = new Input(opts.canvas, opts.ui);
    this.hud = new Hud(opts.ui);
    this.hud.touch = isTouch();
    this.perfEl = document.getElementById('perf');
  }

  // ------------------------------------------------------------------ carga
  async load(progress: (k: number) => void): Promise<void> {
    const q = this.rc.quality;
    this.ph = await Physics.create();
    progress(0.1);
    const aniso = q === 'low' ? 2 : q === 'medium' ? 4 : 8;
    this.mats = await loadMaterials(this.opts.base, (k) => progress(0.1 + k * 0.3), aniso);
    this.setupScene();
    this.level = await buildLevel({ scene: this.scene, ph: this.ph, mats: this.mats, quality: q, base: this.opts.base, onProgress: (k) => progress(0.4 + k * 0.4) });
    // portas como interactables permanentes
    for (const d of this.level.world.doors.values()) {
      this.addInteract({
        id: 'door:' + d.id, pos: d.world, reach: 2.1, owner: 'level',
        label: () => (d.boarded ? null : d.t > 0.5 ? 'Fechar' : 'Abrir'),
        onUse: () => this.useDoor(d.id),
      });
    }
    for (const h of this.level.hides) {
      this.addInteract({ id: 'hide:' + h.id, pos: h.exit.clone().setY(h.exit.y + 1), reach: 1.8, owner: 'level', label: () => (this.hidden ? null : h.label), onUse: () => this.hide(h) });
    }
    const sp = this.level.spawn;
    // nasce na altura do chão do ponto 'spawn' (a margem alta fica ~12 m acima do zero) e já olhando para a torre
    this.player = new Player(this.ph, this.input, this.audio, sp.x, this.level.points.spawn?.y ?? 0, sp.z, window.innerWidth / window.innerHeight);
    this.player.lookYaw = sp.yaw;
    this.player.setShadowRes(q === 'low' ? 512 : q === 'medium' ? 1024 : 1024);
    if (q === 'low') this.player.flashlight.castShadow = false;
    this.scene.add(this.player.yaw);
    this.player.onFlashlightEmpty = () => { this.hud.showBattery(0, this.player.spareCells); };
    this.creature = new Creature(this);
    await this.creature.load();
    const hands = await loadHands(this.opts.base, this.player.gripPoint);
    if (hands) this.player.setHandsModel(hands);
    progress(0.9);
    this.story = new Story(this);
    this.rc.setScene(this.scene, this.player.camera);
    // pré-compila shaders para evitar engasgos
    try { await this.rc.renderer.compileAsync(this.scene, this.player.camera); } catch { /* ok */ }
    progress(1);
    this.unsubs.push(onSettings(() => { this.player.camera.fov = settings().fov; this.player.camera.updateProjectionMatrix(); this.audio.applySettings(); }));
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onLockChange);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  private setupScene(): void {
    const q = this.rc.quality;
    const s = this.scene;
    s.background = new THREE.Color(0x070a10);
    // noite de lua quase cheia: azul-ardósia legível (silhuetas contra a neblina), nunca preto chapado
    s.fog = new THREE.FogExp2(0x161d29, q === 'low' ? 0.026 : 0.021);
    this.sky = makeSkyDome(0x1c2433, 0x03050a, q === 'low' ? 0.5 : 1);
    // a cúpula tem raio 700 e a câmera corta em 420: sem escala o centro da tela some (só os cantos mostram o céu)
    this.sky.scale.setScalar(0.55);
    s.add(this.sky);
    const moonS = makeMoonSprite(26);
    moonS.position.copy(this.moonOff).normalize().multiplyScalar(270);
    this.sky.add(moonS);
    this.hemi = new THREE.HemisphereLight(0x4a5d80, 0x0d0b09, this.hemiBase);
    s.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0x9fb2d6, this.moonSkyI);
    this.moon.position.copy(this.moonOff);
    if (q !== 'low') {
      this.moon.castShadow = true;
      const sz = q === 'high' ? 2048 : 1024;
      this.moon.shadow.mapSize.set(sz, sz);
      const c = this.moon.shadow.camera as THREE.OrthographicCamera;
      c.left = -38; c.right = 38; c.top = 38; c.bottom = -38; c.near = 1; c.far = 160;
      this.moon.shadow.bias = -0.0006;
      this.moon.shadow.normalBias = 0.05;
      this.moon.shadow.radius = 2.5; // borda macia: evita o serrilhado nos batentes rasantes à lua
    }
    s.add(this.moon, this.moon.target);
    // água remanescente (sul) e poças largas
    this.waterTex = makeWaterNormalTexture(256);
    this.waterTex.wrapS = this.waterTex.wrapT = THREE.RepeatWrapping;
    this.waterTex.repeat.set(60, 30);
    const wm = new THREE.MeshStandardMaterial({ color: 0x0b1116, roughness: 0.12, metalness: 0.1, normalMap: this.waterTex, normalScale: new THREE.Vector2(0.35, 0.35) });
    // reflexo do céu (gradiente minúsculo): sem isto a água lisa vira um buraco preto sem horizonte
    wm.envMap = makeSkyEnv();
    wm.envMapIntensity = 1.4;
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.maxX - WORLD.minX + 400, 300), wm);
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.set((WORLD.minX + WORLD.maxX) / 2, WATER_Y, WORLD.maxZ + 40);
    this.water.receiveShadow = true;
    s.add(this.water);
  }

  // ------------------------------------------------------------------ API do roteiro
  addInteract(i: Interactable): void { i.enabled ??= true; i.owner ??= 'story'; this.interactables.set(i.id, i); }
  removeInteract(id: string): void { this.interactables.delete(id); if (this.focusI?.id === id) this.focusI = null; }
  enableInteract(id: string, on: boolean): void { const i = this.interactables.get(id); if (i) i.enabled = on; }
  addTrigger(t: Trigger): void { t.owner ??= 'story'; t.inside = false; this.triggers.push(t); }
  removeTrigger(id: string): void { this.triggers = this.triggers.filter((t) => t.id !== id); }

  /** Espera N segundos de jogo (pausa não conta). Lança Cancelled se o checkpoint reiniciar. */
  wait(secs: number): Promise<void> {
    const epoch = this.epoch;
    return new Promise((res, rej) => this.waiters.push({ at: this.t + secs, res, rej, epoch }));
  }
  /** Espera até a condição ser verdadeira (checada a cada quadro). */
  until(pred: () => boolean, timeout = Infinity): Promise<void> {
    const epoch = this.epoch;
    return new Promise((res, rej) => this.waiters.push({ at: this.t + timeout, res, rej, epoch, pred }));
  }
  /** Espera a jogadora usar um interactable. Retorna quando usado. */
  waitUse(i: Omit<Interactable, 'onUse'> & { onUse?: () => void }): Promise<void> {
    return new Promise((res) => {
      this.addInteract({ ...i, onUse: () => { this.removeInteract(i.id); i.onUse?.(); res(); } } as Interactable);
    });
  }
  /** Espera a jogadora chegar perto de um ponto (raio r, distância horizontal). */
  reach(p: THREE.Vector3, r = 2, dy = 3): Promise<void> {
    return this.until(() => {
      const q = this.player.pos;
      return Math.hypot(q.x - p.x, q.z - p.z) < r && Math.abs(q.y - p.y) < dy;
    });
  }
  /** Garante que um passo do roteiro não continua após reinício. */
  alive(epoch: number): void { if (epoch !== this.epoch) throw new Cancelled(); }

  /** Toca uma fala com legenda sincronizada; resolve ao terminar. */
  line(id: string, o: { pos?: THREE.Vector3 | (() => THREE.Vector3); fx?: VoiceFx; gain?: number; interrupt?: boolean } = {}): Promise<void> {
    const def = LINES.get(id);
    if (!def) { console.warn('fala inexistente', id); return Promise.resolve(); }
    const fx = o.fx ?? def.fx;
    const epoch = this.epoch;
    if (o.interrupt !== false && this.voice) { this.voice.stop(0.15); this.voice = null; }
    const info = this.audio.voiceInfo(id) as { dur: number; cues?: { t0: number; t1: number; text: string }[] } | undefined;
    const spk = SPEAKERS[def.speaker]?.label ?? '';
    const thought = fx === 'thought';
    const clean = def.say.replace(/\((pausa longa|pausa|respira|tosse|estática)\)\s*/g, '').trim();
    const cues = info?.cues?.length ? info.cues : null;
    const dur = info?.dur ?? Math.max(1.6, clean.length * 0.065 + 0.6);
    const pos = o.pos;
    const h = this.audio.playLine(id, fx, { bus: 'voice', gain: o.gain ?? 1, pos: pos ? (typeof pos === 'function' ? pos : () => pos) : undefined, refDistance: 2.5 });
    this.voice = h;
    this.audio.duck(0.5);
    const t0 = this.t;
    return new Promise((res) => {
      let ci = -1;
      let done = false;
      const finish = () => {
        if (done) return; done = true;
        this.audio.duck(1);
        if (this.voice === h) this.voice = null;
        if (epoch === this.epoch) this.hud.clearSub();
        res();
      };
      // sem entrada no índice de voz (arquivo ainda não gerado), a legenda segue o tempo estimado
      h.onEnd(() => { if (!cues && info) finish(); });
      const tick = () => {
        if (done) return;
        if (epoch !== this.epoch) { h.stop(0.1); finish(); return; }
        const el = this.t - t0;
        if (cues) {
          const k = cues.findIndex((c) => el >= c.t0 - 0.05 && el < c.t1 + 0.4);
          if (k !== ci && k >= 0) { ci = k; this.hud.sub(cues[k].text, thought ? '' : spk, cues[k].t1 - cues[k].t0 + 0.8, thought); }
        } else if (ci < 0) { ci = 0; this.hud.sub(clean, thought ? '' : spk, dur + 0.3, thought); }
        if (el > dur + 0.35) { finish(); return; }
        requestAnimationFrame(tick);
      };
      tick();
    });
  }

  /** Legenda sem voz (texto da tela, pensamento curto). */
  say(text: string, secs = 3, speaker = '', thought = false): void { this.hud.sub(text, speaker, secs, thought); }

  objective(title: string, goal: string): void { this.hud.showObjective(title, goal, 6); }
  note(e: NotebookEntry, show = true): void { this.hud.write(e, show); this.audio.play('paper_1', { bus: 'ui', gain: 0.5 }); }

  sfx(id: string, pos?: THREE.Vector3 | null, gain = 1, extra: Record<string, unknown> = {}): Handle {
    const has = this.audio.has(id) || this.audio.variants(id).length > 0;
    if (!has) return this.audio.play('__missing__', {});
    const fn = this.audio.has(id) ? this.audio.play.bind(this.audio) : this.audio.playVar.bind(this.audio);
    return fn(id, { bus: 'sfx', gain, pos: pos ?? undefined, reverb: this.indoor ? 0.4 : 0.15, ...extra });
  }

  /** Troca a trilha (crossfade). id null para silêncio. */
  private music: Handle | null = null;
  private musicId = '';
  setMusic(id: string | null, fade = 3, gain = 0.7): void {
    if ((id ?? '') === this.musicId) return;
    this.music?.stop(fade);
    this.musicId = id ?? '';
    this.music = id ? this.audio.play(id, { bus: 'music', loop: true, fadeIn: fade, gain }) : null;
  }

  lightning(power = 1): void {
    if (settings().reduceFlashes) power *= 0.35;
    this.flashT = 0.35 * power;
    const d = 0.6 + Math.random() * 2.4;
    setTimeout(() => this.sfx('thunder', null, 0.9 * power), d * 1000);
  }

  setRain(k: number): void {
    this.rain = k;
    const want = k > 0.6 ? 'amb_rain_heavy' : 'amb_rain_light';
    if (k <= 0) { this.ambs.rain?.stop(4); delete this.ambs.rain; return; }
    if (!this.ambs.rain || (this.ambs.rain as Handle & { _id?: string })._id !== want) {
      this.ambs.rain?.stop(3);
      const h = this.audio.play(want, { bus: 'amb', loop: true, fadeIn: 4, gain: 0.6 }) as Handle & { _id?: string };
      h._id = want;
      this.ambs.rain = h;
    }
  }

  vibrate(ms: number | number[], k = 0.5): void { if (settings().vibration) this.input.vibrate(ms, k); }

  /** Vira suavemente a câmera para um ponto. */
  async lookAt(p: THREE.Vector3, secs = 1.2): Promise<void> {
    const h = this.player.headPos;
    const dx = p.x - h.x, dy = p.y - h.y, dz = p.z - h.z;
    const yaw = Math.atan2(-dx, -dz);
    const pitch = Math.atan2(dy, Math.hypot(dx, dz));
    const y0 = this.player.lookYaw, p0 = this.player.lookPitch;
    let dyaw = yaw - y0;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    const wasLocked = this.player.lookLocked;
    this.player.lookLocked = true;
    const t0 = this.t;
    try {
      while (this.t - t0 < secs) {
        const k = Math.min(1, (this.t - t0) / secs);
        const e = k * k * (3 - 2 * k);
        this.player.lookYaw = y0 + dyaw * e;
        this.player.lookPitch = p0 + (pitch - p0) * e;
        await this.wait(0);
      }
      this.player.lookYaw = y0 + dyaw; this.player.lookPitch = pitch;
    } finally { this.player.lookLocked = wasLocked; }
  }

  // ------------------------------------------------------------------ portas e esconderijos
  useDoor(id: string, force = false): void {
    const d = this.level.world.doors.get(id);
    if (!d) return;
    if (d.boarded) return;
    if (d.locked && !force) {
      this.sfx('door_locked', d.world, 0.8);
      this.say('Trancada.', 1.6);
      return;
    }
    d.target = d.t > 0.5 ? 0 : 1;
    this.sfx(d.target > 0.5 ? 'door_open' : 'door_close', d.world, 0.8);
    this.player.emitNoise(d.target > 0.5 ? 2 : 3, 'door', d.world);
  }
  setDoor(id: string, open: boolean, locked?: boolean, instant = false): void {
    const d = this.level.world.doors.get(id);
    if (!d) return;
    d.target = open ? 1 : 0;
    if (locked !== undefined) d.locked = locked;
    if (instant) d.t = d.target;
  }

  hide(h: HideSpot): void {
    if (this.hidden || this.hideCooldown > 0) return;
    this.hidden = h;
    this.hideCooldown = 0.6;
    this.sfx('wardrobe_open', h.pos, 0.6);
    this.player.setFrozen(true);
    this.player.body.teleport(h.pos.x, h.pos.y, h.pos.z);
    this.player.lookYaw = h.yaw; this.player.lookPitch = -0.05;
    // olhos na altura do esconderijo (debaixo da cama 0,24 m; atrás do balcão 0,95 m) — sem isto a câmera ficava a 1,62 m,
    // atravessando o colchão / por cima do balcão
    this.player.eyeOverride = h.eye;
    this.player.setLight(false);
    this.player.emitNoise(1.5, 'hide', h.pos);
    this.hud.setPrompt('Sair', isTouch() ? '' : 'E');
  }
  unhide(): void {
    const h = this.hidden;
    if (!h || this.hideCooldown > 0) return;
    this.hidden = null;
    this.hideCooldown = 0.6;
    this.sfx('wardrobe_close', h.pos, 0.6);
    this.player.eyeOverride = null;
    this.player.body.teleport(h.exit.x, h.exit.y, h.exit.z);
    this.player.setFrozen(false);
    this.player.emitNoise(2, 'hide', h.pos);
  }

  // ------------------------------------------------------------------ checkpoints
  checkpoint(name: string): void {
    this.checkpointName = name;
    const p = this.player;
    writeSave({
      checkpoint: name,
      flags: { ...this.flags },
      inventory: [...this.inventory],
      battery: { charge: p.battery, spare: p.spareCells, has: p.hasFlashlight },
      notebook: this.hud.notebook,
      playTime: this.playTime,
    });
    this.hud.toast('…', 1.2);
  }

  private snapshot: { flags: Game['flags']; inv: string[]; battery: number; spare: number; notebook: NotebookEntry[] } | null = null;
  /** Salva o estado no começo do checkpoint (para restaurar após captura). */
  markCheckpointState(): void {
    this.snapshot = { flags: { ...this.flags }, inv: [...this.inventory], battery: this.player.battery, spare: this.player.spareCells, notebook: [...this.hud.notebook] };
  }

  /** Reinicia o checkpoint atual (após captura). */
  async restartCheckpoint(): Promise<void> {
    this.epoch++;
    for (const w of this.waiters) w.rej(new Cancelled());
    this.waiters = [];
    this.voice?.stop(0.2); this.voice = null;
    for (const [id, i] of this.interactables) if (i.owner === 'story') this.interactables.delete(id);
    this.triggers = this.triggers.filter((t) => t.owner === 'level');
    if (this.hidden) { this.hidden = null; this.player.setFrozen(false); }
    this.player.eyeOverride = null;
    if (this.snapshot) {
      this.flags = { ...this.snapshot.flags };
      this.inventory = new Set(this.snapshot.inv);
      this.player.battery = Math.max(this.snapshot.battery, 0.35);
      this.player.spareCells = this.snapshot.spare;
      this.hud.notebook = [...this.snapshot.notebook];
    }
    this.player.dead = false;
    this.player.setFrozen(false);
    this.player.lookLocked = false;
    this.player.moveScale = 1; this.player.canRun = true;
    this.input.resetToggles();
    this.creature.reset();
    this.player.resetAudio();
    this.restoreAmbs();
    this.fearTarget = 0;
    this.hud.clearSub();
    this.hud.bars(false);
    this.rc.post.blur.value = 0;
    void this.story.run(this.checkpointName, true);
  }

  /** Volta a ambiência-base ao normal depois de uma captura (os laços continuam vivos; só os ganhos mudam). */
  private restoreAmbs(): void {
    this.zoneDirty = true; // insetos, vento e sala são reaplicados pela zona no próximo quadro
    this.ambs.frogs?.setGain(0.3, 2);
    this.ambs.rain?.setGain(0.6, 2);
    this.ambs.room?.setGain(0.4, 2);
  }
  private zoneDirty = false;

  // ------------------------------------------------------------------ pausa
  pause(): void {
    if (this.paused || this.ended) return;
    this.paused = true;
    void this.audio.pauseAll();
    this.input.exitLock();
    const p = el('div', { id: 'pause', class: 'panel' });
    p.innerHTML = `<h2>Pausa</h2><div class="pgoal">${this.hud.goal ? `<b>${this.hud.goalTitle}</b><br>${this.hud.goal}` : ''}</div>
      <button data-a="resume">Continuar</button><button data-a="settings">Configurações</button>
      <button data-a="help">Controles</button><button data-a="restart">Recomeçar do último ponto</button><button data-a="quit">Voltar ao título</button>`;
    this.ui.appendChild(p);
    this.pauseEl = p;
    p.addEventListener('click', (e) => {
      const a = (e.target as HTMLElement).dataset.a;
      if (a === 'resume') this.resume();
      else if (a === 'settings') { p.classList.add('hidden'); openSettings(this.ui, () => p.classList.remove('hidden'), true); }
      else if (a === 'help') { p.classList.add('hidden'); openHelp(this.ui, () => p.classList.remove('hidden')); }
      else if (a === 'restart') confirmBox(this.ui, 'Voltar ao último ponto salvo?', () => { this.resume(); void this.capture('restart'); });
      else if (a === 'quit') confirmBox(this.ui, 'Voltar ao título? O progresso até o último ponto salvo fica guardado.', () => { this.destroy(); this.opts.onQuitToTitle(); });
    });
  }
  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.pauseEl?.remove(); this.pauseEl = null;
    void this.audio.resumeAll();
    this.last = performance.now();
    if (!isTouch()) this.input.requestLock();
  }
  private onLockChange = (): void => {
    if (!isTouch() && !document.pointerLockElement && !this.paused && !this.hud.overlayOpen && !this.ended && this.started) this.pause();
  };
  private onVisibility = (): void => { if (document.hidden && !this.paused && this.started) this.pause(); };
  private onResize = (): void => {
    this.rc.resize();
    this.player.camera.aspect = window.innerWidth / window.innerHeight;
    this.player.camera.updateProjectionMatrix();
    // celular virado em pé: o aviso #rotate (CSS) cobre a tela; pausa para a criatura não andar enquanto isso
    if (isTouch() && this.started && !this.paused && window.innerHeight > window.innerWidth && window.innerWidth <= 820) this.pause();
  };

  // ------------------------------------------------------------------ captura
  private capturing = false;
  /** Captura (ou reinício manual): escurece, som, volta ao checkpoint. */
  async capture(kind = 'creature'): Promise<void> {
    if (this.capturing) return;
    this.capturing = true;
    this.epoch++;
    for (const w of this.waiters) w.rej(new Cancelled());
    this.waiters = [];
    this.player.setFrozen(true);
    // a ambiência-base (insetos, sapos, vento, água, chuva, sala) só silencia: se fosse parada, as referências em
    // this.ambs ficariam mortas e a noite seguiria muda até o fim da sessão
    const keep = new Set<Handle>(Object.values(this.ambs));
    const silence = (): void => {
      // laços locais do roteiro (batimento, estática, respiração no forro, motor do carro...) morrem aqui; o
      // checkpoint recria o que precisar. Vale também para "Recomeçar do último ponto", que antes os deixava tocando.
      this.audio.stopAll(0.8, (h) => h !== this.music && !keep.has(h));
      for (const h of keep) h.setGain(0, 0.6);
    };
    if (kind !== 'restart') {
      this.vibrate([80, 40, 200], 1);
      this.sfx('cr_drop', this.player.headPos.add(new THREE.Vector3(0, 1.2, 0)), 1);
      this.rc.post.black.value = 0.85;
      await new Promise((r) => setTimeout(r, 450));
      silence();
      this.hud.sub('…', '', 2);
    } else silence();
    await this.hud.fade(1, 0.9);
    this.rc.post.black.value = 0;
    await new Promise((r) => setTimeout(r, 1400));
    await this.restartCheckpoint();
    this.capturing = false;
    await this.hud.fade(0, 1.6);
  }

  // ------------------------------------------------------------------ loop
  started = false;

  start(): void {
    this.started = true;
    this.input.touch?.show(true);
    this.ambs.insects = this.audio.play('amb_insects', { bus: 'amb', loop: true, fadeIn: 3, gain: 0.35 });
    this.ambs.frogs = this.audio.play('amb_frogs_far', { bus: 'amb', loop: true, fadeIn: 5, gain: 0.3 });
    this.ambs.wind = this.audio.play('amb_wind_low', { bus: 'amb', loop: true, fadeIn: 5, gain: 0.45 });
    this.ambs.water = this.audio.play('amb_water_lap', { bus: 'amb', loop: true, fadeIn: 5, gain: 0, pos: { x: 0, y: WATER_Y, z: 130 }, refDistance: 30 });
    const save = this.opts.save;
    if (save) {
      this.flags = { ...(save.flags as Game['flags']) };
      this.inventory = new Set(Array.isArray(save.inventory) ? save.inventory : []);
      const b = save.battery;
      if (b && typeof b === 'object') { this.player.battery = b.charge; this.player.spareCells = b.spare; this.player.hasFlashlight = b.has; }
      this.hud.notebook = Array.isArray(save.notebook) ? save.notebook : [];
      this.playTime = save.playTime ?? 0;
      this.checkpointName = save.checkpoint;
    }
    void this.story.run(this.checkpointName, !!save);
    if (!isTouch()) {
      this.input.requestLock();
      this.opts.canvas.addEventListener('click', this.onCanvasClick);
    }
    this.last = performance.now();
    this.opts.rc.renderer.setAnimationLoop(this.frame);
  }
  private overlayPrev = false;
  private onCanvasClick = (): void => { if (!this.paused && !this.hud.overlayOpen && !this.input.locked) this.input.requestLock(); };

  private frame = (): void => {
    const now = performance.now();
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.1) dt = 0.1;
    this.input.poll();
    // a tecla que fechou o leitor/caderno (E, J, Tab, Esc, Enter) já foi usada: não pode também interagir, reabrir o
    // caderno ou pausar neste quadro (antes J/Tab fechava e reabria o caderno, e E reabria a foto da família)
    const ov = this.hud.overlayOpen;
    if (this.overlayPrev && !ov) this.input.clearPressed();
    this.overlayPrev = ov;
    if (this.input.wasPressed('pause') && !ov) {
      // com Configurações/Controles/confirmação abertos sobre a pausa, a tecla não retoma por baixo deles
      if (this.paused) { if (!this.ui.querySelector('.panel[role="dialog"]')) this.resume(); } else this.pause();
    }
    if (!this.paused) this.tick(dt);
    this.input.endFrame();
    this.rc.render();
    if (settings().showFps && this.perfEl) {
      this.fpsAcc += dt; this.fpsN++;
      if (this.fpsAcc > 0.5) { this.perfEl.textContent = `${Math.round(this.fpsN / this.fpsAcc)} fps · ${this.rc.backend} · ${this.rc.quality}`; this.perfEl.style.display = 'block'; this.fpsAcc = 0; this.fpsN = 0; }
    } else if (this.perfEl) this.perfEl.style.display = 'none';
  };

  private tick(dt: number): void {
    this.t += dt;
    this.playTime += dt;
    const p = this.player;
    const overlay = this.hud.overlayOpen;
    this.input.enabled = !overlay && !this.inputBlocked;
    if (overlay || this.inputBlocked) { this.input.move.x = this.input.move.y = 0; this.input.look.x = this.input.look.y = 0; }
    // atalhos
    if (!overlay && this.input.wasPressed('notebook') && !this.inputBlocked) {
      this.input.exitLock();
      this.hud.openNotebook(() => { if (!isTouch()) this.input.requestLock(); });
    }
    if (this.hideCooldown > 0) this.hideCooldown -= dt;
    p.fear += (this.fear - p.fear) * Math.min(1, dt * 1.5);
    p.update(dt);
    // física em passo fixo
    this.acc += dt;
    let n = 0;
    while (this.acc >= 1 / 60 && n < 4) { this.ph.step(1 / 60); this.acc -= 1 / 60; n++; }
    if (n === 4) this.acc = 0;
    if (this.hidden) {
      const h = this.hidden;
      p.body.teleport(h.pos.x, h.pos.y, h.pos.z);
    }
    // portas
    for (const d of this.level.world.doors.values()) {
      if (Math.abs(d.t - d.target) > 0.001) {
        d.t += Math.sign(d.target - d.t) * Math.min(Math.abs(d.target - d.t), dt * 1.6);
        d.pivot.rotation.y = d.closedRot + (d.openRot - d.closedRot) * (d.t * d.t * (3 - 2 * d.t));
        this.ph.setGroupEnabled(d.group, d.t < 0.35);
      }
    }
    // zonas → reverb e ambiência
    const pos = p.pos;
    const z = this.level.world.zoneAt(tmpV.set(pos.x, pos.y + 0.9, pos.z));
    const zid = z?.id ?? '';
    if (zid !== this.zoneId || this.zoneDirty) {
      this.zoneDirty = false;
      this.zoneId = zid;
      this.zoneKind = z?.kind ?? '';
      this.indoor = !!z && z.kind !== 'area' && !!z.roofed;
      p.indoor = this.indoor;
      const rv: ReverbKind = !z ? 'outdoor' : z.kind === 'attic' ? 'attic' : z.house === 'church' ? 'hall' : z.roofed ? 'room' : 'outdoor';
      if (rv !== this.reverb) { this.reverb = rv; this.audio.setReverb(rv); }
      this.ambs.insects?.setGain(this.indoor ? 0.12 : 0.35, 1.2);
      this.ambs.wind?.setGain(this.indoor ? 0.18 : 0.45, 1.2);
      if (this.indoor && !this.ambs.room) this.ambs.room = this.audio.play('amb_room', { bus: 'amb', loop: true, fadeIn: 1.5, gain: 0.4 });
      if (!this.indoor && this.ambs.room) { this.ambs.room.stop(1.5); delete this.ambs.room; }
    }
    // água: volume por proximidade da margem sul
    const wd = Math.max(0, 110 - pos.z);
    this.ambs.water?.setGain(Math.max(0, 0.55 - wd / 90), 0.5);
    // triggers
    for (const t of [...this.triggers]) {
      let inside = false;
      if (t.zone) inside = t.zone === zid;
      else if (t.x !== undefined && t.z !== undefined) {
        inside = Math.hypot(pos.x - t.x, pos.z - t.z) < (t.r ?? 2) && (t.y === undefined || Math.abs(pos.y - t.y) < (t.dy ?? 2.5));
      }
      if (inside && !t.inside && (!t.cond || t.cond())) {
        t.inside = true;
        if (t.once !== false) this.triggers.splice(this.triggers.indexOf(t), 1);
        try { t.fn(); } catch (e) { if (!(e instanceof Cancelled)) console.error(e); }
      } else if (!inside) t.inside = false;
    }
    // interação
    this.updateInteract(dt);
    // criatura, mundo — com um documento ou o caderno aberto ela espera: a jogadora não pode reagir (entrada travada)
    // e seria pega lendo
    if (!overlay) this.creature.update(dt);
    this.level.update(dt, this.t, pos);
    // esperas do roteiro
    if (this.waiters.length) {
      const ready = this.waiters.filter((w) => w.epoch !== this.epoch || this.t >= w.at || (w.pred && safePred(w.pred)));
      if (ready.length) {
        this.waiters = this.waiters.filter((w) => !ready.includes(w));
        for (const w of ready) { if (w.epoch !== this.epoch) w.rej(new Cancelled()); else w.res(); }
      }
    }
    // luz da lua segue a jogadora (sombras estáveis em texel)
    const m = this.moon;
    const snap = 0.5;
    const cx = Math.round(pos.x / snap) * snap, cz = Math.round(pos.z / snap) * snap;
    m.position.set(cx + this.moonOff.x, pos.y + this.moonOff.y, cz + this.moonOff.z);
    m.target.position.set(cx, pos.y, cz);
    this.sky.position.set(pos.x, 0, pos.z);
    // água
    this.waterTex.offset.x = this.t * 0.004; this.waterTex.offset.y = this.t * 0.0025;
    // relâmpago
    if (this.lightningAuto && this.t > this.nextLightning) { this.lightning(0.6 + Math.random() * 0.5); this.nextLightning = this.t + 14 + Math.random() * 30; }
    // luz ambiente: base da noite (ou a do céu do roteiro), mais fraca sob telhado (o hemisfério não tem oclusão)
    this.hemiScale += ((this.indoor ? 0.5 : 1) - this.hemiScale) * Math.min(1, dt * 1.5);
    const hemiNow = (this.story?.hemiI ?? this.hemiBase) * this.hemiScale;
    // sem sombra da lua (qualidade baixa) o luar atravessa telhados e paredes: dentro de casa ele quase some
    this.moonK += ((this.indoor && !this.moon.castShadow ? 0.1 : 1) - this.moonK) * Math.min(1, dt * 1.5);
    this.moon.intensity = this.moonSkyI * this.moonK;
    if (this.flashT > 0) {
      this.flashT -= dt;
      const f = Math.max(0, this.flashT) / 0.35;
      const flick = f * (0.6 + 0.4 * Math.sin(this.t * 90));
      this.rc.post.flash.value = flick;
      this.hemi.intensity = hemiNow + flick * 3;
    } else {
      if (this.rc.post.flash.value !== 0) this.rc.post.flash.value = 0;
      this.hemi.intensity = hemiNow;
    }
    // pós-processo de medo
    this.fear += (this.fearTarget - this.fear) * Math.min(1, dt * 0.8);
    const post = this.rc.post;
    post.fear.value = this.fear * (settings().reduceScares ? 0.5 : 1);
    post.vignette.value = 0.32 + this.fear * 0.25 + (p.holding ? 0.15 : 0);
    post.aberration.value = 0.001 + this.fear * 0.004;
    post.exposure.value = 1.0 + settings().brightness * 0.6; // mesmo mapeamento de main.ts (brilho -1..1)
    this.hud.setBreath(p.holding, p.holdT / p.holdCap, this.fear);
    this.hud.update(dt);
    // ouvinte
    const hp = p.headPos;
    const fw = p.forward;
    this.audio.setListener(hp, fw, { x: 0, y: 1, z: 0 });
  }

  private updateInteract(dt: number): void {
    const inp = this.input;
    if (this.hidden) {
      if (inp.wasPressed('interact')) this.unhide();
      this.input.touch?.setInteractReady(true, 'Sair');
      return;
    }
    const head = this.player.headPos;
    const fwd = this.player.forward;
    let best: Interactable | null = null;
    let bestScore = -Infinity;
    if (!this.player.frozen && !this.inputBlocked) {
      for (const i of this.interactables.values()) {
        if (!i.enabled) continue;
        const reach = i.reach ?? 1.9;
        const dx = i.pos.x - head.x, dy = i.pos.y - head.y, dz = i.pos.z - head.z;
        const d = Math.hypot(dx, dy, dz);
        if (d > reach) continue;
        const dot = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / (d || 1);
        const need = d < 0.8 ? 0.55 : 0.86;
        if (dot < need) continue;
        const label = typeof i.label === 'function' ? i.label() : i.label;
        if (!label) continue;
        const score = dot * 2 - d * 0.3;
        if (score > bestScore) {
          // linha de visão
          const hit = this.ph.ray(head.x, head.y, head.z, dx / d, dy / d, dz / d, d, this.player.body.collider);
          if (hit && hit.toi < d - 0.35 && !(hit.tag?.door && i.id === 'door:' + hit.tag.door)) continue;
          best = i; bestScore = score;
        }
      }
    }
    if (best !== this.focusI) { this.focusI = best; this.holdT = 0; }
    if (best) {
      const label = (typeof best.label === 'function' ? best.label() : best.label) ?? '';
      if (best.hold) {
        if (inp.isHeld('interact')) {
          this.holdT += dt;
          this.hud.setPrompt(`${label} ${'•'.repeat(Math.min(5, Math.ceil((this.holdT / best.hold) * 5)))}`, isTouch() ? '' : 'segure E');
          if (this.holdT >= best.hold) { this.holdT = 0; const b = best; this.focusI = null; b.onUse(); }
        } else { this.holdT = 0; this.hud.setPrompt(label, isTouch() ? '' : 'segure E'); }
      } else {
        this.hud.setPrompt(label);
        if (inp.wasPressed('interact')) { const b = best; b.onUse(); }
      }
      this.input.touch?.setInteractReady(true, label);
    } else {
      this.hud.setPrompt(null);
      this.input.touch?.setInteractReady(false);
    }
  }

  destroy(): void {
    this.ended = true;
    this.opts.rc.renderer.setAnimationLoop(null);
    this.audio.stopAll(0.5);
    this.player.dispose();
    this.unsubs.forEach((u) => u());
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onLockChange);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.opts.canvas.removeEventListener('click', this.onCanvasClick);
  }

  /** Fim do jogo: créditos e volta ao título. */
  async finish(): Promise<void> {
    this.ended = true;
    this.input.exitLock();
    this.input.touch?.show(false);
    const c = el('div', { id: 'endcredits', class: 'panel' });
    c.innerHTML = `<h1>VAZANTE</h1><p>Obrigado por jogar.</p><p class="small">Feito só com recursos livres e gratuitos: bibliotecas MIT / Apache-2.0, fontes OFL e texturas, modelos e animações CC0. Lista completa em CREDITS.md.</p><button data-a="t">Voltar ao título</button>`;
    this.ui.appendChild(c);
    c.querySelector('button')!.addEventListener('click', () => { this.destroy(); this.opts.onQuitToTitle(); });
  }
}

function safePred(p: () => boolean): boolean { try { return p(); } catch { return false; } }

export async function startGame(opts: StartOpts): Promise<Game> {
  const g = new Game(opts);
  const bar = document.getElementById('boot-bar');
  await g.load((k) => { if (bar) bar.style.width = `${Math.round(k * 100)}%`; });
  opts.onLoaded();
  g.start();
  (window as unknown as { __game?: Game }).__game = g;
  return g;
}

/** Céu noturno equiretangular de 64×32 (só para o reflexo da água). */
function makeSkyEnv(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 32;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 0, 32);
  grd.addColorStop(0, '#04060b'); grd.addColorStop(0.38, '#121a28'); grd.addColorStop(0.5, '#334055');
  grd.addColorStop(0.52, '#141a22'); grd.addColorStop(1, '#07090c');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 32);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
