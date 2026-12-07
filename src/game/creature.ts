// A Pisadeira de Desterro — corpo, locomoção, percepção, estados, Diretor de pressão e captura.
//
// Regras (docs/STORY.md §4, docs/SCARE_DESIGN.md §6):
//  1. Nunca pisa em terra/barro: só anda pelo grafo de superfícies elevadas (telhado, forro, sótão, poste,
//     fiação, cerca, árvore) de `g.level.world.graph`.
//  2. Escuta: passos, corrida, portas, arquejo; prender o fôlego torna a jogadora inaudível.
//  3. Só vê LUZ: o facho da lanterna perto dela, ou quem está iluminado; no escuro é cega.
//     No telhado o rosto fica para o céu: para ver, para, vira de costas e arqueia (telegrafado).
//  4. Só pega de cima: cai do forro/telhado/poste sobre quem está logo abaixo. No barro aberto, nunca.
//  5. Diante de santo aceso (oratório) ela para: não entra no raio.
// Corpo: o rig genérico de actors.ts (GLB ou substituto procedural) é posado por IK a cada quadro,
// com passos plantados um membro de cada vez (manca, cansada), cabeça dobrada para trás, cabelo e terço
// pendendo pela gravidade. Nada de alocação por quadro nos caminhos quentes.
import * as THREE from 'three/webgpu';
import type { Game } from './Game';
import { Cancelled } from './types';
import type { Handle } from '../core/audio';
import type { CNode } from '../world/buildings';
import { loadActor, type Actor, type Rig } from './actors';

export type CreaturePose = 'stand' | 'crouch' | 'hang' | 'ceiling' | 'perch' | 'lying';
export type CreatureState = 'hidden' | 'idle' | 'espreita' | 'busca' | 'perseguicao' | 'retirada' | 'scripted';
export type CreatureMode = 'off' | 'scripted' | 'systemic';
type Surf = CNode['s'];

interface Limb {
  arm: boolean;
  /** +1 esquerda, −1 direita */
  side: number;
  /** índice do rig (0 = esquerda, 1 = direita) */
  ri: number;
  plant: THREE.Vector3;
  from: THREE.Vector3;
  to: THREE.Vector3;
  cur: THREE.Vector3;
  ideal: THREE.Vector3;
  /** −1 = plantado; 0..1 = no ar */
  t: number;
  dur: number;
}

interface QuadParams { hipH: number; chestH: number; armF: number; armW: number; legB: number; legW: number; fold: number; arch: number }
const CROUCH: QuadParams = { hipH: 0.58, chestH: 0.47, armF: 0.34, armW: 0.31, legB: 0.12, legW: 0.25, fold: 2.78, arch: 0.05 };
const CEIL: QuadParams = { hipH: 0.5, chestH: 0.42, armF: 0.36, armW: 0.36, legB: 0.1, legW: 0.3, fold: 2.7, arch: 0.0 };
const LYING: QuadParams = { hipH: 0.19, chestH: 0.17, armF: 0.55, armW: 0.36, legB: 0.72, legW: 0.2, fold: 2.65, arch: 0.12 };

