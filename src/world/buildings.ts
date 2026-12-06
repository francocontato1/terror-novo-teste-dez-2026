// Gerador de construções: paredes com vãos, piso, forro, telhado, portas, janelas, divisórias.
// Também registra zonas (interior), pontos e o grafo de superfícies da criatura.
import * as THREE from 'three/webgpu';
import { Builder } from './builder';
import type { MatKey } from './materials';
import type { Surface } from '../game/physics';

export type Side = 'n' | 's' | 'e' | 'w'; // n = -Z local, s = +Z local (frente), e = +X, w = -X

export interface Opening {
  side: Side;
  at: number; // centro do vão ao longo da parede, a partir do centro da parede (m)
  w: number;
  h: number;
  sill?: number; // altura do peitoril (janela)
  kind: 'door' | 'window' | 'gap';
  door?: { id: string; locked?: boolean; open?: number; hingeLeft?: boolean; boarded?: boolean };
  shutter?: 'none' | 'closed' | 'broken' | 'boarded' | 'torn';
  bars?: boolean;
}

export interface Partition {
  axis: 'x' | 'z'; // parede paralela ao eixo X (fixa em z=at) ou ao eixo Z (fixa em x=at)
  at: number;
  from: number;
  to: number;
  /** swing: lado para onde a folha abre (1 = padrão; -1 = o outro lado — use quando a folha invadiria um corredor) */
  door?: { at: number; w: number; id?: string; open?: number; swing?: 1 | -1 };
}

export interface HouseSpec {
  id: string;
  x: number; z: number; rot: number;
  w: number; d: number; h: number;
  y: number; // altura do piso
  floor: 'wood' | 'tile' | 'earth';
  ceiling: boolean;
  roof: 'gable' | 'none' | 'broken' | 'flat';
  ridge: 'x' | 'z';
  tint: number;
  trim?: number;
  openings: Opening[];
  partitions?: Partition[];
  hatch?: { x: number; z: number; w: number; d: number }; // alçapão no forro (local)
  atticFloor?: boolean; // forro reforçado andável (sótão)
  plinth?: number; // altura da base acima do terreno
  noSediment?: boolean;
  shared?: Side[]; // paredes geminadas (sem janela, sem reboco externo)
}

export interface DoorObj {
  id: string;
  pivot: THREE.Object3D;
  mesh: THREE.Mesh;
  closedRot: number;
  openRot: number;
  t: number; // 0 fechada .. 1 aberta
  target: number;
  locked: boolean;
  boarded: boolean;
  group: string;
  world: THREE.Vector3; // centro do vão (mundo)
  width: number;
  house: string;
}

export interface Zone { id: string; house?: string; min: THREE.Vector3; max: THREE.Vector3; rot: number; center: THREE.Vector3; kind: 'interior' | 'attic' | 'area'; floor?: Surface; roofed: boolean }

export interface CNode { id: number; p: THREE.Vector3; s: 'roof' | 'ceiling' | 'attic' | 'pole' | 'wire' | 'fence' | 'tree' | 'floor' | 'wall'; house?: string; zone?: string }
export interface CGraph { nodes: CNode[]; edges: Map<number, Set<number>> }

export class World {
  doors = new Map<string, DoorObj>();
  zones: Zone[] = [];
  graph: CGraph = { nodes: [], edges: new Map() };
  points = new Map<string, THREE.Vector3>();
  houses = new Map<string, HouseSpec>();

