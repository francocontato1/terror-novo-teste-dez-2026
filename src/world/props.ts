// Biblioteca de objetos estáticos (vão para o Builder) e utilitários de posicionamento.
import * as THREE from 'three/webgpu';
import type { Builder } from './builder';

export type V = { x: number; y: number; z: number };

/** Converte coordenada local (lx, lz) de um objeto em mundo. */
export function loc(x: number, z: number, rot: number, lx: number, lz: number): { x: number; z: number } {
  const c = Math.cos(rot), s = Math.sin(rot);
  return { x: x + lx * c + lz * s, z: z - lx * s + lz * c };
}

export function table(b: Builder, x: number, y: number, z: number, rot: number, w = 1.2, d = 0.75, h = 0.78, color = 0x6a5644): void {
  b.box('planks', x, y + h - 0.025, z, w, 0.05, d, rot, { color, collide: 'wood', uvScale: 1 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const p = loc(x, z, rot, sx * (w / 2 - 0.06), sz * (d / 2 - 0.06));
    b.box('planks', p.x, y + (h - 0.05) / 2, p.z, 0.06, h - 0.05, 0.06, rot, { color });
  }
  b.collider(x, y + h / 2, z, w, h, d, rot, 'wood');
}

export function chair(b: Builder, x: number, y: number, z: number, rot: number, fallen = false, color = 0x5c4a3a): void {
  if (fallen) {
    b.box('planks', x, y + 0.03, z, 0.44, 0.04, 0.44, rot, { color });
    const p = loc(x, z, rot, 0, -0.25);
    b.box('planks', p.x, y + 0.22, p.z, 0.44, 0.04, 0.45, rot + 0.1, { color });
    return;
  }
  b.box('planks', x, y + 0.45, z, 0.44, 0.04, 0.42, rot, { color });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const p = loc(x, z, rot, sx * 0.19, sz * 0.18);
    b.box('planks', p.x, y + 0.225, p.z, 0.04, 0.45, 0.04, rot, { color });
  }
  const bk = loc(x, z, rot, 0, -0.2);
  b.box('planks', bk.x, y + 0.72, bk.z, 0.42, 0.5, 0.03, rot, { color });
  b.collider(x, y + 0.45, z, 0.44, 0.9, 0.44, rot, 'wood');
}

export function bed(b: Builder, x: number, y: number, z: number, rot: number, w = 0.9, l = 1.9, child = false): void {
  const H = child ? 0.42 : 0.5;
  // estrado de ferro + colchão podre
  b.box('fabric', x, y + H, z, w - 0.06, 0.14, l - 0.08, rot, { color: 0x6f6858, uvScale: 1 });
  for (const sz of [-1, 1]) {
    const p = loc(x, z, rot, 0, sz * (l / 2));
    const hh = sz < 0 ? 0.95 : 0.7;
    b.box('iron', p.x, y + hh / 2, p.z, w, hh, 0.04, rot, { color: 0x4a4540 });
    for (let i = 0; i < 5; i++) {
      const q = loc(x, z, rot, -w / 2 + 0.1 + (i * (w - 0.2)) / 4, sz * (l / 2));
      b.cyl('iron', q.x, y, q.z, 0.012, 0.012, hh, 5, { color: 0x3c3835 });
    }
  }
  for (const sx of [-1, 1]) {
    const p = loc(x, z, rot, sx * (w / 2 - 0.02), 0);
    b.box('iron', p.x, y + H - 0.1, p.z, 0.04, 0.06, l, rot, { color: 0x3f3a35 });
  }
  b.collider(x, y + H / 2 + 0.05, z, w, H + 0.1, l, rot, 'metal');
}

export function crib(b: Builder, x: number, y: number, z: number, rot: number): void {
  const w = 0.65, l = 1.1, h = 0.95;
  const rust = 0x6b4a35;
  for (const sy of [0.32, h]) {
    for (const sx of [-1, 1]) {
      const p = loc(x, z, rot, sx * (w / 2), 0);
      b.box('rust', p.x, y + sy, p.z, 0.03, 0.03, l, rot, { color: rust });
    }
    for (const sz of [-1, 1]) {
      const p = loc(x, z, rot, 0, sz * (l / 2));
      b.box('rust', p.x, y + sy, p.z, w, 0.03, 0.03, rot, { color: rust });
    }
  }
  for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) {
    const p = loc(x, z, rot, sx * (w / 2), -l / 2 + (i * l) / 8);
    b.cyl('rust', p.x, y, p.z, 0.008, 0.008, h, 4, { color: rust });
  }
  for (const sz of [-1, 1]) for (let i = 1; i < 5; i++) {
    const p = loc(x, z, rot, -w / 2 + (i * w) / 5, sz * (l / 2));
    b.cyl('rust', p.x, y, p.z, 0.008, 0.008, h, 4, { color: rust });
  }
  b.box('fabric', x, y + 0.34, z, w - 0.05, 0.05, l - 0.05, rot, { color: 0x5a5548 });
  b.collider(x, y + h / 2, z, w, h, l, rot, 'metal');
}

