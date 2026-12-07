// Atores: carrega personagens (GLB) e, se o arquivo faltar ou falhar, devolve um substituto procedural digno.
// Inclui um rig genérico (Rig) que posa qualquer esqueleto humanoide por quadros/IK de dois ossos:
// a criatura é animada inteiramente por ele, e Lúcia/Miro sem clipes recebem uma pose estática (nunca T-pose).
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** 'miro' = vivo, sentado na guarita (Ato 1, miro_seated.glb); 'miro_dead' = o corpo no catre (Ato 2, miro.glb) */
export type ActorName = 'lucia' | 'miro' | 'miro_dead' | 'creature';
const FILE: Record<ActorName, string> = { lucia: 'lucia', miro: 'miro_seated', miro_dead: 'miro', creature: 'creature' };

export interface Actor {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  clips: Record<string, THREE.AnimationClip>;
  play(clip: string, fade?: number): void;
  update(dt: number): void;
  bones: Record<string, THREE.Bone>;
  isFallback: boolean;
  /** rig genérico (poses procedurais/IK); null se o esqueleto não foi reconhecido */
  rig: Rig | null;
}

// ------------------------------------------------------------------ nomes canônicos de ossos

export type BoneKey =
  | 'hips' | 'spine1' | 'spine2' | 'chest' | 'neck1' | 'neck2' | 'neck3' | 'head'
  | 'clavL' | 'clavR' | 'upperArmL' | 'upperArmR' | 'foreArmL' | 'foreArmR' | 'handL' | 'handR' | 'fingerL' | 'fingerR'
  | 'thighL' | 'thighR' | 'shinL' | 'shinR' | 'footL' | 'footR' | 'toeL' | 'toeR';

function normName(n: string): string {
  return n.toLowerCase().replace(/^.*[:|]/, '').replace(/^(def|org|mch|mixamorig)[-_.]?/, '').replace(/[.\- ]/g, '_');
}
function sideOf(n: string): 'L' | 'R' | '' {
  if (/(^|_)(l|left)$/.test(n) || /^(l|left)_/.test(n)) return 'L';
  if (/(^|_)(r|right)$/.test(n) || /^(r|right)_/.test(n)) return 'R';
  if (n.includes('left')) return 'L';
  if (n.includes('right')) return 'R';
  return '';
}
function baseOf(n: string): string {
  return n.replace(/(^|_)(l|left|r|right)$/, '').replace(/^(l|left|r|right)_/, '').replace(/left|right/, '').replace(/^_+|_+$/g, '');
}

/** Nome qualquer → chave canônica (ou null). Aceita MPFB/Rigify/Mixamo e o próprio vocabulário canônico. */
export function canonicalOf(raw: string): BoneKey | null {
  const direct = raw.replace(/[^A-Za-z0-9]/g, '');
  const keys: BoneKey[] = ['hips', 'spine1', 'spine2', 'chest', 'neck1', 'neck2', 'neck3', 'head', 'clavL', 'clavR', 'upperArmL', 'upperArmR', 'foreArmL', 'foreArmR', 'handL', 'handR', 'fingerL', 'fingerR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR'];
  for (const k of keys) if (k.toLowerCase() === direct.toLowerCase()) return k;
  const n = normName(raw);
  const s = sideOf(n);
  const b = baseOf(n);
  if (!s) {
    if (/^(pelvis|hips?)$/.test(b)) return 'hips';
    if (/^spine(_?0?1)?$/.test(b)) return 'spine1';
    if (/^spine_?0?2$/.test(b)) return 'spine2';
    if (/^(spine_?0?3|chest|upper_?chest)$/.test(b)) return 'chest';
    if (/^neck(_?0?1)?$/.test(b)) return 'neck1';
    if (/^neck_?0?2$/.test(b)) return 'neck2';
    if (/^neck_?0?3$/.test(b)) return 'neck3';
    if (/^head$/.test(b)) return 'head';
    return null;
  }
  let k = '';
  if (/^(clavicle|shoulder)$/.test(b)) k = 'clav';
  else if (/^(upper_?arm|arm)$/.test(b)) k = 'upperArm';
  else if (/^(lower_?arm|fore_?arm)$/.test(b)) k = 'foreArm';
  else if (/^hand$/.test(b)) k = 'hand';
  else if (/^(middle_?0?1|middle_?finger_?0?1|hand_?middle_?0?1)$/.test(b)) k = 'finger';
  else if (/^(thigh|up_?leg|upper_?leg)$/.test(b)) k = 'thigh';
  else if (/^(calf|shin|lower_?leg|leg)$/.test(b)) k = 'shin';
  else if (/^foot$/.test(b)) k = 'foot';
  else if (/^(ball|toes?|toe_?base)$/.test(b)) k = 'toe';
  return k ? ((k + s) as BoneKey) : null;
}

// ------------------------------------------------------------------ matemática do rig (sem alocação por quadro)

const _mb = new THREE.Matrix4();
const _bp = new THREE.Vector3();
const _bs = new THREE.Vector3();
const _bc = new THREE.Vector3();
/** Quatérnio da base ortonormal (X→p, Y→s⊥p, Z→p×s). */
function basisQ(out: THREE.Quaternion, p: THREE.Vector3, s: THREE.Vector3): THREE.Quaternion {
  _bp.copy(p);
  if (_bp.lengthSq() < 1e-10) _bp.set(0, 1, 0);
  _bp.normalize();
  _bs.copy(s).addScaledVector(_bp, -s.dot(_bp));
  if (_bs.lengthSq() < 1e-8) {
    _bs.set(Math.abs(_bp.x) < 0.9 ? 1 : 0, Math.abs(_bp.x) < 0.9 ? 0 : 1, 0);
    _bs.addScaledVector(_bp, -_bs.dot(_bp));
  }
  _bs.normalize();
  _bc.crossVectors(_bp, _bs);
  _mb.makeBasis(_bp, _bs, _bc);
  return out.setFromRotationMatrix(_mb);
}

interface BoneInfo {
  bone: THREE.Bone;
  /** inverso da base local (eixo do osso, secundário) */
  qBinv: THREE.Quaternion;
  /** direção do osso (cabeça → filho) no espaço local */
  axis: THREE.Vector3;
  restQ: THREE.Quaternion;
  restP: THREE.Vector3;
  len: number;
}

const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _m4 = new THREE.Matrix4();

/**
 * Rig genérico. Trabalha em espaço de mundo: define a orientação de cada osso por um par de direções
 * (eixo do osso, direção secundária) e resolve braços/pernas por IK analítico de dois ossos com polo.
 * Funciona com qualquer esqueleto humanoide reconhecido por `canonicalOf` (MPFB, Mixamo, procedural).
 */
export class Rig {
  info: Partial<Record<BoneKey, BoneInfo>> = {};
  spine: BoneInfo[] = [];
  neck: BoneInfo[] = [];
  chains: BoneInfo[][] = [];
  upperLen = [0, 0]; foreLen = [0, 0]; thighLen = [0, 0]; shinLen = [0, 0];
  torsoLen = 0.6;
  height = 2;
  /** altura do tornozelo acima do chão em repouso */
  ankleH = 0.07;
  restFwd = new THREE.Vector3(0, 0, 1);
  restUp = new THREE.Vector3(0, 1, 0);
  restLeft = new THREE.Vector3(1, 0, 0);

  private constructor() { /* use Rig.build */ }

