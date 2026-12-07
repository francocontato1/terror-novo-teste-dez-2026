// Jogadora (Marta) em primeira pessoa: movimento, agachar, inclinar, balanço, fôlego, lanterna, passos e ruído.
import * as THREE from 'three/webgpu';
import { PlayerBody, type Physics, type Surface } from './physics';
import type { Input } from '../core/input';
import type { AudioEngine, Handle } from '../core/audio';
import { settings } from '../core/settings';

export interface NoiseEvent { x: number; y: number; z: number; radius: number; kind: string; t: number }

export class Player {
  body: PlayerBody;
  yaw = new THREE.Object3D();
  pitch = new THREE.Object3D();
  roll = new THREE.Object3D();
  camera: THREE.PerspectiveCamera;
  hands = new THREE.Group();
  flashlight: THREE.SpotLight;
  flashTarget = new THREE.Object3D();
  flashModel: THREE.Group;
  /** mãos em primeira pessoa (hands.glb, carregadas depois); null = só a lanterna */
  handsModel: { root: THREE.Object3D; setBare(b: boolean): void } | null = null;
  lookYaw = 0;
  lookPitch = 0;
  private ph: Physics;
  private input: Input;
  private audio: AudioEngine;
  vel = new THREE.Vector2();
  speed = 0;
  crouch = 0; // 0..1 suavizado
  leanAmt = 0;
  bobT = 0;
  stepDist = 0;
  surface: Surface = 'mud';
  // estado
  frozen = false; // cutscene / paralisia
  lookLocked = false;
  moveScale = 1;
  canRun = true;
  // fôlego
  fear = 0; // 0..1, definido pelo jogo
  fatigue = 0;
  holding = false;
  holdT = 0;
  holdCap = 8;
  holdCooldown = 0;
  // 'none' no início: o primeiro quadro calcula 'calm' e liga o laço de respiração calma (antes ele só tocava
  // depois de a jogadora passar por 'fast' e voltar)
  breathState: 'calm' | 'fast' | 'panic' | 'hold' | 'none' = 'none';
  private breathHandle: Handle | null = null;
  private breathId = '';
  heart: Handle | null = null;
  // lanterna
  lightOn = false;
  hasFlashlight = true;
  battery = 1; // carga da pilha atual
  spareCells = 0;
  focus = 0;
  flickerT = 0;
  dead = false;
  weakTimer = 0; // luz fraca após bater
  forceLightOk = false; // beats roteirizados: bater sempre funciona
  private baseIntensity = 46;
  noises: NoiseEvent[] = [];
  time = 0;
  onNoise: ((n: NoiseEvent) => void) | null = null;
  headHeight = 1.62;
  /** altura dos olhos imposta (esconderijo: debaixo da cama, atrás do balcão); null = em pé/agachada */
  eyeOverride: number | null = null;
  indoor = false;
  lastSafePos = new THREE.Vector3();
  onFlashlightEmpty: (() => void) | null = null;

  constructor(ph: Physics, input: Input, audio: AudioEngine, x: number, y: number, z: number, aspect: number) {
    this.ph = ph; this.input = input; this.audio = audio;
    this.body = new PlayerBody(ph, x, y + 0.92, z);
    this.camera = new THREE.PerspectiveCamera(settings().fov, aspect, 0.05, 420);
    this.yaw.add(this.pitch);
    this.pitch.add(this.roll);
    this.roll.add(this.camera);
    this.camera.add(this.hands);
    // lanterna: modelo simples (cilindro) + spot
    this.flashModel = makeFlashlightModel();
    this.flashModel.position.set(0.17, -0.2, -0.36);
    this.hands.add(this.flashModel);
    this.flashlight = new THREE.SpotLight(0xfff1dc, 0, 32, 0.46, 0.55, 1.6);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(1024, 1024);
    this.flashlight.shadow.bias = -0.0002;
    this.flashlight.shadow.normalBias = 0.02;
    this.flashlight.shadow.camera.near = 0.15;
    // a luz nasce logo à frente da lente: dentro do corpo ela acendia a tampa traseira da cabeça (borrão branco na mão)
    this.flashlight.position.set(0.17, -0.19, -0.54);
    this.flashlight.target = this.flashTarget;
    this.flashTarget.position.set(0.03, -0.06, -6);
    this.flashlight.map = makeCookie();
    this.camera.add(this.flashlight, this.flashTarget);
    this.lastSafePos.set(x, y, z);
  }

