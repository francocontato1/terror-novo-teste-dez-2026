// Construtor de geometria estática: acumula primitivas por material e mescla em poucos draw calls.
// UVs em escala de mundo (1 repetição de textura a cada `uvScale` metros) para não esticar texturas.
import * as THREE from 'three/webgpu';
import type { MatKey } from './materials';
import type { Physics, Surface } from '../game/physics';

export interface PrimOpts {
  color?: number | THREE.Color; // tinta (multiplica a textura)
  uvScale?: number; // metros por repetição (padrão 2)
  collide?: boolean | Surface; // cria colisor de caixa (só para box)
  group?: string; // grupo de colisores (ex.: porta)
  noShadow?: boolean;
  cast?: boolean;
}

interface Batch { pos: number[]; nrm: number[]; uv: number[]; col: number[]; idx: number[]; cast: boolean }

const tmpC = new THREE.Color();
const v = new THREE.Vector3();
const n3 = new THREE.Vector3();
const nm = new THREE.Matrix3();

export class Builder {
  private batches = new Map<string, Batch>();
  ph: Physics | null;
  constructor(ph: Physics | null) { this.ph = ph; }

  private batch(mat: MatKey, cast: boolean): Batch {
    const key = mat + (cast ? '' : '#ns');
    let b = this.batches.get(key);
    if (!b) { b = { pos: [], nrm: [], uv: [], col: [], idx: [], cast }; this.batches.set(key, b); }
    return b;
  }

  /** Caixa orientada (rotação Y), UV por face em escala de mundo. */
  box(mat: MatKey, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, rotY = 0, o: PrimOpts = {}): void {
    const b = this.batch(mat, o.cast !== false);
    tmpC.set(o.color ?? 0xffffff);
    const us = 1 / (o.uvScale ?? 2);
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    // 6 faces: normal, eixo u, eixo v, tamanhos
    const faces: [number[], number[], number[], number, number][] = [
      [[1, 0, 0], [0, 0, -1], [0, 1, 0], sz, sy],
      [[-1, 0, 0], [0, 0, 1], [0, 1, 0], sz, sy],
      [[0, 1, 0], [1, 0, 0], [0, 0, -1], sx, sz],
      [[0, -1, 0], [1, 0, 0], [0, 0, 1], sx, sz],
      [[0, 0, 1], [1, 0, 0], [0, 1, 0], sx, sy],
      [[0, 0, -1], [-1, 0, 0], [0, 1, 0], sx, sy],
    ];
    for (const [nn, uu, vv, w, h] of faces) {
      const base = b.pos.length / 3;
      const center = [nn[0] * hx, nn[1] * hy, nn[2] * hz];
      for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const lx = center[0] + uu[0] * a * (w / 2) + vv[0] * d * (h / 2);
        const ly = center[1] + uu[1] * a * (w / 2) + vv[1] * d * (h / 2);
        const lz = center[2] + uu[2] * a * (w / 2) + vv[2] * d * (h / 2);
        b.pos.push(cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c);
        b.uv.push(((a + 1) / 2) * w * us + (cx + cz) * us * 0.37, ((d + 1) / 2) * h * us + cy * us * (nn[1] === 0 ? 1 : 0));
        b.col.push(tmpC.r, tmpC.g, tmpC.b);
        b.nrm.push(nn[0] * c + nn[2] * s, nn[1], -nn[0] * s + nn[2] * c);
      }
      b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    if (o.collide && this.ph) {
      const surf: Surface = typeof o.collide === 'string' ? o.collide : surfaceOf(mat);
      this.ph.addBox(cx, cy, cz, hx, hy, hz, rotY, { surface: surf, group: o.group });
    }
  }

  /** Geometria arbitrária com matriz. */
  geo(mat: MatKey, g: THREE.BufferGeometry, m: THREE.Matrix4, o: PrimOpts = {}): void {
    const b = this.batch(mat, o.cast !== false);
    tmpC.set(o.color ?? 0xffffff);
    const gi = g; // indexada ou não: os dois casos são tratados abaixo
    const p = gi.attributes.position as THREE.BufferAttribute;
    const nA = gi.attributes.normal as THREE.BufferAttribute | undefined;
    const uA = gi.attributes.uv as THREE.BufferAttribute | undefined;
    const cA = gi.attributes.color as THREE.BufferAttribute | undefined;
    nm.getNormalMatrix(m);
    const base = b.pos.length / 3;
    const us = 1 / (o.uvScale ?? 1);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      b.pos.push(v.x, v.y, v.z);
      if (nA) { n3.fromBufferAttribute(nA, i).applyMatrix3(nm).normalize(); b.nrm.push(n3.x, n3.y, n3.z); } else b.nrm.push(0, 1, 0);
      b.uv.push(uA ? uA.getX(i) * us : 0, uA ? uA.getY(i) * us : 0);
      if (cA) b.col.push(cA.getX(i) * tmpC.r, cA.getY(i) * tmpC.g, cA.getZ(i) * tmpC.b);
      else b.col.push(tmpC.r, tmpC.g, tmpC.b);
    }
    if (gi.index) for (let i = 0; i < gi.index.count; i++) b.idx.push(base + gi.index.getX(i));
    else for (let i = 0; i < p.count; i++) b.idx.push(base + i);
  }

  /** Cilindro (postes, pernas, galhos). */
  cyl(mat: MatKey, x: number, y: number, z: number, r0: number, r1: number, h: number, seg = 8, o: PrimOpts & { rx?: number; rz?: number; ry?: number } = {}): void {
    const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, false);
    // UV em metros ao redor
    const uvA = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * Math.PI * 2 * Math.max(r0, r1), uvA.getY(i) * h);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), new THREE.Vector3(1, 1, 1));
    m.multiply(new THREE.Matrix4().makeTranslation(0, h / 2, 0));
    this.geo(mat, g, m, { ...o, uvScale: o.uvScale ?? 1.5 });
    g.dispose();
  }

  collider(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, rotY = 0, surface: Surface = 'stone', group?: string): void {
    this.ph?.addBox(cx, cy, cz, sx / 2, sy / 2, sz / 2, rotY, { surface, group });
  }

  /** Mescla tudo em malhas (uma por material). */
  build(get: (k: MatKey) => THREE.Material, parent: THREE.Object3D, receive = true): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const [key, b] of this.batches) {
      if (!b.idx.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nrm, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      g.setIndex(b.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
      g.computeBoundingSphere();
      g.computeBoundingBox();
      const mat = get(key.replace('#ns', '') as MatKey);
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = b.cast;
      mesh.receiveShadow = receive;
      mesh.name = 'batch:' + key;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      parent.add(mesh);
      out.push(mesh);
    }
    this.batches.clear();
    return out;
  }
}

export function surfaceOf(mat: MatKey): Surface {
  switch (mat) {
    case 'floorwood': case 'planks': case 'bark': return 'wood';
    case 'tiles': case 'ceramic': return 'tile';
    case 'rust': case 'metal': case 'iron': return 'metal';
    case 'mudprop': return 'mud';
    default: return 'stone';
  }
}