  /** Monta o rig a partir de ossos já identificados. O objeto raiz precisa estar em repouso (identidade + escala final). */
  static build(map: Partial<Record<BoneKey, THREE.Bone>>, gravityChains: THREE.Bone[][], root: THREE.Object3D): Rig | null {
    if (!map.chest) map.chest = map.spine2 ?? map.spine1;
    const need: BoneKey[] = ['hips', 'chest', 'head', 'upperArmL', 'upperArmR', 'foreArmL', 'foreArmR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];
    for (const k of need) if (!map[k]) return null;
    root.updateMatrixWorld(true);
    const r = new Rig();
    const wp = (b: THREE.Bone | undefined) => (b ? b.getWorldPosition(new THREE.Vector3()) : null);
    const P = (k: BoneKey) => wp(map[k])!;
    const hips = P('hips'), head = P('head');
    r.restUp.copy(head).sub(hips).normalize();
    r.restLeft.copy(P('upperArmL')).sub(P('upperArmR'));
    r.restLeft.addScaledVector(r.restUp, -r.restLeft.dot(r.restUp)).normalize();
    r.restFwd.crossVectors(r.restLeft, r.restUp).normalize();
    const fwd = r.restFwd, up = r.restUp, back = fwd.clone().negate();
    const mk = (k: BoneKey, child: THREE.Vector3 | null, fallbackDir: THREE.Vector3, sec: THREE.Vector3): void => {
      const b = map[k];
      if (!b) return;
      const p = b.getWorldPosition(new THREE.Vector3());
      const wq = b.getWorldQuaternion(new THREE.Quaternion());
      const dir = child ? child.clone().sub(p) : fallbackDir.clone();
      const len = dir.length();
      if (len < 1e-5) dir.copy(fallbackDir);
      dir.normalize();
      const inv = wq.clone().invert();
      const axis = dir.clone().applyQuaternion(inv).normalize();
      const s = sec.clone().applyQuaternion(inv);
      const qB = basisQ(new THREE.Quaternion(), axis, s);
      r.info[k] = { bone: b, qBinv: qB.clone().invert(), axis, restQ: b.quaternion.clone(), restP: b.position.clone(), len };
    };
    const spineKeys: BoneKey[] = (['hips', 'spine1', 'spine2', 'chest'] as BoneKey[]).filter((k) => map[k] && (k === 'hips' || k === 'chest' || map[k] !== map.chest));
    const neckKeys: BoneKey[] = (['neck1', 'neck2', 'neck3'] as BoneKey[]).filter((k) => map[k]);
    const torsoChain = [...spineKeys, ...neckKeys, 'head' as BoneKey];
    for (let i = 0; i < torsoChain.length; i++) {
      const k = torsoChain[i];
      const next = torsoChain[i + 1];
      mk(k, next ? P(next) : null, up, fwd);
    }
    // a cabeça aponta para cima (topo do crânio)
    for (const s of ['L', 'R'] as const) {
      mk(`upperArm${s}`, P(`foreArm${s}`), up.clone().negate(), back);
      mk(`foreArm${s}`, P(`hand${s}`), up.clone().negate(), back);
      const fa = P(`foreArm${s}`), hd = P(`hand${s}`);
      mk(`hand${s}`, map[`finger${s}`] ? P(`finger${s}`) : hd.clone().add(hd.clone().sub(fa).normalize().multiplyScalar(0.1)), hd.clone().sub(fa), fwd);
      mk(`thigh${s}`, P(`shin${s}`), up.clone().negate(), fwd);
      mk(`shin${s}`, P(`foot${s}`), up.clone().negate(), fwd);
      const ft = P(`foot${s}`);
      mk(`foot${s}`, map[`toe${s}`] ? P(`toe${s}`) : ft.clone().addScaledVector(fwd, 0.14).addScaledVector(up, -0.06), fwd, up);
    }
    r.spine = spineKeys.map((k) => r.info[k]!).filter(Boolean);
    r.neck = neckKeys.map((k) => r.info[k]!).filter(Boolean);
    const sides = ['L', 'R'] as const;
    sides.forEach((s, i) => {
      r.upperLen[i] = r.info[`upperArm${s}`]!.len;
      r.foreLen[i] = r.info[`foreArm${s}`]!.len;
      r.thighLen[i] = r.info[`thigh${s}`]!.len;
      r.shinLen[i] = r.info[`shin${s}`]!.len;
    });
    const shoulders = P('upperArmL').add(P('upperArmR')).multiplyScalar(0.5);
    r.torsoLen = shoulders.distanceTo(hips);
    const footY = Math.min(P('footL').dot(up), P('footR').dot(up));
    r.ankleH = Math.max(0.03, Math.min(0.15, footY - (wp(map.toeL)?.dot(up) ?? footY - 0.06)));
    r.height = head.dot(up) - footY + r.ankleH + (r.info.head?.len ?? 0.2) + 0.12;
    // cadeias de gravidade (cabelo, terço)
    for (const ch of gravityChains) {
      const out: BoneInfo[] = [];
      for (let i = 0; i < ch.length; i++) {
        const b = ch[i];
        const p = b.getWorldPosition(new THREE.Vector3());
        const nxt = ch[i + 1] ? ch[i + 1].getWorldPosition(new THREE.Vector3()) : null;
        const prev = i > 0 ? ch[i - 1].getWorldPosition(new THREE.Vector3()) : null;
        const dir = nxt ? nxt.sub(p) : prev ? p.clone().sub(prev) : up.clone().negate();
        if (dir.lengthSq() < 1e-8) dir.set(0, -1, 0);
        dir.normalize();
        const wq = b.getWorldQuaternion(new THREE.Quaternion());
        const axis = dir.applyQuaternion(wq.invert()).normalize();
        out.push({ bone: b, qBinv: new THREE.Quaternion(), axis, restQ: b.quaternion.clone(), restP: b.position.clone(), len: 0 });
      }
      if (out.length) r.chains.push(out);
    }
    return r;
  }

  /** Define a rotação de mundo de um osso (o pai é atualizado antes). */
  private setWorldQ(b: THREE.Bone, q: THREE.Quaternion): void {
    const parent = b.parent;
    if (parent) {
      parent.getWorldQuaternion(_q2);
      b.quaternion.copy(_q2.invert()).multiply(q);
    } else b.quaternion.copy(q);
  }

  /** Orienta o osso para que seu eixo aponte para `p` e o secundário de repouso para `s` (mundo). */
  setFrame(i: BoneInfo | undefined, p: THREE.Vector3, s: THREE.Vector3): void {
    if (!i) return;
    basisQ(_q1, p, s).multiply(i.qBinv);
    this.setWorldQ(i.bone, _q1);
  }

  /** Posição de mundo de um osso (atualiza a cadeia). */
  worldPos(k: BoneKey, out: THREE.Vector3): THREE.Vector3 {
    const i = this.info[k];
    if (!i) return out.set(0, 0, 0);
    return i.bone.getWorldPosition(out);
  }

  /** Coloca o quadril numa posição de mundo. */
  setHips(p: THREE.Vector3): void {
    const i = this.info.hips!;
    const parent = i.bone.parent;
    if (!parent) { i.bone.position.copy(p); return; }
    parent.updateWorldMatrix(true, false);
    _m4.copy(parent.matrixWorld).invert();
    i.bone.position.copy(p).applyMatrix4(_m4);
  }

  /**
   * Tronco, pescoço e cabeça. `spineDir`: quadril → ombros; `belly`: frente do tronco.
   * `arch` (rad) ergue o peito para trás; `fold` (rad) dobra pescoço+cabeça para trás (165° = cabeça caída
   * sobre as costas, rosto virado para trás); `twist` gira a cabeça no próprio eixo; `tilt` inclina de lado.
   */
  setTorso(hips: THREE.Vector3, spineDir: THREE.Vector3, belly: THREE.Vector3, arch: number, fold: number, twist: number, tilt = 0): void {
    this.setHips(hips);
    // eixo lateral do tronco: esquerda = eixo × frente
    _v3.copy(spineDir).normalize();
    _v4.copy(belly).addScaledVector(_v3, -belly.dot(_v3)).normalize();
    const left = _v1.crossVectors(_v3, _v4).normalize();
    const n = this.spine.length;
    for (let k = 0; k < n; k++) {
      const a = k === 0 ? 0 : (arch * k) / Math.max(1, n - 1);
      _qa.setFromAxisAngle(left, -a);
      _v2.copy(_v3).applyQuaternion(_qa);
      const sx = _bc.copy(_v4).applyQuaternion(_qa);
      this.setFrame(this.spine[k], _v2, sx);
    }
    // pescoço: dobra progressiva; cabeça completa a dobra
    const nk = this.neck.length;
    const w = nk === 3 ? [0.22, 0.55, 0.85] : nk === 2 ? [0.35, 0.75] : nk === 1 ? [0.55] : [];
    for (let k = 0; k < nk; k++) {
      _qa.setFromAxisAngle(left, -(arch + fold * w[k]));
      _v2.copy(_v3).applyQuaternion(_qa);
      const sx = _bc.copy(_v4).applyQuaternion(_qa);
      this.setFrame(this.neck[k], _v2, sx);
    }
    _qa.setFromAxisAngle(left, -(arch + fold));
    _v2.copy(_v3).applyQuaternion(_qa); // topo do crânio
    const face = _bc.copy(_v4).applyQuaternion(_qa);
    if (twist !== 0) { _q1.setFromAxisAngle(_v2, twist); face.applyQuaternion(_q1); }
    if (tilt !== 0) { _v1.crossVectors(_v2, face).normalize(); _q1.setFromAxisAngle(face, tilt); _v2.applyQuaternion(_q1); }
    const face2 = _v4.copy(face);
    this.setFrame(this.info.head, _v2, face2);
  }

  /** IK de dois ossos: braço (side 0 = esquerdo, 1 = direito). `handDir`/`handSec` orientam a mão. */
  setArm(side: number, target: THREE.Vector3, pole: THREE.Vector3, handDir: THREE.Vector3, handSec: THREE.Vector3): void {
    const s = side === 0 ? 'L' : 'R';
    this.limb(this.info[`upperArm${s}`], this.info[`foreArm${s}`], this.upperLen[side], this.foreLen[side], target, pole);
    this.setFrame(this.info[`hand${s}`], handDir, handSec);
  }

  setLeg(side: number, target: THREE.Vector3, pole: THREE.Vector3, footDir: THREE.Vector3, footUp: THREE.Vector3): void {
    const s = side === 0 ? 'L' : 'R';
    this.limb(this.info[`thigh${s}`], this.info[`shin${s}`], this.thighLen[side], this.shinLen[side], target, pole);
    this.setFrame(this.info[`foot${s}`], footDir, footUp);
  }

  private readonly _a = new THREE.Vector3();
  private readonly _d = new THREE.Vector3();
  private readonly _po = new THREE.Vector3();
  private readonly _mid = new THREE.Vector3();
  private readonly _end = new THREE.Vector3();
  private limb(up: BoneInfo | undefined, lo: BoneInfo | undefined, l1: number, l2: number, target: THREE.Vector3, pole: THREE.Vector3): void {
    if (!up || !lo) return;
    const a = up.bone.getWorldPosition(this._a);
    const d = this._d.copy(target).sub(a);
    let dist = d.length();
    if (dist < 1e-4) { d.set(0, -1, 0); dist = 1e-4; }
    d.divideScalar(dist);
    dist = Math.min(Math.max(dist, Math.abs(l1 - l2) + 0.01), (l1 + l2) * 0.999);
    const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const po = this._po.copy(pole).addScaledVector(d, -pole.dot(d));
    if (po.lengthSq() < 1e-8) po.set(d.y, -d.x, 0.3);
    po.normalize();
    const mid = this._mid.copy(a).addScaledVector(d, x).addScaledVector(po, h);
    const end = this._end.copy(a).addScaledVector(d, dist);
    _v2.copy(mid).sub(a);
    this.setFrame(up, _v2, po);
    _v2.copy(end).sub(mid);
    this.setFrame(lo, _v2, po);
  }

  /**
   * Cadeias de gravidade (cabelo, terço): cada osso aponta para `gravity` (+ balanço).
   * `sway(i, k, out)` pode somar um desvio por cadeia/osso.
   */
  setGravityChains(gravity: THREE.Vector3, sway: (chain: number, bone: number, out: THREE.Vector3) => void, stiff = 1): void {
    for (let c = 0; c < this.chains.length; c++) {
      const ch = this.chains[c];
      for (let k = 0; k < ch.length; k++) {
        const i = ch[k];
        i.bone.quaternion.copy(i.restQ);
        i.bone.getWorldQuaternion(_q1);
        _v2.copy(i.axis).applyQuaternion(_q1);
        _v3.copy(gravity);
        sway(c, k, _v3);
        _v3.normalize();
        _qa.setFromUnitVectors(_v2, _v3);
        if (stiff < 1 || k === 0) _qa.slerp(_q2.identity(), k === 0 ? 1 - 0.85 * stiff : 1 - stiff);
        _q1.premultiply(_qa);
        this.setWorldQ(i.bone, _q1);
      }
    }
  }

  /** Volta todos os ossos conhecidos ao repouso local. */
  resetRest(): void {
    for (const i of Object.values(this.info)) { if (!i) continue; i.bone.quaternion.copy(i.restQ); i.bone.position.copy(i.restP); }
  }
}

// ------------------------------------------------------------------ construtor de geometria (vértices coloridos, pele rígida opcional)

class GeoAcc {
  pos: number[] = []; nrm: number[] = []; col: number[] = []; si: number[] = []; sw: number[] = []; idx: number[] = [];
  private nm = new THREE.Matrix3();
  private c = new THREE.Color();
  /**
   * Acrescenta uma geometria transformada por `m`. `skin(p)` devolve [osso0, osso1, peso0] para pele (ou null).
   * `jitter` desloca vértices aleatoriamente (bainha rasgada, dobras).
   */
  add(g: THREE.BufferGeometry, m: THREE.Matrix4, color: number | THREE.Color, skin: ((p: THREE.Vector3) => [number, number, number]) | null = null, shade?: (p: THREE.Vector3, c: THREE.Color) => void): void {
    const geo = g.index ? g : g;
    const pa = geo.getAttribute('position') as THREE.BufferAttribute;
    const na = geo.getAttribute('normal') as THREE.BufferAttribute;
    this.nm.getNormalMatrix(m);
    const base = this.pos.length / 3;
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m);
      n.fromBufferAttribute(na, i).applyMatrix3(this.nm).normalize();
      this.pos.push(v.x, v.y, v.z);
      this.nrm.push(n.x, n.y, n.z);
      this.c.set(color);
      if (shade) shade(v, this.c);
      this.col.push(this.c.r, this.c.g, this.c.b);
      if (skin) {
        const [b0, b1, w0] = skin(v);
        this.si.push(b0, b1, 0, 0);
        this.sw.push(w0, 1 - w0, 0, 0);
      }
    }
    if (geo.index) {
      const ia = geo.index;
      for (let i = 0; i < ia.count; i++) this.idx.push(base + ia.getX(i));
    } else for (let i = 0; i < pa.count; i++) this.idx.push(base + i);
    g.dispose();
  }
  build(skinned: boolean): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (skinned) {
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    }
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const Y = new THREE.Vector3(0, 1, 0);
/** Matriz que leva o eixo Y unitário (centrado) ao segmento a→b, com escala radial opcional. */
function segM(a: THREE.Vector3, b: THREE.Vector3, sx = 1, sz = 1, roll = 0): THREE.Matrix4 {
  const d = b.clone().sub(a);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(Y, d.normalize());
  if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(Y, roll));
  return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(sx, len, sz));
}
function atM(p: THREE.Vector3, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0): THREE.Matrix4 {
  return new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Cilindro unitário (altura 1) afunilado. */
const cyl = (r0: number, r1: number, seg = 8, open = false, hs = 1) => new THREE.CylinderGeometry(r1, r0, 1, seg, hs, open);
const sph = (r: number, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);

function hash(i: number): number { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

// ------------------------------------------------------------------ substituto: a Pisadeira (esqueleto próprio, uma malha com pele rígida)

function buildCreatureFallback(): Actor {
  const root = new THREE.Group();
  root.name = 'creature';
  const bones: THREE.Bone[] = [];
  const byName: Record<string, THREE.Bone> = {};
  const restW = new Map<THREE.Bone, THREE.Vector3>();
  const mkBone = (name: string, world: THREE.Vector3, parent: THREE.Bone | null): THREE.Bone => {
    const b = new THREE.Bone();
    b.name = name;
    const pw = parent ? restW.get(parent)! : new THREE.Vector3();
    b.position.copy(world).sub(pw);
    if (parent) parent.add(b);
    restW.set(b, world.clone());
    bones.push(b);
    byName[name] = b;
    return b;
  };
  // repouso: de pé, de frente para +Z, esquerda = +X; ~2,0 m, braços longos, perna esquerda mais curta
  const J = {
    hips: V(0, 1.0, 0), spine: V(0, 1.19, -0.01), chest: V(0, 1.38, -0.02),
    neck1: V(0, 1.6, -0.02), neck2: V(0, 1.68, -0.01), head: V(0, 1.76, 0), top: V(0, 2.0, 0.02),
  };
  const hips = mkBone('pelvis', J.hips, null);
  const spine = mkBone('spine_01', J.spine, hips);
  const chest = mkBone('spine_03', J.chest, spine);
  const neck1 = mkBone('neck_01', J.neck1, chest);
  const neck2 = mkBone('neck_02', J.neck2, neck1);
  const head = mkBone('head', J.head, neck2);
  const arm: Record<string, THREE.Vector3[]> = {};
  const leg: Record<string, THREE.Vector3[]> = {};
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    const sh = V(0.19 * s, 1.565, -0.03);
    const ang = 0.2;
    const el = sh.clone().add(V(Math.sin(ang) * 0.41 * s, -Math.cos(ang) * 0.41, 0.0));
    const wr = el.clone().add(V(Math.sin(ang) * 0.42 * s, -Math.cos(ang) * 0.42, 0.02));
    const tip = wr.clone().add(V(Math.sin(ang) * 0.27 * s, -Math.cos(ang) * 0.27, 0.02));
    const clav = mkBone(`clavicle_${k}`, V(0.04 * s, 1.56, -0.02), chest);
    const ua = mkBone(`upperarm_${k}`, sh, clav);
    const fa = mkBone(`lowerarm_${k}`, el, ua);
    const hd = mkBone(`hand_${k}`, wr, fa);
    mkBone(`middle_01_${k}`, wr.clone().lerp(tip, 0.4), hd);
    arm[k] = [sh, el, wr, tip];
    const shin = s > 0 ? 0.41 : 0.43; // manca da perna esquerda
    const th = V(0.1 * s, 0.96, 0);
    const kn = V(0.11 * s, 0.5, 0.01);
    const an = V(0.11 * s, 0.5 - shin, -0.02);
    const toe = an.clone().add(V(0, -0.05, 0.19));
    const t = mkBone(`thigh_${k}`, th, hips);
    const c = mkBone(`calf_${k}`, kn, t);
    const f = mkBone(`foot_${k}`, an, c);
    mkBone(`ball_${k}`, toe, f);
    leg[k] = [th, kn, an, toe];
  }
  // cabelo: mechas em volta da nuca/lados + duas sobre o rosto; terço no pescoço
  const hairRoots: { p: THREE.Vector3; len: number }[] = [];
  const nH = 11;
  for (let i = 0; i < nH; i++) {
    const a = i < 9 ? Math.PI * (0.32 + (1.36 * i) / 8) : (i === 9 ? -0.25 : 0.25); // costas/lados; 9,10 = frente
    const r = 0.095;
    const p = V(Math.sin(a) * r * (i < 9 ? 1 : 0.6), 1.93 - (i < 9 ? 0.03 * Math.abs(Math.cos(a)) : 0), Math.cos(a) * r);
    hairRoots.push({ p, len: 0.62 + hash(i) * 0.22 });
  }
  const hairChains: THREE.Bone[][] = [];
  hairRoots.forEach((h, i) => {
    const b1 = mkBone(`hair_${i}_01`, h.p, head);
    const b2 = mkBone(`hair_${i}_02`, h.p.clone().add(V(0, -h.len * 0.34, 0)), b1);
    const b3 = mkBone(`hair_${i}_03`, h.p.clone().add(V(0, -h.len * 0.68, 0)), b2);
    hairChains.push([b1, b2, b3]);
  });
  const r1 = mkBone('rosary_01', V(0, 1.58, 0.07), neck1);
  const r2 = mkBone('rosary_02', V(0, 1.44, 0.1), r1);
  hairChains.push([r1, r2]);

  root.add(hips);
  root.updateMatrixWorld(true);
  const bi = (b: THREE.Bone) => bones.indexOf(b);
  const rigid = (b: THREE.Bone) => { const i = bi(b); return () => [i, i, 1] as [number, number, number]; };

  // ---- geometria (em repouso, mundo = espaço de ligação)
  const acc = new GeoAcc();
  const SKIN = new THREE.Color(0x353a3b), GOWN = new THREE.Color(0x3a3a2a), HEM = new THREE.Color(0x231f16);
  const SCARF = 0x0b0a09, HAIR = new THREE.Color(0x8f8c82), NAIL = 0x0e0c0a, BEAD = 0x45201a;
  const mottled = (k: number) => (p: THREE.Vector3, c: THREE.Color) => { const n = Math.sin(p.x * 31 + p.y * 17) * Math.sin(p.z * 23 - p.y * 11); c.multiplyScalar(1 + n * k); };
  const lodo = (p: THREE.Vector3, c: THREE.Color) => { // lodo mais escuro de baixo para cima (linha da cheia)
    const t = THREE.MathUtils.clamp((1.15 - p.y) / 0.6, 0, 1);
    c.lerp(HEM, t * 0.7);
    c.multiplyScalar(1 + Math.sin(p.x * 40 + p.y * 9) * Math.sin(p.z * 37) * 0.12);
  };
  // quadril e camisola
  acc.add(sph(0.14, 12, 8), atM(V(0, 1.0, -0.01), 1.1, 0.8, 0.85), GOWN, rigid(hips), lodo);
  {
    const g = new THREE.CylinderGeometry(0.15, 0.22, 1, 12, 4, true);
    const pa = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) {
      const y = pa.getY(i);
      if (y < -0.49) pa.setY(i, y - hash(i * 3.1) * 0.35); // bainha rasgada
      pa.setX(i, pa.getX(i) * (1 + (hash(i) - 0.5) * 0.12));
    }
    g.computeVertexNormals();
    acc.add(g, atM(V(0, 0.8, 0), 1, 0.42, 0.9), GOWN, rigid(hips), lodo);
  }
  acc.add(cyl(0.1, 0.115, 10), segM(V(0, 1.0, -0.01), V(0, 1.4, -0.02), 1, 0.82), GOWN, rigid(spine), lodo);
  acc.add(cyl(0.12, 0.14, 10), segM(V(0, 1.3, -0.02), V(0, 1.6, -0.03), 1, 0.72), GOWN, rigid(chest), mottled(0.1));
  acc.add(sph(0.09, 10, 6), atM(V(0, 1.47, -0.1), 1.7, 0.95, 0.55), GOWN, rigid(chest), mottled(0.1)); // escápulas / corcova
  acc.add(cyl(0.045, 0.045, 8), segM(V(-0.2, 1.57, -0.03), V(0.2, 1.57, -0.03)), GOWN, rigid(chest));
  // pescoço comprido e cabeça
  acc.add(cyl(0.042, 0.036, 8), segM(V(0, 1.55, -0.02), V(0, 1.7, -0.015)), SKIN, rigid(neck1), mottled(0.15));
  acc.add(cyl(0.036, 0.034, 8), segM(V(0, 1.66, -0.015), V(0, 1.82, 0)), SKIN, rigid(neck2), mottled(0.15));
  acc.add(sph(0.104, 12, 10), atM(V(0, 1.88, 0.01), 0.86, 1.12, 1), SKIN, rigid(head), mottled(0.2));
  acc.add(sph(0.05, 8, 6), atM(V(0, 1.78, 0.07), 0.9, 1.2, 0.6), 0x080707, rigid(head)); // boca aberta (escuro)
  {
    const g = new THREE.SphereGeometry(0.113, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
    acc.add(g, atM(V(0, 1.9, -0.015), 0.9, 1.05, 1.02, -0.5, 0, 0), SCARF, rigid(head)); // lenço preto apodrecido
  }
  // braços e mãos (dedos longos, unhas escuras)
  for (const k of ['l', 'r']) {
    const [sh, el, wr, tip] = arm[k];
    const s = k === 'l' ? 1 : -1;
    const ua = byName[`upperarm_${k}`], fa = byName[`lowerarm_${k}`], hd = byName[`hand_${k}`];
    acc.add(sph(0.05, 8, 6), atM(sh), GOWN, rigid(ua));
    acc.add(cyl(0.042, 0.033, 8), segM(sh, el), SKIN, rigid(ua), mottled(0.15));
    acc.add(sph(0.034, 8, 6), atM(el), SKIN, rigid(fa));
    acc.add(cyl(0.032, 0.024, 8), segM(el, wr), SKIN, rigid(fa), mottled(0.15));
    const dir = tip.clone().sub(wr).normalize();
    const palmEnd = wr.clone().addScaledVector(dir, 0.1);
    acc.add(new THREE.BoxGeometry(1, 1, 1), segM(wr, palmEnd, 0.075, 0.025, 0), SKIN, rigid(hd));
    const side = new THREE.Vector3(0, 0, 1);
    for (let f = 0; f < 4; f++) {
      const off = (f - 1.5) * 0.019;
      const base = palmEnd.clone().addScaledVector(side, off * 0.2).add(V(off * 0.9 * -s * 0, 0, off));
      const ftip = base.clone().addScaledVector(dir, 0.16 + (f === 1 ? 0.02 : 0) - (f === 3 ? 0.03 : 0)).add(V(0, 0, off * 0.8));
      acc.add(cyl(0.008, 0.006, 5), segM(base, ftip), SKIN, rigid(hd));
      acc.add(cyl(0.006, 0.003, 4), segM(ftip, ftip.clone().addScaledVector(dir, 0.025)), NAIL, rigid(hd));
    }
    const tb = wr.clone().addScaledVector(dir, 0.04).add(V(0, 0, 0.035));
    acc.add(cyl(0.009, 0.006, 5), segM(tb, tb.clone().addScaledVector(dir, 0.09).add(V(0, 0, 0.03))), SKIN, rigid(hd));
    // pernas
    const [th, kn, an, toe] = leg[k];
    const t = byName[`thigh_${k}`], c = byName[`calf_${k}`], ft = byName[`foot_${k}`];
    acc.add(cyl(0.064, 0.048, 8), segM(th, kn), GOWN, rigid(t), lodo);
    acc.add(sph(0.045, 8, 6), atM(kn), SKIN, rigid(c));
    acc.add(cyl(0.042, 0.03, 8), segM(kn, an), SKIN, rigid(c), mottled(0.2));
    acc.add(new THREE.BoxGeometry(1, 1, 1), segM(an.clone().add(V(0, -0.02, -0.03)), toe, 0.07, 0.04, 0), SKIN, rigid(ft));
    for (let f = 0; f < 3; f++) {
      const b = toe.clone().add(V((f - 1) * 0.02, -0.005, -0.01));
      acc.add(cyl(0.008, 0.005, 4), segM(b, b.clone().add(V(0, -0.012, 0.05))), SKIN, rigid(ft));
    }
  }
  // cabelo: duas fitas cruzadas por mecha, pele mesclada ao longo da cadeia
  hairRoots.forEach((h, i) => {
    const [b1, b2, b3] = hairChains[i];
    const i1 = bi(b1), i2 = bi(b2), i3 = bi(b3);
    const skin = (p: THREE.Vector3): [number, number, number] => {
      const u = THREE.MathUtils.clamp((h.p.y - p.y) / h.len, 0, 1) * 3;
      if (u < 1) return [i1, i2, 1 - u * 0.35];
      if (u < 2) return [i2, i3, 1 - (u - 1) * 0.45];
      return [i3, i3, 1];
    };
    for (let c = 0; c < 2; c++) {
      const w = 0.05 + hash(i * 7 + c) * 0.035;
      const g = new THREE.PlaneGeometry(w, h.len, 1, 6);
      const pa = g.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k < pa.count; k++) {
        const y = pa.getY(k);
        const u = 0.5 - y / h.len; // 0 raiz .. 1 ponta
        pa.setX(k, pa.getX(k) * (1 - u * 0.6) + Math.sin(u * 7 + i) * 0.012);
        pa.setZ(k, Math.sin(u * 5 + i * 1.7) * 0.015);
      }
      g.computeVertexNormals();
      const m = new THREE.Matrix4().compose(h.p.clone().add(V(0, -h.len / 2, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(h.p.x, h.p.z) + c * Math.PI / 2, 0)), new THREE.Vector3(1, 1, 1));
      acc.add(g, m, HAIR, skin, (p, col) => { col.multiplyScalar(0.75 + 0.35 * THREE.MathUtils.clamp((p.y - 1.2) / 0.7, 0, 1) + (hash(p.x * 100) - 0.5) * 0.1); });
    }
  });
  // terço (lágrimas-de-nossa-senhora) e cruz
  {
    const ia = bi(r1), ib = bi(r2);
    for (let k = 0; k < 14; k++) {
      const u = k / 13;
      const p = V(Math.sin(u * Math.PI) * 0.06 - 0.0, 1.58 - u * 0.15 - Math.sin(u * Math.PI) * 0.03, 0.07 + u * 0.03);
      acc.add(sph(0.011, 6, 4), atM(p), BEAD, () => [ia, ib, 1 - u * 0.8]);
    }
    acc.add(new THREE.BoxGeometry(0.008, 0.05, 0.006), atM(V(0, 1.41, 0.1)), 0x2a1f16, () => [ib, ib, 1]);
    acc.add(new THREE.BoxGeometry(0.03, 0.008, 0.006), atM(V(0, 1.425, 0.1)), 0x2a1f16, () => [ib, ib, 1]);
  }
  const geo = acc.build(true);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0, side: THREE.DoubleSide });
  mat.name = 'creature_fallback';
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.name = 'creature_body';
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  root.add(mesh);
  root.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones);
  mesh.bind(skel, mesh.matrixWorld);
  return finishActor(root, [], true, byName, hairChains);
}