/** Armário alto de duas portas (esconderijo). Portas são decorativas; o esconderijo é tratado pelo jogo. */
export function wardrobe(b: Builder, x: number, y: number, z: number, rot: number, color = 0x4f4034): void {
  const w = 1.1, d = 0.58, h = 1.95;
  // laterais, fundo, topo, base
  for (const sx of [-1, 1]) {
    const p = loc(x, z, rot, sx * (w / 2 - 0.02), 0);
    b.box('planks', p.x, y + h / 2, p.z, 0.04, h, d, rot, { color, collide: 'wood' });
  }
  const bk = loc(x, z, rot, 0, -d / 2 + 0.02);
  b.box('planks', bk.x, y + h / 2, bk.z, w, h, 0.03, rot, { color, collide: 'wood' });
  b.box('planks', x, y + h - 0.02, z, w + 0.06, 0.05, d + 0.04, rot, { color });
  b.box('planks', x, y + 0.06, z, w, 0.12, d, rot, { color });
  // portas entreabertas (a esquerda aberta ~40°)
  const dl = loc(x, z, rot, -w / 2 + 0.05, d / 2);
  const g = new THREE.BoxGeometry(w / 2 - 0.02, h - 0.14, 0.025);
  g.translate((w / 2 - 0.02) / 2, 0, 0);
  b.geo('planks', g, new THREE.Matrix4().compose(new THREE.Vector3(dl.x, y + h / 2, dl.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot + 0.7, 0)), new THREE.Vector3(1, 1, 1)), { color, uvScale: 1 });
  const dr = loc(x, z, rot, 0.01, d / 2 - 0.01);
  b.box('planks', dr.x + 0, y + h / 2, dr.z, w / 2 - 0.02, h - 0.14, 0.025, rot, { color });
  void dr;
  g.dispose();
}

export function shelf(b: Builder, x: number, y: number, z: number, rot: number, w = 1.8, h = 2.0, color = 0x56473a, items = true, rng = Math.random): void {
  const d = 0.35;
  for (const sx of [-1, 1]) {
    const p = loc(x, z, rot, sx * (w / 2), 0);
    b.box('planks', p.x, y + h / 2, p.z, 0.04, h, d, rot, { color });
  }
  for (let i = 0; i < 5; i++) {
    const yy = y + 0.1 + (i * (h - 0.15)) / 4;
    b.box('planks', x, yy, z, w, 0.03, d, rot, { color });
    if (items && i > 0) for (let k = 0; k < 6; k++) {
      if (rng() < 0.45) continue;
      const p = loc(x, z, rot, -w / 2 + 0.15 + (k * (w - 0.3)) / 5, (rng() - 0.5) * 0.1);
      const tall = 0.08 + rng() * 0.18;
      if (rng() < 0.5) b.cyl('glass', p.x, yy + 0.015, p.z, 0.035, 0.03, tall, 6, { color: 0x6d8a7a });
      else b.box('rust', p.x, yy + 0.015 + 0.06, p.z, 0.09, 0.12, 0.09, rot, { color: 0x7a6250 });
    }
  }
  b.collider(x, y + h / 2, z, w, h, d, rot, 'wood');
}

export function counter(b: Builder, x: number, y: number, z: number, rot: number, w = 3.2): void {
  b.box('planks', x, y + 0.5, z, w, 1.0, 0.6, rot, { color: 0x5a4636, collide: 'wood' });
  b.box('planks', x, y + 1.02, z, w + 0.1, 0.05, 0.7, rot, { color: 0x6c5847 });
}