  node(p: THREE.Vector3, s: CNode['s'], house?: string, zone?: string): number {
    const id = this.graph.nodes.length;
    this.graph.nodes.push({ id, p: p.clone(), s, house, zone });
    this.graph.edges.set(id, new Set());
    return id;
  }
  link(a: number, b: number): void {
    if (a === b) return;
    this.graph.edges.get(a)!.add(b);
    this.graph.edges.get(b)!.add(a);
  }
  nearestNode(p: THREE.Vector3, filter?: (n: CNode) => boolean): CNode | null {
    let best: CNode | null = null, bd = Infinity;
    for (const n of this.graph.nodes) {
      if (filter && !filter(n)) continue;
      const d = n.p.distanceToSquared(p);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  zoneAt(p: THREE.Vector3, pad = 0): Zone | null {
    let best: Zone | null = null;
    for (const z of this.zones) {
      const c = Math.cos(-z.rot), s = Math.sin(-z.rot);
      const dx = p.x - z.center.x, dz = p.z - z.center.z;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      const hx = (z.max.x - z.min.x) / 2 + pad, hz = (z.max.z - z.min.z) / 2 + pad;
      if (Math.abs(lx) <= hx && Math.abs(lz) <= hz && p.y >= z.min.y - 0.6 && p.y <= z.max.y + 0.3) {
        if (!best || (z.kind === 'attic' && best.kind !== 'attic') || (z.kind === 'interior' && best.kind === 'area')) best = z;
      }
    }
    return best;
  }
}

const WALL_T = 0.2;

/** Constrói uma casa no Builder `b`; portas são objetos separados adicionados em `parent`. */
export function buildHouse(world: World, b: Builder, spec: HouseSpec, parent: THREE.Object3D, mats: (k: MatKey) => THREE.Material): void {
  world.houses.set(spec.id, spec);
  const { x, z, rot, w, d, h, y } = spec;
  const c = Math.cos(rot), s = Math.sin(rot);
  const L = (lx: number, lz: number) => new THREE.Vector3(x + lx * c + lz * s, 0, z - lx * s + lz * c);
  const tint = new THREE.Color(spec.tint);
  const silt = new THREE.Color(spec.tint).multiply(new THREE.Color(0x6f6450)).lerp(new THREE.Color(0x3b3a2c), 0.35);
  const SED = spec.noSediment ? 0 : 2.1;
  const plinth = spec.plinth ?? 0.25;
  const floorMat: MatKey = spec.floor === 'wood' ? 'floorwood' : spec.floor === 'tile' ? 'tiles' : 'mudprop';
  const floorSurf: Surface = spec.floor === 'wood' ? 'wood' : spec.floor === 'tile' ? 'tile' : 'earth';

  // base (alicerce) — do chão até o piso
  const baseH = plinth + 1.2;
  const bp = L(0, 0);
  b.box('stone', bp.x, y - baseH / 2, bp.z, w + 0.1, baseH, d + 0.1, rot, { color: 0x6a6258, uvScale: 1.5, collide: 'stone' });
  // piso
  const fp = L(0, 0);
  b.box(floorMat, fp.x, y - 0.03, fp.z, w - WALL_T, 0.06, d - WALL_T, rot, { collide: floorSurf, uvScale: spec.floor === 'tile' ? 1.2 : 2, color: spec.floor === 'tile' ? 0xb8aa92 : spec.floor === 'wood' ? 0x9a8a78 : 0xffffff });

  // paredes externas com vãos
  const sides: { side: Side; len: number; cx: number; cz: number; axis: 'x' | 'z' }[] = [
    { side: 's', len: w, cx: 0, cz: d / 2 - WALL_T / 2, axis: 'x' },
    { side: 'n', len: w, cx: 0, cz: -d / 2 + WALL_T / 2, axis: 'x' },
    { side: 'e', len: d, cx: w / 2 - WALL_T / 2, cz: 0, axis: 'z' },
    { side: 'w', len: d, cx: -w / 2 + WALL_T / 2, cz: 0, axis: 'z' },
  ];
  for (const sd of sides) {
    const ops = spec.openings.filter((o) => o.side === sd.side).sort((a, bb) => a.at - bb.at);
    const shared = spec.shared?.includes(sd.side);
    const segs: [number, number][] = [];
    let cur = -sd.len / 2;
    for (const o of ops) {
      const a = o.at - o.w / 2, e = o.at + o.w / 2;
      if (a > cur) segs.push([cur, a]);
      cur = e;
    }
    if (cur < sd.len / 2) segs.push([cur, sd.len / 2]);
    const wallBox = (u0: number, u1: number, y0: number, y1: number) => {
      if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return;
      const um = (u0 + u1) / 2, ul = u1 - u0;
      const lx = sd.axis === 'x' ? um : sd.cx, lz = sd.axis === 'x' ? sd.cz : um;
      const p = L(lx, lz);
      const sx = sd.axis === 'x' ? ul : WALL_T, sz = sd.axis === 'x' ? WALL_T : ul;
      // divide na linha de sedimento
      const cut = y + SED;
      const parts: [number, number, THREE.Color][] = SED > 0 && y0 < cut && y1 > cut ? [[y0, cut, silt], [cut, y1, tint]] : [[y0, y1, y1 <= cut && SED > 0 ? silt : tint]];
      for (const [a, bb, col] of parts) {
        b.box('plaster', p.x, (a + bb) / 2, p.z, sx, bb - a, sz, rot, { color: shared ? col.clone().multiplyScalar(0.85) : col, uvScale: 2.2 });
      }
      b.collider(p.x, (y0 + y1) / 2, p.z, sx, y1 - y0, sz, rot, 'stone');
    };
    for (const [u0, u1] of segs) wallBox(u0, u1, y, y + h);
    for (const o of ops) {
      const u0 = o.at - o.w / 2, u1 = o.at + o.w / 2;
      const top = y + (o.sill ?? 0) + o.h;
      wallBox(u0, u1, top, y + h); // verga
      if (o.sill) wallBox(u0, u1, y, y + o.sill); // peitoril
      const um = o.at;
      const lx = sd.axis === 'x' ? um : sd.cx, lz = sd.axis === 'x' ? sd.cz : um;
      const p = L(lx, lz);
      const wallRot = rot + (sd.axis === 'x' ? 0 : Math.PI / 2);
      const outward = sd.side === 's' || sd.side === 'e' ? 1 : -1;
      // batente de madeira
      const jamb = (du: number) => {
        const q = sd.axis === 'x' ? L(um + du, sd.cz) : L(sd.cx, um + du);
        b.box('planks', q.x, y + (o.sill ?? 0) + o.h / 2, q.z, 0.06, o.h, WALL_T + 0.04, wallRot, { color: 0x5a4a3c });
      };
      jamb(-o.w / 2 + 0.03); jamb(o.w / 2 - 0.03);
      if (o.kind === 'window') {
        if (o.bars) for (let i = 1; i < 4; i++) {
          const q = sd.axis === 'x' ? L(u0 + (o.w * i) / 4, sd.cz) : L(sd.cx, u0 + (o.w * i) / 4);
          b.cyl('iron', q.x, y + (o.sill ?? 0), q.z, 0.012, 0.012, o.h, 5);
        }
        const sh = o.shutter ?? 'none';
        const offN = (WALL_T / 2 + 0.03) * outward;
        const shp = sd.axis === 'x' ? L(um, sd.cz + offN) : L(sd.cx + offN, um);
        if (sh === 'closed' || sh === 'boarded') {
          b.box('planks', shp.x, y + (o.sill ?? 0) + o.h / 2, shp.z, o.w, o.h, 0.04, wallRot, { color: sh === 'boarded' ? 0x4d4237 : 0x5f6a5a, collide: 'wood' });
        }
        if (sh === 'boarded' || sh === 'torn') {
          const n = sh === 'boarded' ? 4 : 1;
          for (let i = 0; i < n; i++) {
            const yy = y + (o.sill ?? 0) + 0.15 + (i * (o.h - 0.3)) / Math.max(1, n - 1);
            const off2 = (WALL_T / 2 + 0.07) * outward;
            const q = sd.axis === 'x' ? L(um, sd.cz + off2) : L(sd.cx + off2, um);
            b.box('planks', q.x, yy, q.z, o.w + 0.35, 0.16, 0.035, wallRot + (i % 2 ? 0.05 : -0.04), { color: 0x6b5a48 });
          }
        }
        if (sh === 'broken') {
          const off2 = (WALL_T / 2 + 0.05) * outward;
          const q = sd.axis === 'x' ? L(um - o.w * 0.3, sd.cz + off2 + 0.25 * outward) : L(sd.cx + off2 + 0.25 * outward, um - o.w * 0.3);
          b.box('planks', q.x, y + (o.sill ?? 0) + o.h * 0.45, q.z, o.w * 0.5, o.h * 0.9, 0.035, wallRot + 1.1 * outward, { color: 0x58614f });
        }
      }
      if (o.kind === 'door' && o.door) {
        makeDoor(world, parent, mats, {
          id: o.door.id, house: spec.id, pos: p, y, rot: wallRot, w: o.w, h: o.h, outward,
          locked: !!o.door.locked, open: o.door.open ?? 0, hingeLeft: o.door.hingeLeft ?? true, boarded: !!o.door.boarded,
          ph: b.ph !== null,
        }, b);
      }
    }
  }

  // divisórias internas
  for (const pt of spec.partitions ?? []) {
    const len = pt.to - pt.from;
    const segs: [number, number][] = [];
    if (pt.door) {
      segs.push([pt.from, pt.door.at - pt.door.w / 2]);
      segs.push([pt.door.at + pt.door.w / 2, pt.to]);
    } else segs.push([pt.from, pt.to]);
    void len;
    for (const [u0, u1] of segs) {
      if (u1 - u0 < 0.02) continue;
      const um = (u0 + u1) / 2;
      const p = pt.axis === 'x' ? L(um, pt.at) : L(pt.at, um);
      const sx = pt.axis === 'x' ? u1 - u0 : 0.12, sz = pt.axis === 'x' ? 0.12 : u1 - u0;
      const cut = y + SED;
      if (SED > 0) {
        b.box('plaster', p.x, (y + cut) / 2, p.z, sx, SED, sz, rot, { color: silt });
        b.box('plaster', p.x, (cut + y + h) / 2, p.z, sx, h - SED, sz, rot, { color: tint.clone().multiplyScalar(0.92) });
      } else b.box('plaster', p.x, y + h / 2, p.z, sx, h, sz, rot, { color: tint });
      b.collider(p.x, y + h / 2, p.z, sx, h, sz, rot, 'stone');
    }
    if (pt.door) {
      const p = pt.axis === 'x' ? L(pt.door.at, pt.at) : L(pt.at, pt.door.at);
      const top = 2.1;
      const sx = pt.axis === 'x' ? pt.door.w : 0.12, sz = pt.axis === 'x' ? 0.12 : pt.door.w;
      b.box('plaster', p.x, y + (top + h) / 2, p.z, sx, h - top, sz, rot, { color: tint });
      if (pt.door.id) {
        makeDoor(world, parent, mats, {
          id: pt.door.id, house: spec.id, pos: p, y, rot: rot + (pt.axis === 'x' ? 0 : Math.PI / 2), w: pt.door.w, h: 2.05, outward: pt.door.swing ?? 1,
          locked: false, open: pt.door.open ?? 0.15, hingeLeft: true, boarded: false, ph: b.ph !== null,
        }, b);
      }
    }
  }

  // forro (teto de tábuas)
  const ceilY = y + h;
  if (spec.ceiling) {
    const hatch = spec.hatch;
    const cp = L(0, 0);
    if (hatch) {
      // forro em 4 peças em volta do alçapão
      const hx0 = hatch.x - hatch.w / 2, hx1 = hatch.x + hatch.w / 2, hz0 = hatch.z - hatch.d / 2, hz1 = hatch.z + hatch.d / 2;
      const pieces: [number, number, number, number][] = [
        [-w / 2, hx0, -d / 2, d / 2], [hx1, w / 2, -d / 2, d / 2], [hx0, hx1, -d / 2, hz0], [hx0, hx1, hz1, d / 2],
      ];
      for (const [a0, a1, b0, b1] of pieces) {
        if (a1 - a0 < 0.01 || b1 - b0 < 0.01) continue;
        const q = L((a0 + a1) / 2, (b0 + b1) / 2);
        b.box('planks', q.x, ceilY + 0.02, q.z, a1 - a0, 0.04, b1 - b0, rot, { color: 0x6e5f50, collide: spec.atticFloor ? 'wood' : 'wood', uvScale: 1.6 });
      }
    } else {
      b.box('planks', cp.x, ceilY + 0.02, cp.z, w, 0.04, d, rot, { color: 0x6e5f50, collide: 'wood', uvScale: 1.6 });
    }
    // vigas aparentes de canto
    for (const zz of [-d / 2 + 0.1, d / 2 - 0.1]) {
      const q = L(0, zz);
      b.box('planks', q.x, ceilY - 0.05, q.z, w - 0.1, 0.1, 0.08, rot, { color: 0x4b3f35 });
    }
  }

  // telhado de duas águas
  const ridgeH = spec.ridge === 'x' ? d * 0.32 : w * 0.32;
  const ridgeTop = ceilY + 0.1 + ridgeH;
  if (spec.roof === 'gable' || spec.roof === 'broken') {
    const over = 0.45;
    const span = spec.ridge === 'x' ? d / 2 + over : w / 2 + over;
    const along = spec.ridge === 'x' ? w + over * 2 : d + over * 2;
    const slope = Math.atan2(ridgeH, spec.ridge === 'x' ? d / 2 : w / 2);
    const slen = span / Math.cos(slope);
    for (const sgn of [-1, 1]) {
      const off = (span / 2) * sgn;
      const lx = spec.ridge === 'x' ? 0 : off, lz = spec.ridge === 'x' ? off : 0;
      const p = L(lx, lz);
      const yy = ceilY + 0.1 + ridgeH - (ridgeH * (span / 2)) / (spec.ridge === 'x' ? d / 2 : w / 2);
      const g = new THREE.BoxGeometry(spec.ridge === 'x' ? along : slen, 0.09, spec.ridge === 'x' ? slen : along);
      // UV de telha: repetição por metro
      const uvA = g.attributes.uv as THREE.BufferAttribute;
      const sz = spec.ridge === 'x' ? [along, slen] : [slen, along];
      for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * sz[0] * 0.55, uvA.getY(i) * sz[1] * 0.55);
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, yy, p.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(spec.ridge === 'x' ? slope * sgn : 0, rot, spec.ridge === 'x' ? 0 : -slope * sgn, 'YXZ')),
        new THREE.Vector3(1, 1, 1),
      );
      if (spec.roof === 'broken' && sgn === 1) {
        // água quebrada: metade da superfície, com buraco
        const m2 = m.clone().multiply(new THREE.Matrix4().makeScale(spec.ridge === 'x' ? 0.55 : 1, 1, spec.ridge === 'x' ? 1 : 0.55));
        b.geo('roof', g, m2, { color: 0xa08872 });
      } else b.geo('roof', g, m, { color: 0xa08872 });
      g.dispose();
    }
    // cumeeira
    const rp = L(0, 0);
    b.box('roof', rp.x, ridgeTop + 0.02, rp.z, spec.ridge === 'x' ? w + 0.9 : 0.28, 0.14, spec.ridge === 'x' ? 0.28 : d + 0.9, rot, { color: 0x8a7462 });
    // oitões (empenas triangulares)
    const tri = new THREE.BufferGeometry();
    const half = spec.ridge === 'x' ? d / 2 : w / 2;
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-half, 0, 0, half, 0, 0, 0, ridgeH, 0, half, 0, 0, -half, 0, 0, 0, ridgeH, 0], 3));
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, half, 0, half / 2, ridgeH / 2, 0, 0, half, 0, half / 2, ridgeH / 2], 2));
    tri.computeVertexNormals();
    for (const sgn of [-1, 1]) {
      const p = spec.ridge === 'x' ? L((w / 2 - WALL_T / 2) * sgn, 0) : L(0, (d / 2 - WALL_T / 2) * sgn);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, ceilY, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot + (spec.ridge === 'x' ? Math.PI / 2 : 0), 0)), new THREE.Vector3(1, 1, 1));
      b.geo('plaster', tri, m, { color: tint, uvScale: 0.5 });
    }
    tri.dispose();
    // nós da criatura: cumeeira e beirais
    const ridgeA = spec.ridge === 'x' ? L(-w / 2 + 0.3, 0) : L(0, -d / 2 + 0.3);
    const ridgeB = spec.ridge === 'x' ? L(w / 2 - 0.3, 0) : L(0, d / 2 - 0.3);
    const ridgeM = L(0, 0);
    const ra = world.node(ridgeA.setY(ridgeTop + 0.1), 'roof', spec.id);
    const rm = world.node(ridgeM.setY(ridgeTop + 0.1), 'roof', spec.id);
    const rb = world.node(ridgeB.setY(ridgeTop + 0.1), 'roof', spec.id);
    world.link(ra, rm); world.link(rm, rb);
    const eaves: number[] = [];
    for (const sgn of [-1, 1]) {
      const e = spec.ridge === 'x' ? L(0, (d / 2 + 0.2) * sgn) : L((w / 2 + 0.2) * sgn, 0);
      const en = world.node(e.setY(ceilY + 0.15), 'roof', spec.id);
      world.link(en, rm);
      eaves.push(en);
    }
    world.points.set(`${spec.id}:ridge`, L(0, 0).setY(ridgeTop + 0.1));
    world.points.set(`${spec.id}:eave_s`, (spec.ridge === 'x' ? L(0, d / 2 + 0.2) : L(w / 2 + 0.2, 0)).setY(ceilY + 0.15));
    world.points.set(`${spec.id}:eave_n`, (spec.ridge === 'x' ? L(0, -d / 2 - 0.2) : L(-w / 2 - 0.2, 0)).setY(ceilY + 0.15));
  } else if (spec.roof === 'flat') {
    const p = L(0, 0);
    b.box('concrete', p.x, ceilY + 0.12, p.z, w + 0.3, 0.2, d + 0.3, rot, { color: 0x6c6862 });
    const rn = world.node(p.clone().setY(ceilY + 0.25), 'roof', spec.id);
    void rn;
  }

  // zonas
  const center = L(0, 0).setY(y + h / 2);
  world.zones.push({
    id: spec.id, house: spec.id, kind: 'interior', rot,
    min: new THREE.Vector3(center.x - w / 2 + WALL_T, y, center.z - d / 2 + WALL_T),
    max: new THREE.Vector3(center.x + w / 2 - WALL_T, y + h, center.z + d / 2 - WALL_T),
    center, floor: floorSurf, roofed: spec.roof !== 'none',
  });
  if (spec.atticFloor && spec.roof !== 'none') {
    const ac = L(0, 0).setY(ceilY + ridgeH / 2);
    world.zones.push({
      id: spec.id + ':attic', house: spec.id, kind: 'attic', rot,
      min: new THREE.Vector3(ac.x - w / 2, ceilY, ac.z - d / 2), max: new THREE.Vector3(ac.x + w / 2, ceilY + ridgeH, ac.z + d / 2),
      center: ac, floor: 'wood', roofed: true,
    });
  }
  world.points.set(`${spec.id}:center`, L(0, 0).setY(y));
  world.points.set(`${spec.id}:ceil`, L(0, 0).setY(ceilY));

  // nós de forro (criatura dentro do sótão, acima do forro): grade simples
  if (spec.ceiling) {
    const nxN = Math.max(1, Math.round(w / 3)), nzN = Math.max(1, Math.round(d / 3));
    const ids: number[][] = [];
    for (let i = 0; i < nxN; i++) {
      ids.push([]);
      for (let j = 0; j < nzN; j++) {
        const lx = -w / 2 + (w * (i + 0.5)) / nxN, lz = -d / 2 + (d * (j + 0.5)) / nzN;
        ids[i].push(world.node(L(lx, lz).setY(ceilY + 0.08), 'ceiling', spec.id, spec.id));
      }
    }
    for (let i = 0; i < nxN; i++) for (let j = 0; j < nzN; j++) {
      if (i + 1 < nxN) world.link(ids[i][j], ids[i + 1][j]);
      if (j + 1 < nzN) world.link(ids[i][j], ids[i][j + 1]);
    }
    // liga o forro ao telhado (ela entra pelo beiral)
    const roofNodes = world.graph.nodes.filter((n) => n.house === spec.id && n.s === 'roof');
    if (roofNodes.length) {
      const corner = ids[0][0];
      const near = roofNodes.reduce((a, n) => (n.p.distanceTo(world.graph.nodes[corner].p) < a.p.distanceTo(world.graph.nodes[corner].p) ? n : a));
      world.link(corner, near.id);
      const corner2 = ids[nxN - 1][nzN - 1];
      const near2 = roofNodes.reduce((a, n) => (n.p.distanceTo(world.graph.nodes[corner2].p) < a.p.distanceTo(world.graph.nodes[corner2].p) ? n : a));
      world.link(corner2, near2.id);
    }
  }
}