  /** ponto do eixo do cabo da lanterna onde a mão direita fecha (espaço do grupo `hands`) */
  get gripPoint(): THREE.Vector3 { return this.flashModel.position.clone().add(new THREE.Vector3(0, 0, -0.025)); } // no recartilhado do corpo
  setHandsModel(h: { root: THREE.Object3D; setBare(b: boolean): void }): void {
    if (this.handsModel) this.hands.remove(this.handsModel.root);
    this.handsModel = h;
    this.hands.add(h.root);
  }

  setShadowRes(n: number): void { this.flashlight.shadow.mapSize.set(n, n); }

  get pos(): THREE.Vector3 { const p = this.body.pos; return new THREE.Vector3(p.x, this.body.feetY, p.z); }
  get headPos(): THREE.Vector3 { const v = new THREE.Vector3(); this.camera.getWorldPosition(v); return v; }
  get forward(): THREE.Vector3 { const v = new THREE.Vector3(); this.camera.getWorldDirection(v); return v; }

  teleport(x: number, feetY: number, z: number, yaw?: number, pitch = 0): void {
    this.body.teleport(x, feetY, z);
    if (yaw !== undefined) { this.lookYaw = yaw; this.lookPitch = pitch; }
    this.vel.set(0, 0);
    this.syncCamera(0);
  }

  emitNoise(radius: number, kind: string, at?: THREE.Vector3): void {
    const p = at ?? this.pos;
    const n = { x: p.x, y: p.y + 1, z: p.z, radius, kind, t: this.time };
    this.noises.push(n);
    if (this.noises.length > 32) this.noises.shift();
    this.onNoise?.(n);
  }

  update(dt: number): void {
    this.time += dt;
    const inp = this.input;
    // olhar
    if (!this.lookLocked) {
      this.lookYaw -= inp.look.x;
      this.lookPitch -= inp.look.y;
      this.lookPitch = Math.max(-1.45, Math.min(1.45, this.lookPitch));
    }
    // agachar
    const wantCrouch = inp.crouching;
    if (wantCrouch && this.body.half > this.body.crouchHalf) this.body.setCrouch(true);
    if (!wantCrouch && this.body.half < this.body.standHalf) {
      if (!this.body.setCrouch(false)) inp.crouching = true; // teto baixo: continua agachada
    }
    this.crouch += ((this.body.half < 0.5 ? 1 : 0) - this.crouch) * Math.min(1, dt * 8);
    // movimento
    let mx = this.frozen ? 0 : inp.move.x, my = this.frozen ? 0 : inp.move.y;
    const mag = Math.min(1, Math.hypot(mx, my));
    const running = inp.running && this.canRun && !this.holding && this.crouch < 0.5 && my > 0.2 && this.fatigue < 0.98;
    let target = (running ? 3.4 : 1.55) * (this.crouch > 0.5 ? 0.55 : 1) * this.moveScale;
    if (this.surface === 'mud') target *= 0.86;
    if (this.surface === 'water') target *= 0.75;
    if (this.holding) target *= 0.6;
    const sy = Math.sin(this.lookYaw), cy = Math.cos(this.lookYaw);
    const wx = (mx * cy - my * sy) * target * (mag > 0 ? 1 : 0), wz = (-mx * sy - my * cy) * target * (mag > 0 ? 1 : 0);
    const acc = mag > 0 ? 9 : 12;
    this.vel.x += (wx - this.vel.x) * Math.min(1, dt * acc);
    this.vel.y += (wz - this.vel.y) * Math.min(1, dt * acc);
    const before = this.body.pos;
    const after = this.body.move(this.vel.x * dt, this.vel.y * dt, dt);
    const moved = Math.hypot(after.x - before.x, after.z - before.z);
    this.speed = moved / Math.max(dt, 1e-4);
    // fadiga
    if (running && this.speed > 2) this.fatigue = Math.min(1, this.fatigue + dt / 9);
    else this.fatigue = Math.max(0, this.fatigue - dt / (this.holding ? 40 : 14));
    // superfície
    this.surface = this.ph.surfaceBelow(after.x, this.body.feetY + 0.3, after.z, this.body.collider);
    // passos
    if (this.body.grounded && this.speed > 0.3) {
      this.stepDist += moved;
      const stride = running ? 1.05 : this.crouch > 0.5 ? 0.55 : 0.72;
      if (this.stepDist > stride) { this.stepDist = 0; this.footstep(running); }
    }
    this.updateBreath(dt);
    this.updateFlashlight(dt);
    this.syncCamera(dt);
  }