export function catre(b: Builder, x: number, y: number, z: number, rot: number): void {
  b.box('fabric', x, y + 0.42, z, 0.75, 0.08, 1.85, rot, { color: 0x5f5a4c, uvScale: 1 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const p = loc(x, z, rot, sx * 0.33, sz * 0.88);
    b.box('planks', p.x, y + 0.2, p.z, 0.05, 0.4, 0.05, rot, { color: 0x4d3d30 });
  }
  b.collider(x, y + 0.23, z, 0.75, 0.46, 1.85, rot, 'wood');
}

export function pew(b: Builder, x: number, y: number, z: number, rot: number, w = 3, rotten = false): void {
  const color = 0x4a3a2c;
  b.box('planks', x, y + 0.45, z, w, 0.05, 0.38, rot, { color });
  const bk = loc(x, z, rot, 0, -0.2);
  if (!rotten) b.box('planks', bk.x, y + 0.75, bk.z, w, 0.5, 0.04, rot + 0.05, { color });
  for (const sx of [-1, 1]) {
    const p = loc(x, z, rot, sx * (w / 2 - 0.1), 0);
    b.box('planks', p.x, y + 0.42, p.z, 0.05, 0.84, 0.45, rot, { color });
  }
  b.collider(x, y + 0.4, z, w, 0.8, 0.45, rot, 'wood');
}

export function saint(b: Builder, x: number, y: number, z: number, rot: number, scale = 1, faceless = true): void {
  // Nossa Senhora de louça: túnica em sino, manto/véu sobre a cabeça e os ombros, mãos postas; sem rosto (o esmalte foi embora)
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0));
  const S = new THREE.Vector3(scale, scale, scale);
  const lathe = (pts: [number, number][], seg: number): THREE.LatheGeometry => new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg);
  // peanha (nuvem/base) + túnica
  const body = lathe([[0, 0], [0.165, 0], [0.17, 0.03], [0.145, 0.065], [0.122, 0.16], [0.106, 0.3], [0.098, 0.4], [0.1, 0.46], [0.093, 0.5], [0.062, 0.535], [0.03, 0.552], [0, 0.556]], 14);
  m.compose(new THREE.Vector3(x, y, z), q, S);
  b.geo('ceramic', body, m, { color: 0x8f969a }); // louça encardida de lodo
  // cabeça (oval, sem feições)
  const head = new THREE.SphereGeometry(0.056, 12, 9);
  m.compose(new THREE.Vector3(x, y + 0.605 * scale, z), q, new THREE.Vector3(0.88 * scale, 1.1 * scale, 0.95 * scale));
  b.geo('ceramic', head, m, { color: faceless ? 0x9c917f : 0xc4b49c });
  // manto azul: casca do alto da cabeça até a cintura, aberta na frente pelo próprio corte do torno
  const veil = new THREE.LatheGeometry([[0.128, 0.3], [0.124, 0.38], [0.118, 0.45], [0.104, 0.51], [0.082, 0.56], [0.072, 0.6], [0.064, 0.645], [0.042, 0.675], [0.001, 0.686]].map(([r, h]) => new THREE.Vector2(r, h)), 14, Math.PI * 0.27, Math.PI * 1.46);
  m.compose(new THREE.Vector3(x, y, z), q, S);
  b.geo('ceramic', veil, m, { color: 0x5d7694 });
  // forro do manto (faces invertidas): sem ele, pela abertura da frente se via através da casca
  const lining = veil.clone();
  lining.scale(0.96, 1, 0.96);
  if (lining.index) lining.setIndex(Array.from(lining.index.array).reverse());
  const ln = lining.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < ln.count; i++) ln.setXYZ(i, -ln.getX(i), -ln.getY(i), -ln.getZ(i));
  b.geo('ceramic', lining, m, { color: 0x56708f });
  lining.dispose();
  // mãos postas
  const hands = new THREE.BoxGeometry(0.035, 0.07, 0.03);
  const hp = new THREE.Vector3(0, 0.43 * scale, 0.1 * scale).applyQuaternion(q);
  m.compose(new THREE.Vector3(x + hp.x, y + hp.y, z + hp.z), q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0, 0))), S);
  b.geo('ceramic', hands, m, { color: 0xa89c88 });
  body.dispose(); head.dispose(); veil.dispose(); hands.dispose();
}