// ------------------------------------------------------------------ substitutos: Lúcia (deitada sob cobertor) e Miro (sentado, boné, cadeira de plástico)

function staticMesh(acc: GeoAcc, name: string, rough = 0.85): THREE.Mesh {
  const m = new THREE.Mesh(acc.build(false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0 }));
  m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function buildLuciaFallback(): Actor {
  // deitada de costas ao longo de +Z local (cabeça em +Z), sobre o assoalho (y = 0)
  const root = new THREE.Group();
  root.name = 'lucia';
  const body = new GeoAcc();
  const SKIN = 0x6a4a3a, HAIRC = 0x15110f, SHIRT = 0x56606a;
  body.add(new THREE.BoxGeometry(0.5, 0.07, 0.34), atM(V(0, 0.035, 0.82)), 0x6f6658); // trouxa de pano como travesseiro
  body.add(sph(0.1, 12, 10), atM(V(0, 0.16, 0.8), 0.86, 0.82, 1.06), SKIN);
  body.add(sph(0.11, 10, 8), atM(V(0, 0.13, 0.86), 1.05, 0.7, 1.1), HAIRC);
  body.add(new THREE.BoxGeometry(0.42, 0.03, 0.3), atM(V(0, 0.08, 0.96), 1, 1, 1, 0.05, 0, 0), HAIRC); // cabelo espalhado
  body.add(cyl(0.04, 0.04, 8), segM(V(0, 0.12, 0.7), V(0, 0.13, 0.62)), SKIN);
  // braço fora do cobertor, sobre o peito
  body.add(cyl(0.042, 0.036, 8), segM(V(0.2, 0.14, 0.56), V(0.17, 0.2, 0.3)), SHIRT);
  body.add(cyl(0.034, 0.028, 8), segM(V(0.17, 0.2, 0.3), V(0.02, 0.24, 0.36)), SHIRT);
  body.add(new THREE.BoxGeometry(0.07, 0.025, 0.1), atM(V(-0.02, 0.25, 0.38), 1, 1, 1, 0, 0.9, 0), SKIN);
  const blanket = new GeoAcc();
  {
    const nx = 22, nz = 34, x0 = -0.5, x1 = 0.5, z0 = -1.06, z1 = 0.66;
    const bumps: [number, number, number, number, number][] = [
      [0, 0.32, 0.23, 0.4, 0.21], [0, -0.12, 0.21, 0.24, 0.18], [0.1, -0.56, 0.09, 0.4, 0.13], [-0.1, -0.56, 0.09, 0.4, 0.13],
      [0.11, -0.9, 0.07, 0.07, 0.17], [-0.11, -0.9, 0.07, 0.07, 0.17], [-0.2, 0.3, 0.08, 0.25, 0.14],
    ];
    const hgt = (x: number, z: number) => {
      let hh = 0.012;
      for (const [bx, bz, rx, rz, bh] of bumps) {
        const t = 1 - ((x - bx) / (rx + 0.12)) ** 2 - ((z - bz) / (rz + 0.12)) ** 2;
        if (t > 0) hh = Math.max(hh, bh * Math.sqrt(t) * (t > 0.3 ? 1 : 0.6 + t * 1.3));
      }
      return hh + Math.sin(x * 23 + z * 6) * 0.008 + Math.sin(z * 17 - x * 4) * 0.006;
    };
    const g = new THREE.PlaneGeometry(1, 1, nx, nz);
    g.rotateX(-Math.PI / 2);
    const pa = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) {
      const x = x0 + (pa.getX(i) + 0.5) * (x1 - x0), z = z0 + (pa.getZ(i) + 0.5) * (z1 - z0);
      pa.setXYZ(i, x, hgt(x, z), z);
    }
    g.computeVertexNormals();
    blanket.add(g, new THREE.Matrix4(), 0x4a2c2a, null, (p, c) => { const s = Math.sin(p.x * 30) * Math.sin(p.z * 30); c.multiplyScalar(0.85 + (s > 0.4 ? 0.25 : 0)); });
  }
  root.add(staticMesh(body, 'lucia_body', 0.8));
  const bl = staticMesh(blanket, 'blanket', 0.95);
  (bl.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  root.add(bl);
  const bones = attachPoints(root, { head: V(0, 0.16, 0.8), chest: V(0, 0.24, 0.32) });
  const a = finishActor(root, [], true, bones, []);
  let t = Math.random() * 10;
  a.update = (dt: number) => { t += dt; bl.scale.y = 1 + Math.sin(t * 1.9) * 0.035; }; // respiração curta
  return a;
}