interface DoorArgs { id: string; house: string; pos: THREE.Vector3; y: number; rot: number; w: number; h: number; outward: number; locked: boolean; open: number; hingeLeft: boolean; boarded: boolean; ph: boolean }

function makeDoor(world: World, parent: THREE.Object3D, mats: (k: MatKey) => THREE.Material, a: DoorArgs, b: Builder): void {
  const pivot = new THREE.Object3D();
  const hingeSide = a.hingeLeft ? -1 : 1;
  const c = Math.cos(a.rot), s = Math.sin(a.rot);
  const hx = (hingeSide * a.w) / 2;
  pivot.position.set(a.pos.x + hx * c, a.y, a.pos.z - hx * s);
  pivot.rotation.y = a.rot;
  const g = new THREE.BoxGeometry(a.w - 0.06, a.h - 0.04, 0.05);
  g.translate((-hingeSide * (a.w - 0.06)) / 2, (a.h - 0.04) / 2, 0);
  const uvA = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 0.6, uvA.getY(i) * 1.2);
  const colors = new Float32Array(g.attributes.position.count * 3).fill(0.55);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(g, mats('planks'));
  mesh.castShadow = true; mesh.receiveShadow = true;
  pivot.add(mesh);
  // maçaneta/trinco
  const knob = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.08), mats('iron'));
  knob.position.set(-hingeSide * (a.w - 0.2), 1.0, 0);
  pivot.add(knob);
  parent.add(pivot);
  const group = 'door:' + a.id;
  const swing = (Math.PI * 0.55) * -a.outward * hingeSide;
  const d: DoorObj = {
    id: a.id, pivot, mesh, closedRot: a.rot, openRot: a.rot + swing, t: a.open, target: a.open,
    locked: a.locked, boarded: a.boarded, group, world: a.pos.clone().setY(a.y + 1), width: a.w, house: a.house,
  };
  pivot.rotation.y = a.rot + swing * a.open;
  if (a.ph && b.ph) {
    // colisor do painel: segue a porta (atualizado em Doors.update)
    b.ph.addBox(a.pos.x, a.y + a.h / 2, a.pos.z, a.w / 2, a.h / 2, 0.04, a.rot, { surface: 'wood', group });
    if (a.open > 0.5) b.ph.setGroupEnabled(group, false);
  }
  if (a.boarded) {
    for (let i = 0; i < 3; i++) {
      const off = 0.08 * a.outward;
      const p = new THREE.Vector3(a.pos.x + off * s, a.y + 0.4 + i * 0.7, a.pos.z + off * c);
      b.box('planks', p.x, p.y, p.z, a.w + 0.4, 0.18, 0.04, a.rot + (i - 1) * 0.06, { color: 0x6b5a48 });
    }
  }
  world.doors.set(a.id, d);
}