/** Oratório de beira de estrada: pilar de alvenaria com nicho, santo e lugar da vela. Retorna posição da vela. */
export function oratorio(b: Builder, x: number, y: number, z: number, rot: number, stone = false): THREE.Vector3 {
  const mat = stone ? 'stone' : 'plaster';
  const color = stone ? 0x8a8378 : 0xb9b1a2;
  b.box(mat, x, y + 0.6, z, 0.75, 1.2, 0.6, rot, { color, collide: 'stone', uvScale: 1.5 });
  // nicho
  const back = loc(x, z, rot, 0, -0.2);
  b.box(mat, back.x, y + 1.55, back.z, 0.75, 0.7, 0.2, rot, { color, collide: 'stone' });
  for (const sx of [-1, 1]) {
    const p = loc(x, z, rot, sx * 0.33, 0);
    b.box(mat, p.x, y + 1.55, p.z, 0.09, 0.7, 0.6, rot, { color });
  }
  b.box(mat, x, y + 1.95, z, 0.85, 0.1, 0.7, rot, { color });
  // telhadinho
  const g = new THREE.ConeGeometry(0.6, 0.35, 4, 1);
  b.geo('roof', g, new THREE.Matrix4().compose(new THREE.Vector3(x, y + 2.17, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot + Math.PI / 4, 0)), new THREE.Vector3(1, 1, 0.85)), { color: 0x8c6f5a });
  g.dispose();
  // cruz pequena
  b.box('iron', x, y + 2.5, z, 0.03, 0.3, 0.03, rot, { color: 0x2a2522 });
  b.box('iron', x, y + 2.53, z, 0.16, 0.03, 0.03, rot, { color: 0x2a2522 });
  const sp = loc(x, z, rot, 0, -0.05);
  saint(b, sp.x, y + 1.2, sp.z, rot, 0.7, true);
  // pires da vela + tocos antigos
  const cp = loc(x, z, rot, 0.18, 0.12);
  b.cyl('ceramic', cp.x, y + 1.2, cp.z, 0.07, 0.06, 0.015, 10, { color: 0x9c9384 });
  const old = loc(x, z, rot, -0.18, 0.12);
  b.cyl('candle', old.x, y + 1.2, old.z, 0.015, 0.015, 0.04, 6, { color: 0x8a8070 });
  return new THREE.Vector3(cp.x, y + 1.22, cp.z);
}

export function pole(b: Builder, x: number, y: number, z: number, h = 7.5, tilt = 0, tiltDir = 0): THREE.Vector3 {
  // poste de concreto "duplo T" (aprox.) + cruzeta
  const rx = Math.cos(tiltDir) * tilt, rz = Math.sin(tiltDir) * tilt;
  b.cyl('concrete', x, y - 1, z, 0.13, 0.08, h + 1, 6, { color: 0x8f8a82, rx, rz });
  const top = new THREE.Vector3(x + Math.sin(rz) * -h * 0 + Math.sin(rx) * 0, y + h, z);
  // aproxima o topo inclinado
  const e = new THREE.Euler(rx, 0, rz);
  const up = new THREE.Vector3(0, h, 0).applyEuler(e);
  top.set(x + up.x, y + up.y, z + up.z);
  b.box('planks', top.x, top.y - 0.35, top.z, 1.4, 0.09, 0.09, tiltDir, { color: 0x4a4038 });
  for (const sx of [-0.55, 0, 0.55]) b.cyl('ceramic', top.x + sx * Math.cos(tiltDir), top.y - 0.3, top.z - sx * Math.sin(tiltDir), 0.03, 0.025, 0.08, 6, { color: 0x6d7c86 });
  b.collider(x, y + h / 2, z, 0.28, h, 0.28, 0, 'stone');
  return top;
}

/** Fio em catenária entre dois pontos. */
export function wire(b: Builder, a: THREE.Vector3, c: THREE.Vector3, sag = 0.6, color = 0x0c0c0c, radius = 0.012): void {
  const pts: THREE.Vector3[] = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = a.clone().lerp(c, t);
    p.y -= Math.sin(Math.PI * t) * sag;
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, n, radius, 3, false);
  b.geo('wire', g, new THREE.Matrix4(), { color, cast: false });
  g.dispose();
}