function buildChair(): THREE.Mesh {
  const acc = new GeoAcc();
  const PL = 0xa49e8f;
  acc.add(new THREE.BoxGeometry(0.46, 0.035, 0.44), atM(V(0, 0.43, 0)), PL);
  acc.add(new THREE.BoxGeometry(0.46, 0.42, 0.03), atM(V(0, 0.68, -0.23), 1, 1, 1, -0.16, 0, 0), PL);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) acc.add(cyl(0.022, 0.018, 6), segM(V(0.2 * sx, 0.43, 0.19 * sz), V(0.23 * sx, 0, 0.23 * sz)), PL);
  for (const sx of [-1, 1]) {
    acc.add(new THREE.BoxGeometry(0.04, 0.025, 0.4), atM(V(0.23 * sx, 0.62, -0.01)), PL);
    acc.add(cyl(0.015, 0.015, 6), segM(V(0.23 * sx, 0.43, 0.17), V(0.23 * sx, 0.62, 0.17)), PL);
  }
  const m = staticMesh(acc, 'chair', 0.55);
  return m;
}

function buildMiroFallback(): Actor {
  // sentado numa cadeira de plástico, de frente para +Z local, boné, cabeça baixa (não olha nos olhos)
  const root = new THREE.Group();
  root.name = 'miro';
  root.add(buildChair());
  const acc = new GeoAcc();
  const SKIN = 0x4f3628, SHIRT = 0x4a5562, PANTS = 0x37352f, BOOT = 0x1c1712, CAP = 0x5e2a20;
  for (const s of [-1, 1]) {
    acc.add(cyl(0.075, 0.065, 8), segM(V(0.1 * s, 0.5, -0.04), V(0.12 * s, 0.5, 0.38)), PANTS);
    acc.add(sph(0.062, 8, 6), atM(V(0.12 * s, 0.5, 0.38)), PANTS);
    acc.add(cyl(0.058, 0.048, 8), segM(V(0.12 * s, 0.5, 0.38), V(0.13 * s, 0.09, 0.42)), PANTS);
    acc.add(new THREE.BoxGeometry(0.1, 0.09, 0.24), atM(V(0.13 * s, 0.045, 0.47)), BOOT);
    // braços: ombro → cotovelo → mão sobre a coxa
    acc.add(sph(0.06, 8, 6), atM(V(0.2 * s, 0.95, -0.09)), SHIRT);
    acc.add(cyl(0.05, 0.044, 8), segM(V(0.2 * s, 0.95, -0.09), V(0.24 * s, 0.71, 0.02)), SHIRT);
    acc.add(cyl(0.042, 0.034, 8), segM(V(0.24 * s, 0.71, 0.02), V(0.16 * s, 0.59, 0.28)), SHIRT);
    acc.add(new THREE.BoxGeometry(0.08, 0.035, 0.11), atM(V(0.15 * s, 0.575, 0.33), 1, 1, 1, 0.1, 0, 0), SKIN);
  }
  acc.add(sph(0.16, 12, 8), atM(V(0, 0.55, -0.06), 1.15, 0.6, 1), PANTS);
  acc.add(cyl(0.16, 0.19, 12), segM(V(0, 0.52, -0.07), V(0, 0.98, -0.1), 1, 0.72), SHIRT);
  acc.add(sph(0.13, 10, 8), atM(V(0, 0.68, 0.02), 1.1, 1, 0.9), SHIRT); // barriga
  acc.add(cyl(0.05, 0.048, 8), segM(V(0, 0.97, -0.09), V(0, 1.08, -0.06)), SKIN);
  const hp = V(0, 1.15, -0.02);
  acc.add(sph(0.104, 12, 10), atM(hp, 0.9, 1.05, 1, 0.35, 0, 0), SKIN);
  acc.add(new THREE.SphereGeometry(0.112, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), atM(hp.clone().add(V(0, 0.035, -0.005)), 0.95, 0.9, 1.0, 0.35, 0, 0), CAP);
  acc.add(new THREE.BoxGeometry(0.17, 0.012, 0.11), atM(hp.clone().add(V(0, 0.02, 0.13)), 1, 1, 1, 0.5, 0, 0), CAP);
  root.add(staticMesh(acc, 'miro_body', 0.85));
  const bones = attachPoints(root, { head: hp, chest: V(0, 0.85, -0.04) });
  return finishActor(root, [], true, bones, []);
}