  private footstep(running: boolean): void {
    const surf = this.surface;
    const id = surf === 'wood' ? 'step_wood' : surf === 'tile' || surf === 'stone' || surf === 'metal' ? 'step_tile' : surf === 'gravel' ? 'step_gravel' : surf === 'water' ? 'step_water' : 'step_mud';
    const crouched = this.crouch > 0.5;
    const g = (running ? 1 : crouched ? 0.35 : 0.7) * (surf === 'earth' ? 0.6 : 1);
    this.audio.playVar(id, { gain: g, rate: 0.92 + Math.random() * 0.16, reverb: 0.5 });
    // raio de ruído (SCARE_DESIGN §6.3)
    const base = surf === 'wood' ? (running ? 14 : crouched ? 2 : 6) : surf === 'tile' ? (running ? 11 : crouched ? 1.5 : 4.5) : surf === 'water' ? (running ? 12 : 5) : (running ? 8 : crouched ? 1 : 3);
    this.emitNoise(base, 'step');
    if (Math.random() < 0.08) this.audio.playVar('cloth', { gain: 0.25 });
  }

  private updateBreath(dt: number): void {
    const inp = this.input;
    this.holdCooldown = Math.max(0, this.holdCooldown - dt);
    this.holdCap = this.fatigue > 0.5 ? 5 : 8;
    const want = inp.breathHeld && !this.frozen;
    if (want && !this.holding && this.holdCooldown <= 0) {
      this.holding = true;
      this.holdT = 0;
      this.audio.play('breath_inhale_hold', { gain: 0.55 });
    }
    if (this.holding) {
      this.holdT += dt;
      if (!want) {
        this.holding = false;
        this.audio.play('breath_release_soft', { gain: 0.45 });
        this.emitNoise(1, 'breath_release');
        this.holdCooldown = 0.6;
      } else if (this.holdT >= this.holdCap) {
        this.holding = false;
        this.audio.play('breath_release_gasp', { gain: 0.9 });
        this.emitNoise(5, 'gasp');
        this.fatigue = Math.min(1, this.fatigue + 0.35);
        this.holdCooldown = 3;
        this.input.setBreathToggle(false);
        this.input.touch?.sync();
      }
    }
    const intensity = Math.max(this.fear, this.fatigue);
    const state: Player['breathState'] = this.holding ? 'hold' : intensity > 0.7 ? 'panic' : intensity > 0.35 ? 'fast' : 'calm';
    if (state !== this.breathState) {
      this.breathState = state;
      const id = state === 'panic' ? 'breath_panic' : state === 'fast' ? 'breath_fast' : state === 'calm' ? 'breath_calm' : '';
      if (id !== this.breathId) {
        this.breathHandle?.stop(state === 'hold' ? 0.08 : 0.6);
        this.breathHandle = id ? this.audio.play(id, { loop: true, gain: state === 'calm' ? 0.18 : state === 'fast' ? 0.32 : 0.45, fadeIn: 0.6, reverb: 0.15 }) : null;
        this.breathId = id;
      }
    }
    // respiração ofegante gera ruído contínuo (raio pequeno)
    if (!this.holding && Math.random() < dt * 1.2) {
      const r = state === 'panic' ? 3 : state === 'fast' ? 1.5 : 0.5;
      this.emitNoise(r, 'breath');
    }
  }