/** Bandeirinhas de festa (Copa de 94) ao longo de um fio. */
export function bunting(b: Builder, a: THREE.Vector3, c: THREE.Vector3, sag = 0.8, rng = Math.random): void {
  wire(b, a, c, sag, 0x2a2a2a, 0.006);
  const n = Math.floor(a.distanceTo(c) / 0.45);
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.13, 0, 0, 0.13, 0, 0, 0, -0.26, 0, 0.13, 0, 0, -0.13, 0, 0, 0, -0.26, 0], 3));
  tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1, 1, 0, 0, 0, 0.5, 1], 2));
  tri.computeVertexNormals();
  const cols = [0x5e7a3a, 0x9c8a2c, 0x34507a, 0x7a7a70];
  const dir = c.clone().sub(a);
  const yaw = Math.atan2(-dir.z, dir.x);
  for (let i = 1; i < n; i++) {
    if (rng() < 0.3) continue; // muitas se perderam
    const t = i / n;
    const p = a.clone().lerp(c, t);
    p.y -= Math.sin(Math.PI * t) * sag;
    const m = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler((rng() - 0.5) * 0.4, yaw, (rng() - 0.5) * 0.3)), new THREE.Vector3(1, 0.7 + rng() * 0.4, 1));
    b.geo('paint', tri, m, { color: new THREE.Color(cols[i % 4]).multiplyScalar(0.55), cast: false });
  }
  tri.dispose();
}

export function fenceLine(b: Builder, pts: THREE.Vector3[], spacing = 2.2, rng = Math.random): THREE.Vector3[] {
  const tops: THREE.Vector3[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], c = pts[i + 1];
    const n = Math.max(1, Math.round(a.distanceTo(c) / spacing));
    for (let k = 0; k < n; k++) {
      const p = a.clone().lerp(c, k / n);
      const h = 1.3 + rng() * 0.25;
      const tilt = (rng() - 0.5) * 0.25;
      b.cyl('bark', p.x, p.y - 0.3, p.z, 0.07, 0.05, h + 0.3, 5, { color: 0x5a5148, rx: tilt, rz: (rng() - 0.5) * 0.2 });
      tops.push(new THREE.Vector3(p.x, p.y + h - 0.1, p.z));
    }
  }
  // arame farpado (2 fios)
  for (let i = 0; i < tops.length - 1; i++) {
    if (tops[i].distanceTo(tops[i + 1]) > spacing * 1.8) continue;
    wire(b, tops[i].clone().add(new THREE.Vector3(0, -0.15, 0)), tops[i + 1].clone().add(new THREE.Vector3(0, -0.15, 0)), 0.06, 0x2a2520, 0.006);
    wire(b, tops[i].clone().add(new THREE.Vector3(0, -0.6, 0)), tops[i + 1].clone().add(new THREE.Vector3(0, -0.6, 0)), 0.05, 0x2a2520, 0.006);
  }
  return tops;
}

/** Árvore morta (paliteiro/mangueira): tronco + galhos recursivos. Retorna pontas altas (para o grafo). */
/** Segmento de galho entre dois pontos (o cilindro do Builder nasce em `a` e cresce no seu +Y). */
function seg(b: Builder, a: THREE.Vector3, c: THREE.Vector3, r0: number, r1: number, sides: number, color: number): void {
  const d = c.clone().sub(a);
  const len = d.length();
  if (len < 0.01) return;
  d.normalize();
  const rz = -Math.asin(Math.max(-1, Math.min(1, d.x)));
  const rx = Math.atan2(d.z, d.y);
  // passa um pouco do ponto final para fechar a junta com o próximo segmento
  b.cyl('bark', a.x, a.y, a.z, r0, r1, len + r1 * 1.5, sides, { color, rx, rz });
}

/** Galho torto: de `a` até `c` em 2–3 segmentos com dobras aleatórias (nunca um bastão reto).
 *  ampK: desvio máximo das dobras (fração do comprimento) — use pouco em galhos por onde a criatura anda. */
export function crookedLimb(b: Builder, a: THREE.Vector3, c: THREE.Vector3, r0: number, r1: number, rng: () => number, color: number, kinks = 2, sides = 5, ampK = 0.16): THREE.Vector3[] {
  const d = c.clone().sub(a);
  const len = d.length();
  const amp = len * ampK;
  const pts = [a.clone()];
  for (let i = 1; i <= kinks; i++) {
    const t = i / (kinks + 1);
    pts.push(a.clone().addScaledVector(d, t).add(new THREE.Vector3((rng() - 0.5) * 2 * amp, (rng() - 0.3) * amp, (rng() - 0.5) * 2 * amp)));
  }
  pts.push(c.clone());
  for (let i = 0; i < pts.length - 1; i++) {
    const k0 = i / (pts.length - 1), k1 = (i + 1) / (pts.length - 1);
    seg(b, pts[i], pts[i + 1], r0 + (r1 - r0) * k0, r0 + (r1 - r0) * k1, sides, color);
  }
  return pts;
}