function attachPoints(root: THREE.Object3D, pts: Record<string, THREE.Vector3>): Record<string, THREE.Bone> {
  const out: Record<string, THREE.Bone> = {};
  for (const [k, p] of Object.entries(pts)) {
    const b = new THREE.Bone();
    b.name = k;
    b.position.copy(p);
    root.add(b);
    out[k] = b;
  }
  return out;
}

// ------------------------------------------------------------------ montagem do Actor

function finishActor(root: THREE.Object3D, anims: THREE.AnimationClip[], fallback: boolean, named: Record<string, THREE.Bone>, gravity: THREE.Bone[][], rigMap?: Record<string, string> | null): Actor {
  const clips: Record<string, THREE.AnimationClip> = {};
  for (const c of anims) {
    const n = (c.name.split('|').pop() ?? c.name).toLowerCase();
    clips[n] = c;
    clips[c.name] = c;
  }
  const mixer = anims.length ? new THREE.AnimationMixer(root) : null;
  let current: THREE.AnimationAction | null = null;
  // ossos: nomes crus + canônicos
  const bones: Record<string, THREE.Bone> = {};
  const canon: Partial<Record<BoneKey, THREE.Bone>> = {};
  const all: THREE.Bone[] = [];
  root.traverse((o) => { if ((o as THREE.Bone).isBone) all.push(o as THREE.Bone); });
  for (const b of all) bones[b.name] = b;
  for (const [k, b] of Object.entries(named)) bones[k] = b;
  if (rigMap) {
    for (const [k, v] of Object.entries(rigMap)) {
      if (typeof v !== 'string') continue;
      const b = all.find((x) => x.name === v) ?? all.find((x) => normName(x.name) === normName(v));
      const ck = canonicalOf(k) ?? canonicalOf(v);
      if (b && ck && !canon[ck]) canon[ck] = b;
    }
  }
  for (const b of all) {
    const ck = canonicalOf(b.name);
    if (ck && !canon[ck]) canon[ck] = b;
  }
  for (const [k, b] of Object.entries(canon)) if (b) bones[k] = b;
  // cadeias de gravidade (cabelo/terço) se não informadas
  if (!gravity.length) {
    const isG = (b: THREE.Object3D) => /hair|rosary|terco|ter[çc]o/i.test(b.name);
    for (const b of all) {
      if (!isG(b) || (b.parent && isG(b.parent))) continue;
      const ch: THREE.Bone[] = [];
      let cur: THREE.Bone | undefined = b;
      while (cur) { ch.push(cur); cur = cur.children.find((c) => (c as THREE.Bone).isBone && isG(c)) as THREE.Bone | undefined; }
      gravity.push(ch);
    }
  }
  const rig = Rig.build(canon, gravity, root);
  return {
    root, mixer, clips, bones, isFallback: fallback, rig,
    play(clip: string, fade = 0.3): void {
      if (!mixer) return;
      const c = clips[clip] ?? clips[clip.toLowerCase()];
      if (!c) return;
      const a = mixer.clipAction(c);
      if (current === a) return;
      a.reset().setEffectiveWeight(1).play();
      if (current) current.crossFadeTo(a, fade, false); else a.fadeIn(fade);
      current = a;
    },
    update(dt: number): void { mixer?.update(dt); },
  };
}