  setLight(on: boolean): void {
    if (!this.hasFlashlight) on = false;
    if (on === this.lightOn) return;
    this.lightOn = on;
    this.audio.play(on ? 'flash_on' : 'flash_off', { gain: 0.5, reverb: 0.2 });
  }

  private updateFlashlight(dt: number): void {
    const inp = this.input;
    if (inp.wasPressed('flashlight') && !this.frozen && this.hasFlashlight) {
      if (this.lightOn && (this.dead || this.battery < 0.03) ) {
        this.tapFlashlight();
      } else if (!this.lightOn && this.dead) {
        this.lightOn = true;
        this.tapFlashlight();
      } else this.setLight(!this.lightOn);
    }
    this.focus += ((inp.isHeld('focus') && this.lightOn ? 1 : 0) - this.focus) * Math.min(1, dt * 6);
    let intensity = 0;
    if (this.lightOn && this.hasFlashlight) {
      if (!this.dead) {
        this.battery -= (dt / 300) * (1 + this.focus);
        if (this.battery <= 0) {
          if (this.spareCells > 0) {
            this.spareCells--;
            this.battery = 1;
            this.audio.play('battery_insert', { gain: 0.6 });
          } else { this.battery = 0; this.dead = true; this.onFlashlightEmpty?.(); }
        }
      }
      let k = this.dead ? 0 : 1;
      if (this.weakTimer > 0) { this.weakTimer -= dt; k = Math.max(k, 0.25 + Math.random() * 0.05); }
      // pilha fraca: luz amarelada e falhando
      if (!this.dead && this.battery < 0.15) {
        k *= 0.55 + this.battery * 3;
        this.flickerT -= dt;
        if (this.flickerT <= 0) {
          this.flickerT = 0.05 + Math.random() * (this.battery < 0.06 ? 0.4 : 1.6);
          if (Math.random() < 0.35) { k *= 0.1; this.audio.play('flash_flicker', { gain: 0.2 }); }
        }
      }
      intensity = this.baseIntensity * k * (1 + this.focus * 0.9);
      this.flashlight.angle = 0.46 - this.focus * 0.2;
      this.flashlight.distance = 32 + this.focus * 14;
      const warm = this.battery < 0.15 ? 0xffd2a0 : 0xfff1dc;
      this.flashlight.color.setHex(warm);
    }
    this.flashlight.intensity = intensity;
  }

  /** Bater na lanterna: às vezes volta (sempre, em beats roteirizados). */
  tapFlashlight(): void {
    this.audio.play('flash_tap', { gain: 0.7 });
    this.input.vibrate(40, 0.3);
    if (this.forceLightOk || Math.random() < 0.45) {
      this.weakTimer = this.forceLightOk ? 40 : 6 + Math.random() * 8;
    }
  }

  addCell(): void {
    if (this.dead) { this.dead = false; this.battery = 1; this.audio.play('battery_insert', { gain: 0.6 }); }
    else this.spareCells++;
  }