export function deadTree(b: Builder, x: number, y: number, z: number, h: number, rng = Math.random, branchy = 1, color = 0x575049): THREE.Vector3 {
  const lean = (rng() - 0.5) * 0.12;
  const rBase = 0.09 + h * 0.025, rTop = 0.035 + h * 0.008;
  b.cyl('bark', x, y - 0.5, z, rBase, rTop, h + 0.5, 7, { color, rx: lean, rz: (rng() - 0.5) * 0.12 });
  const top = new THREE.Vector3(x, y + h, z);
  const n = Math.floor((2 + rng() * 3) * branchy);
  // dobras e forquilhas usam um gerador próprio: a sequência de `rng` (e o resto do mapa) fica igual
  let sd = (Math.floor(x * 73.1 + z * 19.7) >>> 0) || 1;
  const shape = (): number => ((sd = Math.imul(sd ^ (sd >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 4294967296;
  for (let i = 0; i < n; i++) {
    const k = 0.45 + rng() * 0.45;
    const yy = y + h * k;
    const len = h * (0.2 + rng() * 0.3);
    const ang = rng() * Math.PI * 2;
    const tilt = 0.45 + rng() * 0.6; // ângulo a partir da vertical: galhos sobem, não saem na horizontal
    const rr = rBase + (rTop - rBase) * k;
    // nasce na superfície do tronco (não atravessa o eixo)
    const a = new THREE.Vector3(x + Math.cos(ang) * rr * 0.6, yy, z + Math.sin(ang) * rr * 0.6);
    const c = new THREE.Vector3(x + Math.cos(ang) * Math.sin(tilt) * len, yy + Math.cos(tilt) * len, z + Math.sin(ang) * Math.sin(tilt) * len);
    const r0 = Math.min(rr * 0.7, 0.04 + h * 0.008);
    const pts = crookedLimb(b, a, c, r0, 0.012, shape, color, 1, 4);
    // forquilha: um graveto saindo da dobra
    if (shape() < 0.55) {
      const m = pts[1];
      const a2 = ang + (shape() < 0.5 ? -1 : 1) * (0.5 + shape() * 0.6);
      const l2 = len * (0.35 + shape() * 0.3);
      seg(b, m, new THREE.Vector3(m.x + Math.cos(a2) * l2 * 0.7, m.y + l2 * 0.7, m.z + Math.sin(a2) * l2 * 0.7), r0 * 0.5, 0.008, 4, color);
    }
  }
  return top;
}

export function boat(b: Builder, x: number, y: number, z: number, rot: number, tilt = 0.2): void {
  const g = new THREE.CylinderGeometry(0.75, 0.75, 4.2, 10, 1, true, 0, Math.PI);
  g.rotateZ(Math.PI / 2);
  g.rotateX(Math.PI);
  g.scale(1, 0.55, 1);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y + 0.25, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, tilt)), new THREE.Vector3(1, 1, 1));
  const g2 = g.clone();
  b.geo('planks', g, m, { color: 0x4f5a55, uvScale: 0.6 });
  const pos = g2.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) * 0.97, pos.getY(i) * 0.95, pos.getZ(i) * 0.95);
  g2.index && g2.setIndex(Array.from(g2.index.array).reverse());
  b.geo('planks', g2, m, { color: 0x3a3a34, uvScale: 0.6 });
  g.dispose(); g2.dispose();
  for (const t of [-1, 0, 1]) {
    const p = loc(x, z, rot, t * 1.1, 0);
    b.box('planks', p.x, y + 0.3 + Math.sin(tilt) * 0, p.z, 0.2, 0.04, 1.3, rot, { color: 0x524840 });
  }
  b.collider(x, y + 0.35, z, 4.2, 0.7, 1.5, rot, 'wood');
}