const Y_UP = new THREE.Vector3(0, 1, 0);
const GRAV = new THREE.Vector3(0, -1, 0);
// temporários (nunca guardar referência fora da função)
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _e = new THREE.Vector3();
const _hips = new THREE.Vector3();
const _chest = new THREE.Vector3();
const _spine = new THREE.Vector3();
const _belly = new THREE.Vector3();
const _L = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _hd = new THREE.Vector3();
const _hs = new THREE.Vector3();
const _tgt = new THREE.Vector3();

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const ALL = (_l: Limb) => true;
const LEGS = (l: Limb) => !l.arm;
const ARMS = (l: Limb) => l.arm;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const hdist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export class Creature {
  g: Game;
  mode: CreatureMode = 'off';
  state: CreatureState = 'hidden';
  /** contêiner na cena (identidade); o rig é posado em coordenadas de mundo */
  root = new THREE.Group();
  /** ponto de apoio atual (na superfície onde ela está) */
  pos = new THREE.Vector3(0, -80, 0);
  /** 0..1: quanto ela "sabe" da jogadora */
  awareness = 0;
  /** chamado quando ela pega a jogadora (padrão: captura e volta ao checkpoint) */
  onCatch: (() => void) | null;
  /** modo roteirizado: se o facho a acerta em cheio, ela congela e some no próximo piscar */
  vanishOnLight = true;
  /** chamado quando o facho a acerta em cheio no modo roteirizado (antes de sumir) */
  onLit: (() => void) | null = null;
  /** pose atual */
  pose: CreaturePose = 'crouch';
  /** posição de mundo da cabeça (som, visão) */
  headPos = new THREE.Vector3(0, -80, 0);
  actor: Actor | null = null;

  private rig: Rig | null = null;
  private k = 1;
  private surf: Surf = 'roof';
  private curNode = -1;
  private t = 0;
  // corpo
  private heading = new THREE.Vector3(0, 0, 1);
  private up = new THREE.Vector3(0, 1, 0);
  private hGoal = new THREE.Vector3(0, 0, 1);
  private lastFlat = new THREE.Vector3(0, 0, 1);
  private vel = new THREE.Vector3();
  private prevPos = new THREE.Vector3();
  private limbs: Limb[] = [];
  private snapLimbs = true;
  private stepSndT = 0;
  private breathPh = 0;
  private twist = 0;
  private twistGoal = 0;
  private twistStepT = 0;
  private twistPickT = 0;
  private lookBack = 0;
  private lookBackGoal = 0;
  private lookBackT = 0;
  private swing = 0;
  private poseT = 0;
  private ghostStepT = 0;
  private ghostLeft = false;
  private solveAcc = 0;
  private solveSkip = false;
  // rota
  private route: THREE.Vector3[] = [];
  private routeNode: number[] = [];
  private routeJump: boolean[] = [];
  private routeI = 0;
  private routeSpeed = 1;
  private routePose: CreaturePose | null = null;
  private routeDone = true;
  private routeTok = 0;
  private holdT = 0;
  private burst = 0;
  private burstLen = 3.5;
  private jumpWait = 0;
  // percepção / memória
  private lastNoiseT = 0;
  private lastKnown = new THREE.Vector3();
  private lastKnownT = -999;
  private suspectT = -999;
  private percAcc = 0;
  private hearMult = 1;
  // IA
  private aggression = 0.5;
  private houses: string[] | null = null;
  private waitT = 0;
  private stateT = 0;
  private chaseCooldown = 0;
  private espCooldown = 0;
  private lostT = 0;
  private safeT = 0;
  private watchT = 0;
  private dropT = -1;
  private searchT = 0;
  private retargetT = 0;
  private hideMemory = new Map<string, number>();
  private pressure = 30;
  private highT = 0;
  private lowT = 0;
  private ambT = 50;
  // espreita (roteirizada ou sistêmica)
  private stalk: { t: number; grace: number; dur: number; notHeld: number; lit: number; result: 'caught' | 'survived' | null; scripted: boolean; anchor: THREE.Vector3 } | null = null;
  private scriptBusy = false;
  // captura
  private catching = false;
  private catchT = 0;
  private catchFired = false;
  // modo roteirizado: luz
  private litT = 0;
  private freezeT = 0;
  private blinkT = 0;
  private blinkPrev = 0;
  // som
  private breathH: Handle | null = null;
  private breathHitchT = 0;
  private insectsMuted = false;
  private insectT = 0;
  private sndT = 0;
  private chaseMusic = false;
  private prevMusic: string | null = null;
  private fearOwned = false;
  private fearBase = 0;
  private lastFearW = -1;
  private distP = 999;
  private eye = new THREE.Vector3();
  private feet = new THREE.Vector3();
  private fwd = new THREE.Vector3();
  private firstFrame = true;
  // grafo (pré-alocados para o A*)
  private gScore: Float32Array = new Float32Array(0);
  private fScore: Float32Array = new Float32Array(0);
  private cameFrom: Int32Array = new Int32Array(0);
  private closed: Uint8Array = new Uint8Array(0);
  private blocked: Uint8Array = new Uint8Array(0);
  private perchNodes: CNode[] = [];

  private readonly defaultCatch: () => void;

  constructor(g: Game) {
    this.g = g;
    this.defaultCatch = () => void g.capture('creature');
    this.onCatch = this.defaultCatch;
    this.root.name = 'pisadeira';
    for (let i = 0; i < 4; i++) {
      const arm = i < 2;
      const side = i % 2 === 0 ? 1 : -1;
      this.limbs.push({ arm, side, ri: side > 0 ? 0 : 1, plant: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), cur: new THREE.Vector3(), ideal: new THREE.Vector3(), t: -1, dur: 0.3 });
    }
  }

  // ================================================================== carga
  async load(): Promise<void> {
    this.actor = await loadActor('creature', this.g.opts.base);
    this.rig = this.actor.rig;
    this.root.add(this.actor.root);
    this.actor.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; }
    });
    if (this.rig) this.k = THREE.MathUtils.clamp(this.rig.height / 2.0, 0.6, 1.6);
    this.g.scene.add(this.root);
    // visível (bem abaixo do chão) para a pré-compilação de shaders; escondida no primeiro quadro
    this.pos.set(0, -80, 0);
    this.snapLimbs = true;
    this.solve(0);
    this.root.visible = true;
    this.firstFrame = true;
  }

  private ensureGraph(): void {
    const n = this.g.level?.world?.graph?.nodes.length ?? 0;
    if (this.gScore.length !== n) {
      this.gScore = new Float32Array(n);
      this.fScore = new Float32Array(n);
      this.cameFrom = new Int32Array(n);
      this.closed = new Uint8Array(n);
      this.blocked = new Uint8Array(n);
      this.perchNodes = this.g.level.world.graph.nodes.filter((x) => x.s === 'pole' || x.s === 'tree');
    }
  }

  // ================================================================== API do roteiro
  /** Coloca a criatura num ponto, numa pose, opcionalmente virada para `faceTo`. Cancela movimento. */
  place(p: THREE.Vector3, pose: CreaturePose, faceTo?: THREE.Vector3): void {
    if (this.mode === 'off') this.mode = 'scripted';
    this.cancelRoute();
    this.pos.copy(p);
    this.prevPos.copy(p);
    this.vel.set(0, 0, 0);
    this.pose = pose;
    this.poseT = 0;
    const nd = this.nodeNear(p, 1.2);
    this.curNode = nd ? nd.id : -1;
    this.surf = nd ? nd.s : pose === 'ceiling' ? 'ceiling' : pose === 'hang' ? 'wire' : pose === 'perch' ? 'pole' : p.y > 2.2 ? 'roof' : 'floor';
    if (faceTo) {
      _a.set(faceTo.x - p.x, 0, faceTo.z - p.z);
      if (_a.lengthSq() > 1e-4) { _a.normalize(); this.heading.copy(_a); this.hGoal.copy(_a); this.lastFlat.copy(_a); }
    }
    this.up.copy(pose === 'ceiling' ? GRAV : Y_UP);
    this.lookBack = this.lookBackGoal = 0;
    this.litT = 0; this.freezeT = 0;
    this.snapLimbs = true;
    this.root.visible = true;
    if (this.mode === 'scripted') this.state = 'scripted';
    else if (this.state === 'hidden') this.setState('idle');
  }

  /** Some (sem som). Movimentos pendentes resolvem. */
  hide(): void {
    this.cancelRoute();
    this.root.visible = false;
    this.state = 'hidden';
    this.stopBreath(0.6);
    this.litT = 0; this.freezeT = 0;
  }

  /**
   * Anda pelos pontos dados (sem verificar o grafo: o roteiro é responsável), na pose dada.
   * Resolve ao chegar (ou se outra ordem a interromper); rejeita com Cancelled se o checkpoint reiniciar.
   */
  async moveTo(path: THREE.Vector3[], speed = 1.1, pose?: CreaturePose): Promise<void> {
    if (!path.length) return;
    if (this.mode === 'off') this.mode = 'scripted';
    if (this.mode === 'scripted') this.state = 'scripted';
    if (!this.root.visible) { this.root.visible = true; this.snapLimbs = true; }
    const tok = this.startRoute(path.map((p) => p.clone()), path.map(() => -1), path.map(() => false), speed, pose ?? (this.pose === 'perch' ? 'crouch' : this.pose));
    if (pose) { this.pose = pose; }
    await this.g.until(() => this.routeTok !== tok || this.routeDone);
  }

  /** Som posicional na cabeça dela (com oclusão quando há telhado/forro entre ela e a jogadora). */
  playSound(id: string, gain = 1): void { this.snd(id, gain); }

  /** Liga/desliga a IA sistêmica (Ato 2 depois do Susto 3). */
  setSystemic(on: boolean, o: { aggression?: number; houses?: string[] } = {}): void {
    if (o.aggression !== undefined) this.aggression = clamp01(o.aggression);
    if (o.houses !== undefined) this.houses = o.houses.length ? [...o.houses] : null;
    this.hearMult = 0.85 + this.aggression * 0.3;
    if (on) {
      if (this.mode === 'systemic') return;
      this.mode = 'systemic';
      this.ensureGraph();
      this.lastNoiseT = this.g.player.time;
      this.pressure = 30; this.highT = 0; this.lowT = 0; this.ambT = rand(30, 60);
      this.chaseCooldown = 0; this.espCooldown = 0;
      if (this.state === 'hidden' || this.state === 'scripted' || !this.root.visible) {
        this.state = 'hidden';
        this.spawnFar();
      } else this.setState('idle');
    } else {
      if (this.mode !== 'systemic') return;
      this.mode = 'scripted';
      this.cancelRoute();
      this.stopChaseMusic();
      this.dropT = -1;
      this.state = this.root.visible ? 'scripted' : 'hidden';
    }
  }

  /**
   * Roteiro: liga a IA sistêmica já em Perseguição (ou Busca), partindo do nó do grafo mais próximo de `from`
   * (ex.: Susto 3 — ela se derrama do forro acima da porta e a perseguição começa dali).
   */
  huntFrom(from: THREE.Vector3, chase = true): void {
    this.setSystemic(true);
    this.ensureGraph();
    this.refreshBlocked();
    const n = this.nearestAllowedNode(from, true) ?? this.nodeNear(from, 8);
    if (n) {
      this.cancelRoute();
      this.pos.copy(n.p); this.prevPos.copy(n.p);
      this.curNode = n.id; this.surf = n.s;
      this.pose = this.restPose(n.s);
      this.up.copy(Y_UP);
      this.snapLimbs = true;
      this.root.visible = true;
    }
    this.readPlayer();
    this.lastKnown.copy(this.feet);
    this.lastKnownT = this.t;
    this.awareness = 1;
    this.chaseCooldown = 0;
    this.espCooldown = 0;
    if (chase) this.setState('perseguicao');
    else { this.setState('busca'); this.goToward(this.lastKnown, 1.35); }
  }

  /** A jogadora está fora de alcance dela agora? (oratório aceso, barro aberto, chão de terra) */
  isPlayerSafe(): boolean {
    const g = this.g;
    this.ensureGraph();
    this.readPlayer();
    const f = this.feet;
    for (const o of g.level.oratorios) if (o.lit && hdist(o.candle, f) < o.radius) return true;
    const s = g.player.surface;
    if (!g.indoor) {
      if (s === 'mud' || s === 'earth' || s === 'water') {
        // exceção: logo abaixo de um poste/árvore, ela pode cair de cima
        for (const n of this.perchNodes) if (hdist(n.p, f) < 1.2 && n.p.y - f.y > 1.2 && n.p.y - f.y < 7) return false;
        return true;
      }
      return false;
    }
    return s === 'earth';
  }

  /**
   * Espreita roteirizada: ela fica logo acima da jogadora (forro/telhado) por `secs`.
   * Sobrevive quem prende o fôlego, apaga a luz e não se mexe. Ela nunca fica mais que (fôlego máximo − 1 s)
   * enquanto a jogadora prende o ar. Soltar o ar (arquejo), correr, andar em piso que range, luz → pega.
   */
  async stalkAbove(secs: number): Promise<'survived' | 'caught'> {
    const g = this.g;
    const epoch = g.epoch;
    if (this.mode === 'off') this.mode = 'scripted';
    this.scriptBusy = true;
    this.cancelRoute();
    this.readPlayer();
    const f = this.feet;
    // nó acima da jogadora (forro, sótão, telhado); se não houver, só som "dentro do forro"
    this.ensureGraph();
    let best: CNode | null = null, bd = 3.2;
    for (const n of g.level.world.graph.nodes) {
      if (n.s !== 'ceiling' && n.s !== 'attic' && n.s !== 'roof') continue;
      const dy = n.p.y - f.y;
      if (dy < 1.4 || dy > 7) continue;
      const d = hdist(n.p, f);
      if (d < bd) { bd = d; best = n; }
    }
    const anchor = best ? best.p.clone() : new THREE.Vector3(f.x, f.y + 2.9, f.z);
    // chega mancando por cima (passos se aproximando) — 1,6 s
    _a.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    if (_a.lengthSq() < 1e-4) _a.set(1, 0, 0);
    const dir = _a.normalize().clone();
    const start = anchor.clone().addScaledVector(dir, 2.8);
    this.pos.copy(start); this.prevPos.copy(start);
    this.pose = 'crouch';
    this.surf = best ? best.s : 'ceiling';
    this.curNode = best ? best.id : -1;
    this.snapLimbs = true;
    this.root.visible = !!best;
    this.state = 'espreita';
    this.startRoute([anchor.clone()], [best ? best.id : -1], [false], 1.75, 'crouch');
    try {
      await g.until(() => this.routeDone, 3);
      g.alive(epoch);
      this.beginStalk(secs, true, anchor);
      await g.until(() => this.stalk === null || this.stalk.result !== null);
      g.alive(epoch);
      const res = this.stalk?.result ?? 'survived';
      this.stalk = null;
      if (res === 'caught') {
        this.beginCatch();
        await g.until(() => this.catchFired || !this.catching);
        if (g.epoch !== epoch) throw new Cancelled();
        return 'caught';
      }
      // fim telegrafado: o terço estala e o passo manco se afasta
      this.snd('cr_terco', 0.7);
      this.startRoute([anchor.clone().addScaledVector(dir, -3.2)], [-1], [false], 1.2, 'crouch');
      await g.until(() => this.routeDone, 3.5);
      g.alive(epoch);
      if (this.mode === 'systemic') this.setState('retirada'); else this.hide();
      return 'survived';
    } finally {
      this.scriptBusy = false;
      this.stalk = null;
    }
  }

  /** Reinício de checkpoint: tudo volta ao estado inicial (desligada, escondida). */
  reset(): void {
    this.cancelRoute();
    this.mode = 'off';
    this.state = 'hidden';
    this.root.visible = false;
    this.awareness = 0;
    this.stalk = null;
    this.scriptBusy = false;
    this.catching = false; this.catchFired = false;
    this.dropT = -1;
    this.litT = 0; this.freezeT = 0;
    if (this.blinkT > 0) { this.g.rc.post.black.value = this.blinkPrev; this.blinkT = 0; }
    this.stopBreath(0.3);
    // a trilha da perseguição não sobrevive ao reinício (antes ficava tocando e virava a "anterior" da próxima)
    if (this.chaseMusic) { this.chaseMusic = false; this.g.setMusic(this.prevMusic, 2); this.prevMusic = null; }
    this.setInsects(false);
    this.vanishOnLight = true;
    this.onLit = null;
    this.onCatch = this.defaultCatch;
    this.houses = null;
    this.aggression = 0.5;
    this.hideMemory.clear();
    this.lastKnownT = this.suspectT = -999;
    this.lastNoiseT = this.g.player?.time ?? 0;
    this.pos.set(0, -80, 0);
    this.fearOwned = false;
    this.lastFearW = -1;
  }

  // ================================================================== laço
  update(dt: number): void {
    const g = this.g;
    if (this.firstFrame) {
      this.firstFrame = false;
      if (this.state === 'hidden') this.root.visible = false;
    }
    this.t += dt;
    if (this.blinkT > 0) {
      this.blinkT -= dt;
      if (this.blinkT <= 0) g.rc.post.black.value = this.blinkPrev;
    }
    const active = this.mode === 'systemic' || this.state !== 'hidden' || this.catching || this.stalk !== null;
    if (!active) {
      if (this.insectsMuted) this.setInsects(false);
      if (this.breathH) this.stopBreath(1);
      this.releaseFear();
      return;
    }
    this.readPlayer();
    this.distP = this.pos.distanceTo(this.feet);
    if (this.catching) { this.updateCatch(dt); }
    else {
      if (this.stalk) this.updateStalk(dt);
      if (this.mode === 'systemic' && !this.scriptBusy && !this.stalk) this.brain(dt);
      else if (this.mode !== 'systemic') this.scriptedLight(dt);
    }
    this.moveAlong(dt);
    this.animate(dt);
    this.sounds(dt);
    this.updateFear();
  }

  // ================================================================== jogadora
  private readPlayer(): void {
    const p = this.g.player;
    p.camera.getWorldPosition(this.eye);
    const b = p.body.pos;
    this.feet.set(b.x, p.body.feetY, b.z);
    p.camera.getWorldDirection(this.fwd);
  }

  private flashOn(): boolean {
    const p = this.g.player;
    return p.lightOn && p.hasFlashlight && p.flashlight.intensity > 1;
  }

  /** A jogadora está olhando para o ponto (dentro do campo de visão aproximado)? */
  private inView(p: THREE.Vector3, maxD = 60): boolean {
    _a.subVectors(p, this.eye);
    const d = _a.length();
    if (d > maxD) return false;
    if (d < 0.5) return true;
    return _a.dot(this.fwd) / d > 0.55;
  }

  /** Linha de visão entre o olho da jogadora e um ponto (tolerância perto do alvo: forro/telha fina conta como fresta). */
  private los(p: THREE.Vector3, tol = 0.8): boolean {
    _a.subVectors(p, this.eye);
    const d = _a.length();
    if (d < 0.3) return true;
    _a.divideScalar(d);
    const hit = this.g.ph.ray(this.eye.x, this.eye.y, this.eye.z, _a.x, _a.y, _a.z, d, this.g.player.body.collider);
    return !hit || hit.toi > d - tol;
  }

  // ================================================================== rota
  private startRoute(pts: THREE.Vector3[], nodes: number[], jumps: boolean[], speed: number, pose: CreaturePose | null): number {
    this.route = pts;
    this.routeNode = nodes;
    this.routeJump = jumps;
    this.routeI = 0;
    this.routeSpeed = speed;
    this.routePose = pose;
    this.routeDone = pts.length === 0;
    this.holdT = 0;
    this.burst = 0;
    this.jumpWait = 0;
    return ++this.routeTok;
  }
  private cancelRoute(): void {
    this.routeTok++;
    this.routeDone = true;
    this.route = [];
    this.holdT = 0;
  }

  private moveAlong(dt: number): void {
    this.prevPos.copy(this.pos);
    if (this.routeDone || this.freezeT > 0) { this.vel.multiplyScalar(Math.max(0, 1 - dt * 8)); return; }
    if (this.holdT > 0) { this.holdT -= dt; this.vel.multiplyScalar(Math.max(0, 1 - dt * 10)); return; }
    // salto sem aresta (grafo desconexo): só quando ninguém está olhando
    if (this.routeJump[this.routeI]) {
      const tgt = this.route[this.routeI];
      this.jumpWait += dt;
      const unseen = (!this.inView(this.pos, 40) || !this.root.visible) && !this.inView(tgt, 40);
      if (unseen || (this.jumpWait > 8 && this.distP > 18)) {
        this.pos.copy(tgt);
        this.prevPos.copy(tgt);
        this.snapLimbs = true;
        this.arrive(this.routeI);
        this.routeI++;
        this.jumpWait = 0;
        if (this.routeI >= this.route.length) this.routeDone = true;
      }
      return;
    }
    // ritmo manco: nunca contínuo; no sistêmico, rajadas e paradas para escutar
    const sys = this.mode === 'systemic';
    const ph = this.t * (2.2 + this.routeSpeed * 1.4);
    let mod = 1 + 0.32 * Math.sin(ph) + 0.12 * Math.sin(ph * 2.7 + 1.3);
    if (sys && this.state === 'idle') mod *= 0.75 + 0.25 * Math.sin(this.t * 0.9);
    let remaining = this.routeSpeed * Math.max(0.15, mod) * dt;
    const moved0 = remaining;
    while (remaining > 1e-5 && this.routeI < this.route.length) {
      if (this.routeJump[this.routeI]) break;
      const target = this.route[this.routeI];
      const d = this.pos.distanceTo(target);
      if (d <= remaining) {
        this.pos.copy(target);
        remaining -= d;
        this.arrive(this.routeI);
        this.routeI++;
        if (this.holdT > 0) break;
      } else {
        _a.subVectors(target, this.pos).multiplyScalar(remaining / d);
        this.pos.add(_a);
        remaining = 0;
      }
    }
    if (this.routeI >= this.route.length) this.routeDone = true;
    else {
      _a.subVectors(this.route[this.routeI], this.pos);
      if (_a.lengthSq() > 1e-6) this.hGoal.copy(_a).normalize();
    }
    // perseguição: rajadas de 3–4 m e paradas curtas para escutar
    if (sys && this.state === 'perseguicao') {
      this.burst += moved0 - remaining;
      if (this.burst > this.burstLen) { this.burst = 0; this.burstLen = rand(3, 4.2); this.holdT = rand(0.25, 0.6); }
    }
    this.vel.subVectors(this.pos, this.prevPos).divideScalar(Math.max(dt, 1e-4));
  }

  private arrive(i: number): void {
    const id = this.routeNode[i];
    if (id !== undefined && id >= 0) {
      const n = this.g.level.world.graph.nodes[id];
      this.curNode = id;
      if (n) {
        const prev = this.surf;
        this.surf = n.s;
        if (prev !== n.s && (n.s === 'wire' || prev === 'wire')) this.snapLimbs = true;
      }
      // oratório aceso adiante: ela para na beira
      if (this.mode === 'systemic' && i + 1 < this.routeNode.length) {
        const nx = this.routeNode[i + 1];
        if (nx >= 0 && this.nodeBlocked(nx)) { this.routeDone = true; this.routeI = this.route.length; this.onBlockedByLight(); }
      }
      // pausas imprevisíveis na patrulha
      if (this.mode === 'systemic' && (this.state === 'idle' || this.state === 'busca') && Math.random() < (this.state === 'idle' ? 0.3 : 0.1)) {
        this.holdT = this.state === 'idle' ? rand(0.5, 4) : rand(0.5, 1.6);
        this.twistGoal = rand(-1.3, 1.3);
      }
    } else this.curNode = -1;
  }

  // ================================================================== grafo
  private nodeNear(p: THREE.Vector3, r: number): CNode | null {
    const nodes = this.g.level?.world?.graph?.nodes;
    if (!nodes) return null;
    let best: CNode | null = null, bd = r * r;
    for (const n of nodes) {
      const d = n.p.distanceToSquared(p);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  private nodeBlocked(id: number): boolean {
    const n = this.g.level.world.graph.nodes[id];
    if (!n) return false;
    for (const o of this.g.level.oratorios) if (o.lit && hdist(o.candle, n.p) < o.radius) return true;
    return false;
  }

  private allowed(n: CNode): boolean {
    if (n.s === 'wall') return false;
    if (!this.houses) return true;
    return !n.house || this.houses.includes(n.house);
  }

  private refreshBlocked(): void {
    const nodes = this.g.level.world.graph.nodes;
    const ors = this.g.level.oratorios;
    for (let i = 0; i < nodes.length; i++) {
      let b = 0;
      for (const o of ors) if (o.lit && hdist(o.candle, nodes[i].p) < o.radius) { b = 1; break; }
      this.blocked[i] = b;
    }
  }

  /** A* no grafo de superfícies; devolve ids (sem o início) ou null. */
  private findPath(from: number, to: number): number[] | null {
    const gr = this.g.level.world.graph;
    const nodes = gr.nodes;
    const N = nodes.length;
    if (from < 0 || to < 0 || from >= N || to >= N) return null;
    if (from === to) return [];
    this.gScore.fill(Infinity); this.fScore.fill(Infinity); this.cameFrom.fill(-1); this.closed.fill(0);
    const open: number[] = [from];
    this.gScore[from] = 0;
    this.fScore[from] = nodes[from].p.distanceTo(nodes[to].p);
    let guard = 0;
    while (open.length && guard++ < 6000) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (this.fScore[open[i]] < this.fScore[open[bi]]) bi = i;
      const cur = open[bi];
      open[bi] = open[open.length - 1]; open.pop();
      if (cur === to) {
        const out: number[] = [];
        let c = to;
        while (c !== from && c >= 0) { out.push(c); c = this.cameFrom[c]; }
        return out.reverse();
      }
      this.closed[cur] = 1;
      const ed = gr.edges.get(cur);
      if (!ed) continue;
      for (const nb of ed) {
        if (this.closed[nb] || (this.blocked[nb] && nb !== to)) continue;
        const nn = nodes[nb];
        if (nn.s === 'wall' && nb !== to) { /* paredes só como passagem curta */ }
        const w = nodes[cur].p.distanceTo(nn.p) * (nn.s === 'wire' ? 1.25 : 1);
        const gs = this.gScore[cur] + w;
        if (gs < this.gScore[nb]) {
          this.cameFrom[nb] = cur;
          this.gScore[nb] = gs;
          this.fScore[nb] = gs + nn.p.distanceTo(nodes[to].p);
          if (!open.includes(nb)) open.push(nb);
        }
      }
    }
    return null;
  }

  /** Vai até um nó pelo grafo (ou, se desconexo, some e reaparece lá sem ser vista). */
  private routeToNode(to: number, speed: number): boolean {
    const nodes = this.g.level.world.graph.nodes;
    if (to < 0 || !nodes[to]) return false;
    this.refreshBlocked();
    let from = this.curNode;
    const pts: THREE.Vector3[] = [], ids: number[] = [], jumps: boolean[] = [];
    if (from < 0 || nodes[from].p.distanceTo(this.pos) > 0.6) {
      const nn = this.nodeNear(this.pos, 50);
      if (nn) {
        from = nn.id;
        pts.push(nn.p.clone()); ids.push(nn.id); jumps.push(nn.p.distanceTo(this.pos) > 4);
      }
    }
    const path = from >= 0 ? this.findPath(from, to) : null;
    if (path) for (const id of path) { pts.push(nodes[id].p.clone()); ids.push(id); jumps.push(false); }
    else { pts.push(nodes[to].p.clone()); ids.push(to); jumps.push(true); }
    this.startRoute(pts, ids, jumps, speed, null);
    return true;
  }

  private nearestAllowedNode(p: THREE.Vector3, preferAbove: boolean, maxH = Infinity): CNode | null {
    const nodes = this.g.level.world.graph.nodes;
    let best: CNode | null = null, bs = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (this.blocked[i] || !this.allowed(n)) continue;
      const h = hdist(n.p, p);
      if (h > maxH) continue;
      let s = h + Math.abs(n.p.y - p.y) * 0.3;
      if (preferAbove && n.p.y < p.y + 1) s += 6;
      if (s < bs) { bs = s; best = n; }
    }
    return best;
  }

  private pickNode(minD: number, maxD: number, awayFromView: boolean): CNode | null {
    const nodes = this.g.level.world.graph.nodes;
    const f = this.feet;
    let cands: CNode[] = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (this.blocked[i] || !this.allowed(n) || n.s === 'wall' || n.s === 'floor') continue;
      const d = hdist(n.p, f);
      if (d < minD || d > maxD) continue;
      if (awayFromView && this.inView(n.p, 80)) continue;
      cands.push(n);
    }
    if (!cands.length && awayFromView) return this.pickNode(minD, maxD, false);
    if (!cands.length) {
      cands = nodes.filter((n, i) => !this.blocked[i] && this.allowed(n) && n.s !== 'wall');
      if (!cands.length) return null;
    }
    return cands[Math.floor(Math.random() * cands.length)];
  }

  private spawnFar(): void {
    const nodes = this.g.level.world.graph.nodes;
    if (!nodes.length) { this.state = 'hidden'; this.root.visible = false; return; }
    this.refreshBlocked();
    const n = this.pickNode(25, 70, true) ?? this.pickNode(10, 200, true);
    if (!n) { this.state = 'hidden'; return; }
    this.pos.copy(n.p); this.prevPos.copy(n.p);
    this.curNode = n.id; this.surf = n.s;
    this.pose = this.restPose(n.s);
    this.up.copy(Y_UP);
    this.snapLimbs = true;
    this.root.visible = true;
    this.setState('idle');
    this.waitT = rand(4, 10);
  }

  // ================================================================== percepção
  /** Processa os ruídos novos; devolve a maior força ouvida (0 = nada). */
  private listen(): { s: number; kind: string } {
    const p = this.g.player;
    let best = 0, kind = '';
    const through = this.g.indoor && this.surf !== 'floor';
    _e.set(this.pos.x, this.pos.y + 0.35, this.pos.z);
    for (const n of p.noises) {
      if (n.t <= this.lastNoiseT) continue;
      const r = n.radius * (through ? 0.5 : 1) * this.hearMult;
      const d = Math.hypot(n.x - _e.x, n.y - _e.y, n.z - _e.z);
      const vib = n.kind === 'step' && d < 2.5;
      if (d > r && !vib) continue;
      let s = 0.35;
      if (n.kind === 'step') s = n.radius >= 8 ? 0.55 : 0.3;
      else if (n.kind === 'door') s = 0.45;
      else if (n.kind === 'gasp') s = 0.7;
      else if (n.kind === 'hide') s = 0.4;
      else if (n.kind === 'breath') s = 0.15;
      else if (n.kind === 'breath_release') s = 0.1;
      if (s > best) { best = s; kind = n.kind; this.lastKnown.set(n.x, n.y - 1, n.z); }
    }
    if (p.noises.length) this.lastNoiseT = Math.max(this.lastNoiseT, p.noises[p.noises.length - 1].t);
    return { s: best, kind };
  }

  /** Para onde o rosto dela aponta permite ver a jogadora? */
  private viewOk(): boolean {
    const s = this.surf;
    if (this.pose === 'ceiling') return true;
    if (s === 'ceiling' || s === 'attic') return true; // no forro o rosto pende para baixo (frestas)
    if (s === 'floor') return false; // embaixo ela é cega
    return this.lookBack > 0.8; // telhado, poste, fio, cerca, árvore: precisa virar de costas e arquear
  }

  /** Ela vê luz agora? Marca suspeita (para virar e olhar) quando a luz está ali mas o rosto não. */
  private seeLight(): boolean {
    const g = this.g;
    const head = this.headPos;
    _b.subVectors(head, this.eye);
    const d = _b.length();
    if (d > 34) return false;
    let lit = false;
    if (this.flashOn()) {
      const beam = d < g.player.flashlight.distance && _b.dot(this.fwd) / Math.max(d, 0.01) > 0.86;
      lit = beam || d < 18;
    }
    // relâmpago ilumina quem está fora
    if (!lit && g.rc.post.flash.value > 0.3 && !g.indoor && d < 22) lit = true;
    if (!lit) return false;
    if (!this.viewOk()) { this.suspectT = this.t; return false; }
    return this.los(head);
  }

  // ================================================================== cérebro sistêmico
  private setState(s: CreatureState): void {
    if (this.state === s) return;
    if (this.state === 'perseguicao') this.endChaseFx();
    this.state = s;
    this.stateT = 0;
    if (s === 'idle') this.waitT = rand(1, 5);
    if (s === 'busca') { this.searchT = 0; this.retargetT = 0; }
    if (s === 'perseguicao') { this.lostT = 0; this.safeT = 0; this.watchT = 0; this.dropT = -1; this.burst = 0; this.startChaseFx(); }
    if (s === 'retirada') {
      this.refreshBlocked();
      const n = this.pickNode(28, 90, true) ?? this.pickNode(15, 200, false);
      if (n) this.routeToNode(n.id, 1.5 + this.aggression * 0.3); else this.cancelRoute();
      this.lookBackGoal = 0;
    }
  }

  private brain(dt: number): void {
    const g = this.g;
    this.ensureGraph();
    if (!g.level.world.graph.nodes.length) return;
    if (this.state === 'hidden' || this.state === 'scripted') {
      this.waitT -= dt;
      if (this.waitT <= 0) { this.waitT = 2; this.spawnFar(); }
      return;
    }
    this.stateT += dt;
    this.chaseCooldown = Math.max(0, this.chaseCooldown - dt);
    this.espCooldown = Math.max(0, this.espCooldown - dt);
    this.awareness = Math.max(0, this.awareness - dt * (this.state === 'perseguicao' ? 0.03 : 0.07));
    const safe = this.isPlayerSafe();
    // ---- Diretor (pressão)
    const dist = this.distP;
    let dp = dist < 8 ? 12 : dist < 15 ? 5 : dist > 28 ? -4 : -1;
    if (this.state === 'perseguicao') dp += 4;
    if (safe || g.hidden) dp -= 6;
    this.pressure = THREE.MathUtils.clamp(this.pressure + dp * dt, 0, 100);
    this.highT = this.pressure > 80 ? this.highT + dt : 0;
    this.lowT = this.pressure < 20 ? this.lowT + dt : 0;
    if (this.highT > 20 && this.state !== 'perseguicao' && this.state !== 'espreita' && this.state !== 'retirada') { this.highT = 0; this.pressure = 50; this.setState('retirada'); }
    if (this.lowT > 60 / (0.6 + 0.8 * this.aggression) && this.state === 'idle' && !safe) {
      this.lowT = 0;
      // dica de região (nunca o ponto exato)
      const a = Math.random() * Math.PI * 2, r = rand(6, 12);
      this.lastKnown.set(this.feet.x + Math.cos(a) * r, this.feet.y, this.feet.z + Math.sin(a) * r);
      this.lastKnownT = this.t;
      this.setState('busca');
      this.goToward(this.lastKnown, 1.35);
    }
    // eventos ambientais (no máximo 1 a cada 45–90 s; nunca em respiro)
    this.ambT -= dt;
    if (this.ambT <= 0) {
      this.ambT = rand(45, 90);
      if (this.state === 'idle' && !safe && dist < 45 && dist > 10) {
        const r = Math.random();
        if (r < 0.4) this.snd('cr_step_roof', 0.9); else if (r < 0.65) this.snd('tile_slide', 0.8); else if (r < 0.85) this.snd(this.surf === 'pole' || this.surf === 'wire' ? 'pole_creak' : 'beam_creak', 0.8); else this.snd('cr_terco', 0.6);
      }
    }
    // ---- percepção (≈ 6 Hz)
    this.percAcc += dt;
    let heard = 0, heardKind = '', seen = false;
    if (this.percAcc >= 0.16) {
      this.percAcc = 0;
      const h = this.listen();
      heard = h.s; heardKind = h.kind;
      if (heard > 0) { this.lastKnownT = this.t; this.awareness = Math.min(1, this.awareness + heard); }
      seen = this.seeLight();
      if (seen) { this.lastKnown.copy(this.feet); this.lastKnownT = this.t; this.awareness = Math.min(1, this.awareness + 0.4); }
      // suspeita de luz no telhado: para, vira de costas e arqueia (≈ 1 s, telegrafado)
      if (!seen && this.t - this.suspectT < 0.3 && this.lookBackGoal < 0.5 && this.state !== 'espreita') {
        this.lookBackGoal = 1; this.lookBackT = 2.4;
        this.holdT = Math.max(this.holdT, 1.3);
        _a.set(this.pos.x - this.feet.x, 0, this.pos.z - this.feet.z);
        if (_a.lengthSq() > 1e-3) this.hGoal.copy(_a.normalize());
        if (this.distP < 25) this.snd('cr_bones', 0.6);
      }
    }
    if (this.lookBackT > 0) { this.lookBackT -= dt; if (this.lookBackT <= 0) this.lookBackGoal = 0; }
    if (this.memoryAge() > 25) this.lastKnownT = -999;
    const canChase = this.chaseCooldown <= 0;
    const confident = seen || heard >= 0.55 || (heard >= 0.3 && this.awareness > 0.7);

    switch (this.state) {
      case 'idle': {
        if (seen && canChase && !safe) { this.setState('perseguicao'); break; }
        if (heard > 0 || seen) { this.setState('busca'); this.goToward(this.lastKnown, 1.3); break; }
        if (this.routeDone) {
          this.waitT -= dt;
          if (this.waitT <= 0) {
            this.refreshBlocked();
            const n = this.pickNode(10, 40, this.distP < 20) ?? this.pickNode(0, 200, false);
            if (n) this.routeToNode(n.id, rand(0.8, 1.1) * (0.9 + 0.2 * this.aggression));
            this.waitT = rand(2, 7);
          }
        }
        break;
      }
      case 'busca': {
        this.searchT += dt;
        if (seen && canChase && !safe) { this.setState('perseguicao'); break; }
        if (confident && canChase && !safe && this.distP < 14) { this.setState('perseguicao'); break; }
        if (heard > 0 || seen) this.searchT = 0;
        this.retargetT -= dt;
        if ((heard > 0 || seen) && this.retargetT <= 0) { this.retargetT = 1.5; this.goToward(this.lastKnown, 1.35); }
        // escondida perto de onde ela ouviu: janela de busca de cima do esconderijo
        if (g.hidden && this.tryHideSearch()) break;
        if (this.routeDone && this.holdT <= 0) {
          if (this.canStalkHere()) { this.beginStalk(rand(4, 7), false, this.pos.clone()); break; }
          if (this.searchT > 25 || this.memoryAge() > 25) { this.setState('retirada'); break; }
          // procura em volta da última pista
          this.refreshBlocked();
          const a = Math.random() * Math.PI * 2;
          _c.set(this.lastKnown.x + Math.cos(a) * 4, this.lastKnown.y, this.lastKnown.z + Math.sin(a) * 4);
          this.holdT = rand(2, 4.5); // escuta (gira a cabeça)
          this.twistGoal = rand(-1.4, 1.4);
          this.goToward(_c, 1.0);
        }
        // passando logo acima dela: para no forro e espreita
        if (!this.routeDone && this.canStalkHere(1.6)) { this.cancelRoute(); this.beginStalk(rand(4, 7), false, this.pos.clone()); }
        break;
      }
      case 'perseguicao': this.chase(dt, seen, heard, heardKind, safe); break;
      case 'retirada': {
        if (this.routeDone) this.setState('idle');
        break;
      }
      case 'espreita': if (!this.stalk) this.setState('retirada'); break;
      default: break;
    }
  }

  private memoryAge(): number { return this.t - this.lastKnownT; }

  private goToward(p: THREE.Vector3, speed: number): void {
    this.refreshBlocked();
    const n = this.nearestAllowedNode(p, true);
    if (n) this.routeToNode(n.id, speed * (0.9 + 0.2 * this.aggression));
  }

  /** Ela está logo acima da jogadora, dentro de uma estrutura (forro/telhado)? */
  private canStalkHere(maxH = 2.5): boolean {
    if (this.espCooldown > 0 || this.isPlayerSafe()) return false;
    const f = this.feet;
    const dy = this.pos.y - f.y;
    if (dy < 1.4 || dy > 7) return false;
    if (hdist(this.pos, f) > maxH) return false;
    return this.g.indoor || !!this.g.hidden;
  }

  private tryHideSearch(): boolean {
    const h = this.g.hidden;
    if (!h) return false;
    if (this.memoryAge() > 6 || hdist(this.lastKnown, h.pos) > 3.5) return false;
    this.refreshBlocked();
    const n = this.nearestAllowedNode(h.pos, true, 3);
    if (!n || n.p.y - h.pos.y < 1.2) return false;
    if (this.curNode === n.id && this.routeDone) {
      const extra = Math.min(1, this.hideMemory.get(h.id) ?? 0);
      this.hideMemory.set(h.id, extra + 1);
      this.beginStalk(Math.min(4, rand(2, 3) + extra), false, this.pos.clone());
      return true;
    }
    const last = this.route.length ? this.route[this.route.length - 1] : null;
    if (this.routeDone || !last || last.distanceTo(n.p) > 0.2) this.routeToNode(n.id, this.state === 'perseguicao' ? 2.4 : 1.4);
    return true;
  }

  private chase(dt: number, seen: boolean, heard: number, heardKind: string, safe: boolean): void {
    void heardKind;
    const g = this.g;
    if (seen || heard > 0) this.lostT = 0; else this.lostT += dt;
    // queda iminente: ela prende a respiração ~0,6 s antes (último aviso)
    if (this.dropT >= 0) {
      this.dropT -= dt;
      if (this.dropT < 0) {
        if (this.canCatchFromHere()) { this.beginCatch(); return; }
        this.dropT = -1;
      }
      return;
    }
    if (g.hidden) { if (!this.tryHideSearch()) { this.setState('busca'); } return; }
    if (safe) {
      this.safeT += dt;
      // para na beira, olha (de costas, arqueada) e respira; depois volta
      if (this.routeDone || this.safeT > 1.5) {
        if (!this.routeDone) this.cancelRoute();
        this.watchT += dt;
        this.lookBackGoal = 1; this.lookBackT = 1;
        _a.set(this.pos.x - this.feet.x, 0, this.pos.z - this.feet.z);
        if (_a.lengthSq() > 1e-3) this.hGoal.copy(_a.normalize());
        if (this.watchT > 2.8) this.endChase('retirada');
      }
      return;
    }
    this.safeT = 0; this.watchT = 0;
    // descida: só depois de um instante de perseguição (nunca no quadro em que ela se derrama do forro) e só sobre quem
    // ela acabou de ouvir/ver (embaixo ela é cega — SCARE §6.3/§6.4). Em cima de alguém calado e no escuro, ela espreita:
    // prender o fôlego, parada, sempre funciona.
    if (this.stateT > 1.2 && this.canCatchFromHere()) {
      if (this.memoryAge() < 1.5) {
        this.cancelRoute();
        this.dropT = 0.6;
        this.breathHitchT = 1.0;
        this.snd('cr_breath_hitch', 0.9);
        return;
      }
      if (this.canStalkHere(1.8)) { this.beginStalk(rand(4, 6), false, this.pos.clone()); return; }
    }
    if (this.lostT > 8) { this.endChase('busca'); return; }
    if (this.stateT > 40) { this.endChase('retirada'); return; }
    this.retargetT -= dt;
    if (this.retargetT <= 0 || this.routeDone) {
      this.retargetT = 0.7;
      this.refreshBlocked();
      // persegue a ÚLTIMA POSIÇÃO PERCEBIDA (som/luz), não a posição real: antes ela rastreava a jogadora calada e no
      // escuro por até 8 s, como se visse através do forro
      const n = this.nearestAllowedNode(this.lastKnown, true);
      if (n) {
        const last = this.routeNode[this.routeNode.length - 1];
        if (this.routeDone || last !== n.id) this.routeToNode(n.id, (2.6 + this.aggression * 0.6) * (this.surf === 'wire' ? 0.8 : 1));
        else if (this.routeDone && this.curNode === n.id) this.holdT = 0.4;
      }
    }
  }

  private endChase(next: CreatureState): void {
    this.chaseCooldown = THREE.MathUtils.lerp(120, 60, this.aggression);
    this.dropT = -1;
    this.setState(next);
  }

  private startChaseFx(): void {
    if (!this.chaseMusic) {
      this.prevMusic = (this.g as unknown as { musicId?: string }).musicId || null;
      this.g.setMusic('mus_chase', 0.6, 0.8);
      this.chaseMusic = true;
    }
    this.snd('cr_breath_hitch', 0.8);
    this.g.vibrate(60, 0.4);
  }
  private endChaseFx(): void { this.stopChaseMusic(); }
  private stopChaseMusic(): void {
    if (!this.chaseMusic) return;
    this.chaseMusic = false;
    this.g.setMusic(this.prevMusic, 5);
    this.prevMusic = null;
  }

  private onBlockedByLight(): void {
    // diante do santo aceso: para, respira, recua
    this.holdT = rand(1.2, 2.2);
    this.breathHitchT = 1;
    if (this.state === 'perseguicao') this.endChase('retirada');
    else if (this.state === 'busca') this.setState('retirada');
  }

  /** Pode cair sobre a jogadora daqui? (só de cima; nunca no barro aberto; nunca dentro do esconderijo) */
  private canCatchFromHere(): boolean {
    const g = this.g;
    if (g.hidden || this.isPlayerSafe() || g.player.frozen) return false;
    const f = this.feet;
    const h = hdist(this.pos, f);
    const dy = this.pos.y - f.y;
    const s = this.surf;
    if (Math.abs(dy) < 1.0) return (s === 'floor' || s === 'attic') && h < 1.0;
    if (dy < 1.2 || dy > 7) return false;
    if (s === 'ceiling' || s === 'attic') return g.indoor && h < 1.7;
    if (s === 'roof') return !g.indoor && h < 1.8;
    if (s === 'pole' || s === 'tree' || s === 'wire' || s === 'fence') return h < 1.25;
    return false;
  }

  // ================================================================== espreita
  private beginStalk(secs: number, scripted: boolean, anchor: THREE.Vector3): void {
    const p = this.g.player;
    this.cancelRoute();
    if (this.state === 'perseguicao') { this.endChaseFx(); this.chaseCooldown = THREE.MathUtils.lerp(120, 60, this.aggression); }
    this.state = 'espreita';
    this.stateT = 0;
    this.stalk = { t: 0, grace: scripted ? 0.9 : 1.1, dur: Math.max(1.5, secs), notHeld: 0, lit: 0, result: null, scripted, anchor };
    this.lastNoiseT = p.time;
    this.snd('cr_hair', 0.7);
    this.twistGoal = rand(-0.6, 0.6);
  }

  private updateStalk(dt: number): void {
    const st = this.stalk;
    if (!st || st.result) return;
    const p = this.g.player;
    st.t += dt;
    // som de assinatura: terço nas tábuas, unhas, cabelo
    if (Math.random() < dt * 0.35) this.snd(Math.random() < 0.5 ? 'cr_terco' : Math.random() < 0.5 ? 'cr_nails' : 'cr_hair', 0.55);
    if (Math.random() < dt * 0.25) this.twistGoal = rand(-1.2, 1.2);
    if (st.t < st.grace) { this.lastNoiseT = p.time; return; }
    const act = st.t - st.grace;
    // ruídos
    let caught = false;
    for (const n of p.noises) {
      if (n.t <= this.lastNoiseT) continue;
      if (n.kind === 'gasp' || n.kind === 'door' || n.kind === 'throw' || (n.kind === 'hide' && !this.g.hidden)) caught = true;
      else if (n.kind === 'step' && n.radius >= 1.5) caught = true;
    }
    if (p.noises.length) this.lastNoiseT = Math.max(this.lastNoiseT, p.noises[p.noises.length - 1].t);
    // luz
    if (this.flashOn()) { st.lit += dt; if (st.lit > 0.2) caught = true; } else st.lit = 0;
    // respiração (ela ouve quem respira logo abaixo)
    if (!p.holding) { st.notHeld += dt; if (st.notHeld > 1.6) caught = true; }
    if (p.speed > 2.2) caught = true;
    // escapou em silêncio
    if (!caught && hdist(st.anchor, this.feet) > (st.scripted ? 4 : 3.5)) { this.finishStalk('survived'); return; }
    if (caught) {
      if (st.scripted || this.canCatchFromHere() || this.g.hidden) { this.finishStalk('caught'); return; }
      // ouviu, mas não está bem embaixo: persegue
      this.finishStalk('survived');
      this.lastKnown.copy(this.feet); this.lastKnownT = this.t;
      this.setState(this.chaseCooldown <= 0 ? 'perseguicao' : 'busca');
      return;
    }
    // nunca mais que (fôlego máximo − 1 s) enquanto a jogadora prende o ar
    const capLeft = p.holding && p.holdT >= p.holdCap - 1;
    if (act >= st.dur || capLeft) this.finishStalk('survived');
  }

  private finishStalk(r: 'caught' | 'survived'): void {
    const st = this.stalk;
    if (!st) return;
    st.result = r;
    if (st.scripted) return; // stalkAbove trata o resto
    this.stalk = null;
    this.espCooldown = 25;
    if (r === 'caught') {
      if (this.g.hidden) { this.pullFromHide(); return; }
      this.beginCatch();
      return;
    }
    if (this.state === 'espreita') {
      this.snd('cr_terco', 0.7);
      this.setState('retirada');
    }
  }

  /** Ela arranca a jogadora do esconderijo (só se a ouviu): captura. */
  private pullFromHide(): void {
    const g = this.g;
    this.snd('wardrobe_open', 1);
    if (g.hidden) { const h = g.hidden; g.hidden = null; g.player.eyeOverride = null; g.player.setFrozen(false); g.player.body.teleport(h.exit.x, h.exit.y, h.exit.z); }
    this.readPlayer();
    this.beginCatch();
  }

  // ================================================================== captura (de cima)
  private beginCatch(): void {
    if (this.catching) return;
    const g = this.g;
    this.catching = true;
    this.catchFired = false;
    this.catchT = 0.42;
    this.cancelRoute();
    this.stopChaseMusic();
    this.readPlayer();
    // pendurada do forro bem acima do rosto; o cabelo cai sobre a câmera
    _a.set(this.fwd.x, 0, this.fwd.z);
    if (_a.lengthSq() < 1e-4) _a.set(0, 0, -1);
    _a.normalize();
    this.heading.copy(_a).negate(); this.hGoal.copy(this.heading);
    this.pose = 'ceiling';
    this.up.copy(GRAV);
    const half = (this.rig?.torsoLen ?? 0.56) * 0.5;
    this.pos.set(this.eye.x, this.eye.y + 0.42 + (CEIL.chestH + 0.1) * this.k, this.eye.z).addScaledVector(this.heading, -(half + 0.05));
    this.prevPos.copy(this.pos);
    this.vel.set(0, 0, 0);
    this.snapLimbs = true;
    this.root.visible = true;
    this.lookBack = this.lookBackGoal = 0;
    this.twistGoal = 0;
    this.snd('cr_breath_hitch', 1);
    this.snd('cr_hair', 1);
    g.vibrate([40, 30, 80], 0.8);
    g.player.lookLocked = true;
  }

  private updateCatch(dt: number): void {
    const p = this.g.player;
    if (this.catchFired) return;
    this.catchT -= dt;
    p.lookPitch += (1.2 - p.lookPitch) * Math.min(1, dt * 12);
    if (this.catchT <= 0) {
      this.catchFired = true;
      p.lookLocked = false;
      const fn = this.onCatch;
      if (fn) fn();
      // a captura padrão reinicia o checkpoint (reset() limpa tudo); outra qualquer: ela some
      if (fn !== this.defaultCatch) { this.catching = false; this.hide(); this.waitT = 8; }
    }
  }

  // ================================================================== modo roteirizado: o facho a acerta
  private scriptedLight(dt: number): void {
    if (this.freezeT > 0) {
      this.freezeT -= dt;
      if (this.freezeT <= 0) {
        // some no próximo piscar
        this.blinkPrev = this.g.rc.post.black.value;
        this.g.rc.post.black.value = 1;
        this.blinkT = 0.09;
        this.snd('cr_drop', 0.25);
        this.hide();
      }
      return;
    }
    if (!this.vanishOnLight || !this.root.visible || this.state !== 'scripted' || !this.flashOn()) { this.litT = 0; return; }
    _b.subVectors(this.headPos, this.eye);
    const d = _b.length();
    const onHer = d < 26 && _b.dot(this.fwd) / Math.max(d, 0.01) > 0.95;
    if (onHer && this.los(this.headPos, 0.5)) {
      this.litT += dt;
      if (this.litT > 0.22) {
        this.litT = 0;
        this.freezeT = rand(0.35, 0.6);
        this.breathHitchT = 1;
        this.onLit?.();
      }
    } else this.litT = Math.max(0, this.litT - dt);
  }

  // ================================================================== corpo
  private restPose(s: Surf): CreaturePose {
    if (s === 'pole' || s === 'tree' || s === 'fence') return 'perch';
    if (s === 'wire') return 'hang';
    return 'crouch';
  }

  private animate(dt: number): void {
    // pose efetiva
    if (this.mode === 'systemic' && !this.catching && !this.stalk) {
      const moving = !this.routeDone && this.holdT <= 0;
      const want: CreaturePose = this.surf === 'wire' ? 'hang' : moving ? 'crouch' : this.restPose(this.surf);
      if (want !== this.pose) { this.pose = want; this.snapLimbs = true; }
    } else if (!this.routeDone && this.routePose && this.routePose !== this.pose) { this.pose = this.routePose; this.snapLimbs = true; }
    this.poseT += dt;
    // orientação suavizada
    const rate = Math.min(1, dt * (this.state === 'perseguicao' ? 9 : 5));
    if (this.pose === 'stand' || this.pose === 'perch' || this.pose === 'hang') {
      _a.set(this.hGoal.x, 0, this.hGoal.z);
      if (_a.lengthSq() > 1e-4) this.hGoal.copy(_a.normalize());
    }
    if (this.heading.dot(this.hGoal) < -0.9) {
      // meia-volta: empurra para um lado (senão a interpolação nunca vira)
      _a.crossVectors(Y_UP, this.heading);
      if (_a.lengthSq() < 1e-4) _a.set(1, 0, 0);
      this.heading.addScaledVector(_a.normalize(), 0.35);
    }
    this.heading.lerp(this.hGoal, rate);
    if (this.heading.lengthSq() < 1e-6) this.heading.copy(this.lastFlat);
    this.heading.normalize();
    _a.set(this.heading.x, 0, this.heading.z);
    if (_a.lengthSq() > 0.05) this.lastFlat.copy(_a.normalize());
    // normal da superfície: em cima (+Y) ou embaixo (−Y); em segmentos quase verticais, a parede
    const base = this.pose === 'ceiling' ? GRAV : Y_UP;
    _b.copy(base).addScaledVector(this.heading, -base.dot(this.heading));
    if (_b.lengthSq() < 0.12) {
      _b.copy(this.lastFlat).multiplyScalar(this.heading.y < 0 ? 1 : -1);
      _b.addScaledVector(this.heading, -_b.dot(this.heading));
    }
    _b.normalize();
    if (this.up.dot(_b) < -0.2) this.up.copy(_b);
    else this.up.lerp(_b, rate).normalize();
    // cabeça: micro-trancos (interpolação em degraus), nunca suave
    this.twistPickT -= dt;
    if (this.twistPickT <= 0) {
      this.twistPickT = rand(1.5, 4.2);
      if (this.state !== 'perseguicao') this.twistGoal = rand(-1.1, 1.1) * (this.state === 'scripted' ? 0.6 : 1);
    }
    this.twistStepT -= dt;
    if (this.twistStepT <= 0) {
      this.twistStepT = rand(0.045, 0.12);
      const dd = this.twistGoal - this.twist;
      if (Math.abs(dd) > 0.02) {
        this.twist += dd * rand(0.25, 0.55);
        if (Math.abs(dd) > 0.7 && this.distP < 9 && this.root.visible) this.snd('cr_bones', 0.45);
      }
    }
    this.lookBack += (this.lookBackGoal - this.lookBack) * Math.min(1, dt * 1.6);
    this.breathPh += dt * (this.state === 'perseguicao' ? 5.5 : this.state === 'espreita' ? 2.2 : 1.6);
    // pêndulo (pendurada no fio): balança mais quando anda
    const swAmp = 0.05 + Math.min(0.2, this.vel.length() * 0.1);
    this.swing += (Math.sin(this.t * 1.7) * swAmp - this.swing) * Math.min(1, dt * 3);
    // LOD: invisível ou muito longe (a névoa a esconde), não posa
    if (!this.root.visible || this.distP > 80) {
      this.headPos.copy(this.pos).addScaledVector(this.up, 0.6 * this.k);
      // invisível (dentro do forro), mas andando: os passos mancos continuam
      if (!this.root.visible && !this.routeDone && this.holdT <= 0 && this.state !== 'hidden') {
        this.ghostStepT -= dt;
        if (this.ghostStepT <= 0) {
          this.ghostLeft = !this.ghostLeft;
          this.ghostStepT = this.ghostLeft ? 0.28 : 0.52;
          this.snd(this.surf === 'roof' ? 'cr_step_roof' : 'cr_step_ceiling', this.ghostLeft ? 0.45 : 0.8);
        }
      }
      return;
    }
    // LOD: a mais de 30 m, posa em quadros alternados
    this.solveAcc += dt;
    if (this.distP > 30 && (this.solveSkip = !this.solveSkip)) return;
    this.solve(Math.min(0.1, this.solveAcc));
    this.solveAcc = 0;
  }

  private solve(dt: number): void {
    const r = this.rig;
    if (!r) {
      this.actor?.root.position.copy(this.pos);
      this.headPos.set(this.pos.x, this.pos.y + 0.6 * this.k, this.pos.z);
      return;
    }
    switch (this.pose) {
      case 'stand': this.solveStand(r, dt); break;
      case 'hang': this.solveHang(r, dt); break;
      case 'perch': this.solvePerch(r, dt); break;
      default: this.solveQuad(r, dt, this.pose === 'lying' ? LYING : this.pose === 'ceiling' ? CEIL : CROUCH); break;
    }
    // cabelo e terço pela gravidade, com balanço e arrasto do movimento
    r.setGravityChains(GRAV, this.sway, 0.92);
    r.worldPos('head', this.headPos);
    this.actor?.update(dt);
    this.snapLimbs = false;
  }

  private sway = (c: number, k: number, out: THREE.Vector3): void => {
    const t = this.t;
    const amp = this.state === 'perseguicao' ? 0.25 : 0.12;
    out.x += Math.sin(t * 1.05 + c * 1.9 + k * 0.7) * amp - this.vel.x * 0.14;
    out.z += Math.cos(t * 0.83 + c * 2.3 + k * 0.5) * amp - this.vel.z * 0.14;
    out.y -= this.vel.y * 0.05;
  };

  /** Passos plantados: um membro de cada vez (cansada, manca); dois na pressa. */
  private gait(dt: number, U: THREE.Vector3, which: (l: Limb) => boolean, maxAir: number, thr: number, durBase: number, lift: number): void {
    const speed = this.vel.length();
    if (this.snapLimbs) {
      for (const l of this.limbs) { l.plant.copy(l.ideal); l.cur.copy(l.ideal); l.t = -1; }
      return;
    }
    let air = 0;
    let inAir: Limb | null = null;
    for (const l of this.limbs) {
      if (!which(l)) continue;
      if (l.t >= 0) {
        l.t += dt / l.dur;
        if (l.t >= 1) {
          l.t = -1;
          l.plant.copy(l.to);
          l.cur.copy(l.to);
          this.onLand(l);
        } else {
          // alvo acompanha o corpo durante o passo
          l.to.lerp(l.ideal, Math.min(1, dt * 6));
          const e = l.t * l.t * (3 - 2 * l.t);
          l.cur.lerpVectors(l.from, l.to, e).addScaledVector(U, Math.sin(Math.PI * l.t) * lift);
          air++;
          inAir = l;
        }
      } else {
        l.cur.copy(l.plant);
        if (l.plant.distanceTo(l.ideal) > thr * 4) { l.plant.copy(l.ideal); l.cur.copy(l.ideal); }
      }
    }
    if (air >= maxAir) return;
    // escolhe o membro mais atrasado
    let best: Limb | null = null, be = thr * (speed < 0.05 ? 0.45 : 1);
    for (const l of this.limbs) {
      if (!which(l) || l.t >= 0) continue;
      // na pressa, só a diagonal oposta à que está no ar
      if (inAir && (inAir.arm === l.arm || inAir.side === l.side)) continue;
      const e = l.plant.distanceTo(l.ideal);
      if (e > be) { be = e; best = l; }
    }
    if (!best) return;
    best.from.copy(best.plant);
    best.to.copy(best.ideal).addScaledVector(this.vel, 0.12);
    best.t = 0;
    // manca da perna esquerda: passo curto e leve na esquerda, pesado e lento na direita
    const limp = !best.arm ? (best.side > 0 ? 0.72 : 1.3) : 1;
    best.dur = Math.max(0.1, (speed < 0.05 ? durBase * 1.4 : durBase / (0.6 + speed * 0.45)) * limp);
  }

  private onLand(l: Limb): void {
    if (this.distP > 34 || this.stepSndT > this.t) return;
    this.stepSndT = this.t + 0.09;
    const s = this.surf;
    const id = s === 'wire' ? (l.arm ? 'cr_wire' : '') : s === 'ceiling' || s === 'attic' || s === 'floor' || this.pose === 'ceiling' ? 'cr_step_ceiling' : 'cr_step_roof';
    if (!id) return;
    const gain = l.arm ? 0.32 : l.side > 0 ? 0.42 : 0.78;
    this.snd(id, gain * (this.state === 'perseguicao' ? 1.15 : 1), l.cur);
    if (Math.random() < 0.06) this.snd(s === 'roof' ? 'tile_slide' : s === 'pole' || s === 'wire' ? 'pole_creak' : 'beam_creak', 0.5, l.cur);
    else if (l.arm && Math.random() < 0.08) this.snd('cr_nails', 0.4, l.cur);
  }

  private solveQuad(r: Rig, dt: number, P: QuadParams): void {
    const k = this.k;
    const U = _d.copy(this.up);
    const H = _e.copy(this.heading).addScaledVector(U, -this.heading.dot(U));
    if (H.lengthSq() < 1e-6) H.copy(this.lastFlat).addScaledVector(U, -this.lastFlat.dot(U));
    H.normalize();
    const L = _L.crossVectors(U, H).normalize();
    const C = this.pos;
    const half = r.torsoLen * 0.5;
    const breath = Math.sin(this.breathPh) * 0.014 * k;
    // a perna esquerda (curta) no ar: o quadril afunda
    const lfoot = this.limbs[2];
    const limpDip = lfoot.t >= 0 ? Math.sin(Math.PI * lfoot.t) * 0.035 * k : 0;
    _hips.copy(C).addScaledVector(H, -half).addScaledVector(U, P.hipH * k - limpDip).addScaledVector(L, -limpDip * 0.6);
    _chest.copy(C).addScaledVector(H, half).addScaledVector(U, P.chestH * k + breath + this.lookBack * 0.12 * k);
    _spine.subVectors(_chest, _hips);
    _belly.copy(U).negate();
    r.setTorso(_hips, _spine, _belly, P.arch + this.lookBack * 0.9, P.fold + this.lookBack * 0.38, this.twist, Math.sin(this.t * 0.37) * 0.12);
    // pegadas ideais (no plano da superfície), com antecipação do movimento
    const lead = 0.22;
    for (const l of this.limbs) {
      if (l.arm) l.ideal.copy(C).addScaledVector(H, half + P.armF * k).addScaledVector(L, l.side * P.armW * k);
      else l.ideal.copy(C).addScaledVector(H, -half - P.legB * k).addScaledVector(L, l.side * P.legW * k);
      l.ideal.addScaledVector(this.vel, lead);
    }
    const fast = this.vel.length() > 1.6;
    this.gait(dt, U, ALL, fast ? 2 : 1, (0.2 + Math.min(0.25, this.vel.length() * 0.06)) * k, 0.3, 0.13 * k);
    for (const l of this.limbs) {
      if (l.arm) {
        _tgt.copy(l.cur).addScaledVector(U, 0.045 * k);
        _pole.copy(H).multiplyScalar(-0.45).addScaledVector(U, 0.75).addScaledVector(L, l.side * 0.55);
        _hd.copy(H).multiplyScalar(0.85).addScaledVector(L, l.side * 0.35).addScaledVector(U, -0.25);
        _hs.copy(L).multiplyScalar(-l.side);
        r.setArm(l.ri, _tgt, _pole, _hd, _hs);
      } else {
        _tgt.copy(l.cur).addScaledVector(U, r.ankleH);
        _pole.copy(H).multiplyScalar(0.55).addScaledVector(U, 0.35).addScaledVector(L, l.side * 0.6);
        _hd.copy(H).multiplyScalar(0.7).addScaledVector(L, l.side * 0.3).addScaledVector(U, -0.15);
        r.setLeg(l.ri, _tgt, _pole, _hd, U);
      }
    }
  }

  private solveStand(r: Rig, dt: number): void {
    const k = this.k;
    const U = _d.copy(Y_UP);
    const H = _e.copy(this.lastFlat);
    const L = _L.crossVectors(U, H).normalize();
    const C = this.pos;
    const legLen = (r.thighLen[0] + r.shinLen[0] + r.thighLen[1] + r.shinLen[1]) * 0.5;
    const lfoot = this.limbs[2];
    const limpDip = lfoot.t >= 0 ? Math.sin(Math.PI * lfoot.t) * 0.05 * k : 0;
    const breath = Math.sin(this.breathPh) * 0.01 * k;
    _hips.copy(C).addScaledVector(U, legLen * 0.95 + r.ankleH - limpDip).addScaledVector(H, -0.04 * k);
    _spine.copy(U).multiplyScalar(0.9).addScaledVector(H, 0.36 + breath);
    _belly.copy(H);
    r.setTorso(_hips, _spine, _belly, -0.18 + this.lookBack * 0.7, 2.55 + this.lookBack * 0.3, this.twist, Math.sin(this.t * 0.4) * 0.15);
    for (const l of this.limbs) {
      if (l.arm) continue;
      l.ideal.copy(C).addScaledVector(L, l.side * 0.11 * k).addScaledVector(this.vel, 0.28);
    }
    this.gait(dt, U, LEGS, 1, 0.3 * k, 0.42, 0.11 * k);
    const sp = this.vel.length();
    for (const l of this.limbs) {
      if (l.arm) {
        r.worldPos(l.side > 0 ? 'upperArmL' : 'upperArmR', _a);
        const al = r.upperLen[l.ri] + r.foreLen[l.ri];
        const sw = Math.sin(this.t * (1.3 + sp * 2.5) + (l.side > 0 ? 0 : Math.PI)) * (0.04 + sp * 0.08) * k;
        _tgt.copy(_a).addScaledVector(U, -al * 0.95).addScaledVector(H, 0.1 * k + sw).addScaledVector(L, l.side * 0.05 * k);
        _pole.copy(H).multiplyScalar(-1).addScaledVector(L, l.side * 0.3);
        _hd.copy(U).negate().addScaledVector(H, 0.15);
        r.setArm(l.ri, _tgt, _pole, _hd, H);
        l.cur.copy(_tgt);
      } else {
        _tgt.copy(l.cur).addScaledVector(U, r.ankleH);
        _pole.copy(H);
        r.setLeg(l.ri, _tgt, _pole, H, U);
      }
    }
  }

  private solveHang(r: Rig, dt: number): void {
    const k = this.k;
    const H = _e.copy(this.lastFlat);
    const L = _L.crossVectors(Y_UP, H).normalize();
    const C = this.pos;
    const al = (r.upperLen[0] + r.foreLen[0] + r.upperLen[1] + r.foreLen[1]) * 0.5;
    // pêndulo em volta do fio
    const sw = this.swing + Math.sin(this.t * 1.3) * 0.05;
    _spine.copy(Y_UP).multiplyScalar(Math.cos(sw)).addScaledVector(L, Math.sin(sw)).addScaledVector(H, -0.12).normalize();
    _chest.copy(C).addScaledVector(_spine, -al * 0.9 - 0.08 * k);
    _hips.copy(_chest).addScaledVector(_spine, -r.torsoLen);
    _belly.copy(H);
    r.setTorso(_hips, _spine, _belly, 0.25 + this.lookBack * 0.6, 2.6 + this.lookBack * 0.3, this.twist, 0);
    for (const l of this.limbs) {
      if (!l.arm) continue;
      l.ideal.copy(C).addScaledVector(H, l.side * 0.06 * k).addScaledVector(this.vel, 0.35);
    }
    this.gait(dt, Y_UP, ARMS, 1, 0.32 * k, 0.32, 0.08 * k);
    const legLen = (r.thighLen[0] + r.shinLen[0]) * 0.92;
    for (const l of this.limbs) {
      if (l.arm) {
        _tgt.copy(l.cur);
        _pole.copy(H).multiplyScalar(-0.4).addScaledVector(L, l.side * 0.9);
        r.setArm(l.ri, _tgt, _pole, Y_UP, H);
      } else {
        r.worldPos(l.side > 0 ? 'thighL' : 'thighR', _a);
        const kick = Math.sin(this.t * 2.1 + l.side) * 0.06 * k;
        _tgt.copy(_a).addScaledVector(_spine, -legLen).addScaledVector(H, -0.12 * k + kick).addScaledVector(L, l.side * 0.05 * k);
        _pole.copy(H);
        _hd.copy(_spine).negate().addScaledVector(H, 0.6);
        r.setLeg(l.ri, _tgt, _pole, _hd, H);
        l.cur.copy(_tgt);
      }
    }
  }

  private solvePerch(r: Rig, dt: number): void {
    void dt;
    const k = this.k;
    const U = _d.copy(Y_UP);
    const H = _e.copy(this.lastFlat);
    const L = _L.crossVectors(U, H).normalize();
    const C = this.pos;
    const breath = Math.sin(this.breathPh) * 0.012 * k;
    _hips.copy(C).addScaledVector(U, 0.4 * k + breath).addScaledVector(H, -0.2 * k);
    _spine.copy(H).multiplyScalar(0.78).addScaledVector(U, 0.62);
    _belly.copy(U).negate();
    r.setTorso(_hips, _spine, _belly, 0.12 + this.lookBack * 0.9, 2.65 + this.lookBack * 0.35, this.twist, Math.sin(this.t * 0.31) * 0.14);
    for (const l of this.limbs) {
      if (l.arm) {
        l.cur.copy(C).addScaledVector(H, 0.2 * k).addScaledVector(L, l.side * 0.08 * k).addScaledVector(U, 0.03 * k);
        _pole.copy(L).multiplyScalar(l.side * 0.8).addScaledVector(U, 0.5);
        _hd.copy(H).multiplyScalar(0.5).addScaledVector(U, -0.8);
        _hs.copy(L).multiplyScalar(-l.side);
        r.setArm(l.ri, l.cur, _pole, _hd, _hs);
      } else {
        l.cur.copy(C).addScaledVector(L, l.side * 0.13 * k).addScaledVector(H, -0.04 * k);
        _tgt.copy(l.cur).addScaledVector(U, r.ankleH);
        _pole.copy(H).multiplyScalar(0.6).addScaledVector(U, 0.5).addScaledVector(L, l.side * 0.5);
        _hd.copy(H).addScaledVector(L, l.side * 0.25);
        r.setLeg(l.ri, _tgt, _pole, _hd, U);
      }
      l.plant.copy(l.cur); l.t = -1;
    }
  }

  // ================================================================== som e medo
  private snd(id: string, gain = 1, at?: THREE.Vector3): Handle {
    const g = this.g;
    const p = at ? at.clone() : this.headPos;
    const h = g.sfx(id, null, gain, { pos: at ? p : () => this.headPos, refDistance: 2.2, reverb: g.indoor ? 0.45 : 0.25 });
    h.setOcclusion(this.occlusion());
    return h;
  }

  /** 0 livre .. 1: telhado/forro entre ela e a jogadora abafa o som. */
  private occlusion(): number {
    const g = this.g;
    const above = this.pos.y - this.feet.y > 1.4;
    if (g.indoor && (this.surf === 'roof' || this.surf === 'pole' || this.surf === 'wire' || this.surf === 'tree' || this.surf === 'fence')) return 0.6;
    if (g.indoor && above && (this.surf === 'ceiling' || this.surf === 'attic')) return 0.32;
    if (!g.indoor && (this.surf === 'ceiling' || this.surf === 'attic')) return 0.55;
    return 0;
  }

  private stopBreath(fade: number): void {
    if (this.breathH) { this.breathH.stop(fade); this.breathH = null; }
  }

  private sounds(dt: number): void {
    const d = this.distP;
    this.breathHitchT = Math.max(0, this.breathHitchT - dt);
    const st = this.state;
    const audible = st !== 'hidden' && (this.root.visible || this.stalk !== null) && d < 16;
    if (audible && !this.breathH) {
      this.breathH = this.g.sfx('cr_breath', null, 0.001, { pos: () => this.headPos, loop: true, fadeIn: 1.2, refDistance: 2.4, reverb: this.g.indoor ? 0.4 : 0.2 });
    } else if (!audible && this.breathH) this.stopBreath(1.5);
    this.sndT -= dt;
    if (this.breathH && this.sndT <= 0) {
      this.sndT = 0.2;
      const near = Math.pow(clamp01(1 - d / 16), 1.4);
      const w = st === 'espreita' ? 1 : st === 'perseguicao' ? 0.9 : st === 'busca' ? 0.65 : 0.5;
      this.breathH.setGain(this.breathHitchT > 0 ? 0 : near * w, this.breathHitchT > 0 ? 0.08 : 0.4);
      this.breathH.setOcclusion(this.occlusion());
    }
    // E12: os insetos param quando ela está a menos de 15 m (sempre confiável)
    this.insectT -= dt;
    if (this.insectT <= 0) {
      this.insectT = 0.5;
      const mute = st !== 'hidden' && d < 15;
      if (mute || this.insectsMuted !== mute) this.setInsects(mute);
    }
  }

  private setInsects(mute: boolean): void {
    const ambs = (this.g as unknown as { ambs?: Record<string, Handle | undefined> }).ambs;
    const h = ambs?.insects;
    if (h) h.setGain(mute ? 0 : this.g.indoor ? 0.12 : 0.35, mute ? 0.9 : 3);
    this.insectsMuted = mute;
  }

  private updateFear(): void {
    const g = this.g;
    const d = this.distP;
    const prox = clamp01(1 - d / 25);
    let f = 0;
    if (this.catching) f = 1;
    else if (this.stalk) f = 0.78;
    else if (this.mode === 'systemic') {
      const w = this.state === 'perseguicao' ? 0.95 : this.state === 'espreita' ? 0.8 : this.state === 'busca' ? 0.45 : this.state === 'idle' ? 0.25 : 0.2;
      f = Math.max(prox * 0.45, prox * w) + this.awareness * 0.1;
      if (this.state === 'perseguicao') f = Math.max(f, 0.6);
    } else if (this.root.visible && this.state !== 'hidden') f = prox * 0.55;
    f = clamp01(f);
    const cur = g.fearTarget;
    if (this.fearOwned && Math.abs(cur - this.lastFearW) > 1e-4) this.fearOwned = false; // o roteiro mudou: devolve
    if (!this.fearOwned) {
      if (f > cur + 0.01) { this.fearOwned = true; this.fearBase = cur; g.fearTarget = f; }
    } else {
      g.fearTarget = Math.max(this.fearBase, f);
      if (f <= this.fearBase) this.fearOwned = false;
    }
    this.lastFearW = g.fearTarget;
  }

  private releaseFear(): void {
    if (!this.fearOwned) return;
    if (Math.abs(this.g.fearTarget - this.lastFearW) < 1e-4) this.g.fearTarget = this.fearBase;
    this.fearOwned = false;
  }
}