/** Pose estática a partir do rig (para GLB sem clipes): deitada de costas (Lúcia) ou sentado (Miro). */
function applyStaticPose(a: Actor, kind: 'supine' | 'seated'): void {
  const r = a.rig;
  if (!r) return;
  a.root.updateMatrixWorld(true);
  const L = r.restLeft, U = r.restUp, F = r.restFwd;
  const k = r.height / 1.7;
  const v = () => new THREE.Vector3();
  if (kind === 'supine') {
    // ao longo de F (cabeça em +F), barriga para cima
    const hips = v().addScaledVector(U, 0.11 * k);
    r.setTorso(hips, F, U, 0, -0.15, 0.25, 0.1);
    for (let s = 0; s < 2; s++) {
      const sg = s === 0 ? 1 : -1;
      const sh = r.worldPos(s === 0 ? 'upperArmL' : 'upperArmR', v());
      const hand = sh.clone().addScaledVector(F, -0.5 * k).addScaledVector(L, sg * 0.08 * k).addScaledVector(U, -0.04 * k);
      r.setArm(s, hand, v().addScaledVector(L, sg).addScaledVector(U, 0.3), F.clone().negate(), U);
      const th = r.worldPos(s === 0 ? 'thighL' : 'thighR', v());
      const ft = th.clone().addScaledVector(F, -(r.thighLen[s] + r.shinLen[s]) * 0.97).addScaledVector(L, sg * 0.06 * k).addScaledVector(U, -0.02 * k);
      r.setLeg(s, ft, U, U.clone().addScaledVector(F, -0.3), F.clone().negate());
    }
  } else {
    const hips = v().addScaledVector(U, 0.5 * k / 1.0).addScaledVector(F, -0.04 * k);
    r.setTorso(hips, U.clone().addScaledVector(F, -0.08), F, 0, -0.5, 0, 0);
    for (let s = 0; s < 2; s++) {
      const sg = s === 0 ? 1 : -1;
      const th = r.worldPos(s === 0 ? 'thighL' : 'thighR', v());
      const knee = th.clone().addScaledVector(F, r.thighLen[s] * 0.95).addScaledVector(L, sg * 0.04 * k);
      const ft = knee.clone().addScaledVector(U, -r.shinLen[s] * 0.97).addScaledVector(F, 0.05 * k);
      ft.y = Math.max(ft.y, r.ankleH);
      r.setLeg(s, ft, F.clone().addScaledVector(U, 0.5), F, U);
      const hand = knee.clone().addScaledVector(F, -0.12 * k).addScaledVector(U, 0.07 * k).addScaledVector(L, -sg * 0.03 * k);
      r.setArm(s, hand, F.clone().negate().addScaledVector(L, sg * 0.6), F, U);
    }
  }
}

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