  private syncCamera(dt: number): void {
    const p = this.body.pos;
    const eye = this.eyeOverride ?? THREE.MathUtils.lerp(1.62, 1.02, this.crouch);
    this.headHeight = eye;
    this.yaw.position.set(p.x, this.body.feetY + eye, p.z);
    this.yaw.rotation.y = this.lookYaw;
    this.pitch.rotation.x = this.lookPitch;
    // balanço da cabeça
    const moving = this.speed > 0.25 && this.body.grounded;
    const bobOn = settings().headBob;
    if (moving) this.bobT += dt * (this.speed > 2 ? 11.5 : 7.6);
    const amp = moving && bobOn ? Math.min(1, this.speed / 3) : 0;
    const by = Math.sin(this.bobT * 2) * 0.03 * amp;
    const bx = Math.sin(this.bobT) * 0.022 * amp;
    // respiração na câmera
    const br = this.holding ? 0 : Math.sin(this.time * (this.breathState === 'panic' ? 5 : this.breathState === 'fast' ? 3.2 : 1.6)) * (this.breathState === 'panic' ? 0.012 : 0.005);
    // inclinar (espiar) com colisão
    const leanTarget = this.frozen ? 0 : this.input.lean;
    let maxLean = 0.38;
    if (leanTarget !== 0) {
      const side = new THREE.Vector3(Math.cos(this.lookYaw), 0, -Math.sin(this.lookYaw)).multiplyScalar(Math.sign(leanTarget));
      const hit = this.ph.ray(p.x, this.body.feetY + eye, p.z, side.x, 0, side.z, 0.55, this.body.collider);
      if (hit) maxLean = Math.max(0, hit.toi - 0.18);
    }
    this.leanAmt += (leanTarget * maxLean - this.leanAmt) * Math.min(1, dt * 7);
    this.roll.position.set(this.leanAmt + bx, by + br, 0);
    this.roll.rotation.z = -this.leanAmt * 0.32 + Math.sin(this.bobT) * 0.004 * amp;
    // mãos/lanterna acompanham com atraso
    this.hands.position.set(Math.sin(this.bobT) * 0.008 * amp, Math.sin(this.bobT * 2) * 0.01 * amp + br * 0.5, 0);
    this.hands.rotation.x = -this.inputLookLag.y * 0.6;
    this.hands.rotation.y = -this.inputLookLag.x * 0.6;
    this.inputLookLag.x = THREE.MathUtils.lerp(this.inputLookLag.x, this.input.look.x, 0.3);
    this.inputLookLag.y = THREE.MathUtils.lerp(this.inputLookLag.y, this.input.look.y, 0.3);
    if (Math.abs(this.camera.fov - settings().fov) > 0.1) { this.camera.fov = settings().fov; this.camera.updateProjectionMatrix(); }
    this.yaw.updateMatrixWorld(true);
  }
  private inputLookLag = { x: 0, y: 0 };

  setFrozen(f: boolean): void {
    this.frozen = f;
    if (f) this.vel.set(0, 0);
  }

  /** Depois de um stopAll (captura/reinício): esquece o laço de respiração para recriá-lo no próximo quadro. */
  resetAudio(): void {
    this.breathHandle?.stop(0.3);
    this.breathHandle = null;
    this.breathId = '';
    this.breathState = 'none';
  }

  dispose(): void { this.breathHandle?.stop(0.3); this.heart?.stop(0.3); }
}

function makeFlashlightModel(): THREE.Group {
  const g = new THREE.Group();
  // sem mapa de ambiente, metal puro fica preto: alumínio anodizado fosco, pouco metálico, para pegar a luz da noite
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.5, metalness: 0.25 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.85 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0x8d9096, roughness: 0.3, metalness: 0.35 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 14), metal);
  body.rotation.x = Math.PI / 2;
  // com rotation.x = +90° o topo do cilindro (+Y) vai para +Z (para trás): a boca larga fica na frente
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.06, 16), metal);
  head.rotation.x = Math.PI / 2; head.position.z = -0.12;
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.027, 16), new THREE.MeshBasicMaterial({ color: 0xfff6e0 }));
  lens.position.z = -0.151; lens.rotation.y = Math.PI; lens.name = 'lens';
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 12), rubber);
  grip.rotation.x = Math.PI / 2; grip.position.z = 0.05;
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.0282, 0.0025, 6, 20), metal);
  bezel.position.z = -0.15;
  const knurl = new THREE.Mesh(new THREE.CylinderGeometry(0.0195, 0.0195, 0.05, 14), rubber);
  knurl.rotation.x = Math.PI / 2; knurl.position.z = -0.02;
  const button = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.014), chrome);
  button.position.set(0, 0.02, -0.055);
  g.add(body, head, lens, grip, bezel, knurl, button);
  g.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  return g;
}

/** Máscara de luz da lanterna (cookie): anel quente, centro levemente irregular, borda suja. */
function makeCookie(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.18, '#f2f2f2'); grd.addColorStop(0.3, '#c8c8c8');
  grd.addColorStop(0.42, '#e6e6e6'); grd.addColorStop(0.55, '#7a7a7a'); grd.addColorStop(0.8, '#262626'); grd.addColorStop(1, '#000000');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  // sujeira na lente
  g.globalAlpha = 0.18; g.fillStyle = '#000';
  for (let i = 0; i < 60; i++) { g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, Math.random() * 9, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