/** Brasília afundada no barro, porta com "ZÉ DO BREJO — FRETES". */
export function brasilia(b: Builder, x: number, y: number, z: number, rot: number): void {
  const sink = -0.35;
  const body = 0x7c7a5a;
  b.box('metal', x, y + 0.55 + sink, z, 3.9, 0.7, 1.6, rot, { color: body, collide: 'metal' });
  const cab = loc(x, z, rot, -0.3, 0);
  b.box('metal', cab.x, y + 1.15 + sink, cab.z, 2.6, 0.55, 1.5, rot, { color: body });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = loc(x, z, rot, sx * 1.25, sz * 0.75);
    b.cyl('dark', p.x, y + 0.0 + sink, p.z, 0.3, 0.3, 0.2, 10, { color: 0x111111, rx: Math.PI / 2 });
  }
  // vidros escuros
  const w1 = loc(x, z, rot, -0.3, 0.76);
  b.box('glass', w1.x, y + 1.18 + sink, w1.z, 2.3, 0.4, 0.02, rot, { color: 0x111518 });
  const w2 = loc(x, z, rot, -0.3, -0.76);
  b.box('glass', w2.x, y + 1.18 + sink, w2.z, 2.3, 0.4, 0.02, rot, { color: 0x111518 });
}

export function grave(b: Builder, x: number, y: number, z: number, rot: number, open: boolean, color = 0x8a8478): void {
  if (open) {
    // cova aberta: borda de terra e buraco escuro
    for (const sx of [-1, 1]) {
      const p = loc(x, z, rot, sx * 0.55, 0);
      b.box('mudprop', p.x, y + 0.08, p.z, 0.3, 0.25, 2.2, rot, { color: 0x6c6050 });
    }
    for (const sz of [-1, 1]) {
      const p = loc(x, z, rot, 0, sz * 1.1);
      b.box('mudprop', p.x, y + 0.08, p.z, 1.4, 0.25, 0.3, rot, { color: 0x6c6050 });
    }
    b.box('mudprop', x, y - 0.9, z, 0.85, 0.06, 1.95, rot, { color: 0x403a32 });
    for (const sx of [-1, 1]) {
      const p = loc(x, z, rot, sx * 0.43, 0);
      b.box('mudprop', p.x, y - 0.45, p.z, 0.05, 0.95, 1.95, rot, { color: 0x4a4238, collide: 'earth' });
    }
    for (const sz of [-1, 1]) {
      const p = loc(x, z, rot, 0, sz * 0.98);
      b.box('mudprop', p.x, y - 0.45, p.z, 0.85, 0.95, 0.05, rot, { color: 0x4a4238, collide: 'earth' });
    }
    b.collider(x, y - 0.93, z, 0.85, 0.1, 1.95, rot, 'earth');
  } else {
    b.box('stone', x, y + 0.2, z, 0.9, 0.4, 2.0, rot, { color, collide: 'stone' });
    const hp = loc(x, z, rot, 0, -0.95);
    b.box('stone', hp.x, y + 0.6, hp.z, 0.7, 0.8, 0.12, rot, { color });
  }
}

export function cross(b: Builder, x: number, y: number, z: number, rot: number, h = 1.1, mat: 'planks' | 'iron' = 'planks', tilt = 0): void {
  const color = mat === 'iron' ? 0x2a2522 : 0x4d4238;
  b.box(mat, x, y + h / 2, z, 0.06, h, 0.05, rot + tilt * 0.2, { color });
  b.box(mat, x, y + h * 0.75, z, h * 0.5, 0.06, 0.05, rot + tilt * 0.2, { color });
}

export function crate(b: Builder, x: number, y: number, z: number, rot: number, s = 0.55): void {
  b.box('planks', x, y + s / 2, z, s, s, s, rot, { color: 0x6a5a48, collide: 'wood', uvScale: 0.8 });
}

export function barrel(b: Builder, x: number, y: number, z: number): void {
  b.cyl('rust', x, y, z, 0.3, 0.3, 0.88, 12, { color: 0x6a4c38 });
  b.collider(x, y + 0.44, z, 0.6, 0.88, 0.6, 0, 'metal');
}

export function debris(b: Builder, x: number, y: number, z: number, r: number, n: number, rng = Math.random): void {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, d = rng() * r;
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    const k = rng();
    if (k < 0.45) b.box('roof', px, y + 0.03, pz, 0.25, 0.04, 0.4, rng() * 6, { color: 0x8f7360, cast: false });
    else if (k < 0.75) b.box('planks', px, y + 0.03, pz, 0.12, 0.05, 0.6 + rng(), rng() * 6, { color: 0x4a4036, cast: false });
    else b.box('stone', px, y + 0.06, pz, 0.2, 0.12, 0.16, rng() * 6, { color: 0x77706a, cast: false });
  }
}