/** Carrega um personagem. Nunca lança: se o GLB faltar ou falhar, devolve o substituto procedural. */
export async function loadActor(name: ActorName, base: string): Promise<Actor> {
  try {
    const [gltf, rigJson] = await Promise.all([
      loader.loadAsync(`${base}models/${FILE[name]}.glb`),
      fetch(`${base}models/${FILE[name]}.rig.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null) as Promise<unknown>,
    ]);
    const root = new THREE.Group();
    root.name = name;
    const scene = gltf.scene as unknown as THREE.Object3D;
    root.add(scene);
    let meshes = 0;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      meshes++;
      m.castShadow = true;
      m.receiveShadow = name !== 'creature';
      if ((m as THREE.SkinnedMesh).isSkinnedMesh) m.frustumCulled = false;
      const fix = (mt: THREE.Material): THREE.Material => {
        const any = mt as THREE.Material & { map?: THREE.Texture | null; color?: THREE.Color; alphaTest?: number };
        if ((mt as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const s = mt as THREE.MeshStandardMaterial;
          s.envMapIntensity = 0;
          if (s.alphaTest > 0 || s.transparent) { s.side = THREE.DoubleSide; s.transparent = false; s.alphaTest = Math.max(s.alphaTest, 0.4); }
          return s;
        }
        // materiais sem iluminação/antigos → Standard (compatível com WebGPURenderer)
        const s = new THREE.MeshStandardMaterial({ color: any.color ?? new THREE.Color(0x777777), map: any.map ?? null, roughness: 0.8, metalness: 0 });
        s.alphaTest = any.alphaTest ?? 0;
        s.name = mt.name;
        mt.dispose();
        return s;
      };
      m.material = Array.isArray(m.material) ? m.material.map(fix) : fix(m.material);
    });
    if (!meshes) throw new Error('GLB sem malhas');
    // escala de sanidade (metros) — só para arquivos sem rig.json: os nossos declaram a altura em metros, e a caixa de
    // um corpo deitado/sentado (0,6–1,4 m) não é altura de gente (antes o Miro deitado virava um gigante de 2,8×)
    root.updateMatrixWorld(true);
    const declared = rigJson && typeof (rigJson as { rest_height_m?: unknown }).rest_height_m === 'number';
    if (!declared) {
      const box = new THREE.Box3().setFromObject(root);
      const hgt = box.max.y - box.min.y;
      if (hgt > 0.01 && (hgt < 0.9 || hgt > 3.2)) root.scale.setScalar((name === 'creature' ? 2.0 : 1.7) / hgt);
    }
    root.updateMatrixWorld(true);
    let map: Record<string, string> | null = null;
    if (rigJson && typeof rigJson === 'object') {
      const j = rigJson as Record<string, unknown>;
      const cand = (j.bones ?? j.map ?? j.canonical ?? j) as Record<string, unknown>;
      map = {};
      for (const [k, v] of Object.entries(cand)) if (typeof v === 'string') map[k] = v;
    }
    const actor = finishActor(root, gltf.animations as unknown as THREE.AnimationClip[], false, {}, [], map);
    if (name === 'creature') {
      if (!actor.rig) throw new Error('esqueleto da criatura não reconhecido');
      return actor;
    }
    // a pose de repouso (bind) dos nossos GLB já é a pose de cena: Miro sentado (vivo) e Miro no catre (morto)
    const restPose = String((rigJson as { rest_pose?: unknown } | null)?.rest_pose ?? '');
    if (name === 'miro_dead') {
      if (!/^CORPSE/.test(restPose)) throw new Error('miro.glb sem a pose de cadáver');
      const cot = root.getObjectByName('cot');
      if (cot) cot.visible = false; // o quartinho já tem o catre do cenário
      return actor;
    }
    if (name === 'miro' && /^SEATED/.test(restPose)) {
      addSeatedIdle(actor);
      return actor;
    }
    const clipNames = Object.keys(actor.clips);
    if (clipNames.length) {
      // Lúcia: deitada no sótão por padrão (o roteiro troca para sit_ground no oratório)
      const want = name === 'miro' ? /sit|seat|idle/ : /lie|ly|sleep|blanket|idle/;
      actor.play(clipNames.find((c) => want.test(c)) ?? clipNames[0], 0);
    } else if (actor.rig) {
      applyStaticPose(actor, name === 'miro' ? 'seated' : 'supine');
    } else throw new Error('sem clipes nem esqueleto reconhecido');
    return actor;
  } catch (e) {
    console.info(`[actors] ${name}: usando substituto procedural (${(e as Error)?.message ?? e})`);
    return name === 'creature' ? buildCreatureFallback() : name === 'lucia' ? buildLuciaFallback() : buildMiroFallback();
  }
}

/**
 * Miro vivo, sentado: sem clipes; respiração (peito/ombros) e a cabeça que vai devagar dos telhados para o chão — ele
 * nunca sustenta o olhar (CHARACTERS.md §3). Rotações pequenas sobre a pose de repouso, no espaço local de cada osso.
 */
function addSeatedIdle(a: Actor): void {
  const pick = (...n: string[]): THREE.Bone | undefined => n.map((k) => a.bones[k]).find(Boolean);
  const chest = pick('spine_03', 'chest'), neck = pick('neck_01', 'neck1'), head = pick('head');
  const clavL = pick('clavicle_l', 'clavL'), clavR = pick('clavicle_r', 'clavR');
  const rest = new Map<THREE.Bone, THREE.Quaternion>();
  for (const b of [chest, neck, head, clavL, clavR]) if (b) rest.set(b, b.quaternion.clone());
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  let t = Math.random() * 10, yaw = 0, yawGoal = 0, pitch = 0, pitchGoal = 0, next = 2;
  const set = (b: THREE.Bone | undefined, x: number, y: number, z = 0): void => {
    if (!b) return;
    b.quaternion.copy(rest.get(b)!).multiply(q.setFromEuler(e.set(x, y, z)));
  };
  const base = a.update.bind(a);
  a.update = (dt: number): void => {
    base(dt);
    t += dt;
    next -= dt;
    if (next <= 0) {
      // olha para o escuro dos telhados (vira para a esquerda dele e levanta um pouco) ou volta para o chão
      const look = Math.random() < 0.45;
      yawGoal = look ? 0.28 + Math.random() * 0.18 : -0.08 + Math.random() * 0.12;
      pitchGoal = look ? -0.16 : 0.03 + Math.random() * 0.05;
      next = look ? 2.5 + Math.random() * 2.5 : 4 + Math.random() * 5;
    }
    const k = 1 - Math.exp(-dt * 1.1);
    yaw += (yawGoal - yaw) * k;
    pitch += (pitchGoal - pitch) * k;
    const br = Math.sin((t / 4.6) * Math.PI * 2); // ~13 respirações por minuto
    set(chest, -0.018 * br, 0);
    set(clavL, 0, 0, 0.012 * br);
    set(clavR, 0, 0, -0.012 * br);
    set(neck, pitch * 0.4 + 0.006 * br, yaw * 0.4);
    set(head, pitch * 0.6, yaw * 0.6);
  };
}

/**
 * Corpo do Miro no catre do cenário: centraliza o corpo do GLB (pela lona do catre dele, escondida) sobre `body`,
 * com a cabeça voltada para `head`. `holder` é o grupo que o roteiro liga/desliga (substitui o boneco procedural).
 */
export function mountCorpse(a: Actor, holder: THREE.Object3D, body: THREE.Vector3, head?: THREE.Vector3): void {
  const cot = a.root.getObjectByName('cot');
  a.root.updateMatrixWorld(true);
  const c = new THREE.Vector3(0, 0.44, -0.93);
  if (cot) { const bb = new THREE.Box3().setFromObject(cot); bb.getCenter(c); c.y = bb.max.y; }
  for (const ch of [...holder.children]) holder.remove(ch);
  const dir = head ? head.clone().sub(body).setY(0) : new THREE.Vector3(0, 0, -1);
  if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
  const yaw = Math.atan2(-dir.x, -dir.z); // o -Z do GLB (cabeça) aponta para `dir`
  const pivot = new THREE.Group();
  pivot.name = 'miro_dead_glb';
  pivot.rotation.y = yaw;
  // `body` marca o colchão (~0,46 m); a lona do GLB fica em c.y: o corpo encosta 1 cm acima do colchão do cenário
  a.root.position.set(-c.x, -c.y + 0.01, -c.z);
  pivot.add(a.root);
  holder.add(pivot);
  holder.position.copy(body);
}

/**
 * Mãos em primeira pessoa (hands.glb): só a direita (a da lanterna) — a esquerda, sem nada para fazer, flutuaria
 * parada no quadro; o antebraço esquerdo é colapsado (escala 0). O punho é encaixado no cabo da lanterna do jogador:
 * `grip` = ponto do eixo do cabo onde a mão fecha, eixo do facho = -Z (espaço do grupo das mãos da câmera).
 * Devolve null se o arquivo faltar (o jogo segue só com a lanterna).
 */
export async function loadHands(base: string, grip: THREE.Vector3): Promise<{ root: THREE.Object3D; setBare(b: boolean): void } | null> {
  try {
    const [gltf, rig] = await Promise.all([
      loader.loadAsync(`${base}models/hands.glb`),
      fetch(`${base}models/hands.rig.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null) as Promise<{ grip_cam?: number[]; beam_cam?: number[] } | null>,
    ]);
    const scene = gltf.scene as unknown as THREE.Object3D;
    // ponto de pegada e eixo do facho no espaço da câmera do arquivo (build_hands.py → hands.rig.json)
    const g0 = new THREE.Vector3().fromArray(rig?.grip_cam ?? [0.16, -0.125, -0.36]);
    const a0 = new THREE.Vector3().fromArray(rig?.beam_cam ?? [-0.0994, 0.0497, -0.9938]).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(a0, new THREE.Vector3(0, 0, -1));
    const wrap = new THREE.Group();
    wrap.name = 'fp_hands';
    wrap.quaternion.copy(q);
    wrap.position.copy(grip).sub(g0.clone().applyQuaternion(q));
    wrap.add(scene);
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = false; m.receiveShadow = false;
      m.frustumCulled = false;
      const mt = m.material as THREE.MeshStandardMaterial;
      if (!mt?.isMeshStandardMaterial) return;
      mt.envMapIntensity = 0;
      // a mão fica atrás da lente (fora do facho) e recebe só o céu: o albedo claro do retrato de estúdio "acendia"
      // a mão no escuro. Pele parda mais escura e menos brilhante, como pede a ficha (pardo claro, pele ressecada).
      if (/skin/.test(mt.name)) { mt.color.setRGB(0.66, 0.55, 0.47); mt.roughness = Math.max(mt.roughness, 0.75); }
      if (/hoodie|sleeve/.test(mt.name)) mt.color.setRGB(0.8, 0.8, 0.82);
    });
    const la = scene.getObjectByName('lowerarm_l');
    if (la) la.scale.setScalar(0.0001);
    const bare = scene.getObjectByName('arms_bare'), sweater = scene.getObjectByName('arms_sweater');
    const setBare = (b: boolean): void => { if (bare) bare.visible = b; if (sweater) sweater.visible = !b; };
    setBare(false);
    return { root: wrap, setBare };
  } catch (e) {
    console.info(`[actors] hands: sem mãos em primeira pessoa (${(e as Error)?.message ?? e})`);
    return null;
  }
}
