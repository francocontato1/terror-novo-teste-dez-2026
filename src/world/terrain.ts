// Terreno: leito seco da represa. Altura analítica (determinística), malha + heightfield do Rapier.
import * as THREE from 'three/webgpu';
import type { Physics } from '../game/physics';

export const WORLD = { minX: -190, maxX: 150, minZ: -150, maxZ: 170 };
export const WATER_Y = -2.2;

// ruído de valor determinístico
function hash(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, z: number): number {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  const fx = x - x0, fz = z - z0;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(x0, z0), b = hash(x0 + 1, z0), c = hash(x0, z0 + 1), d = hash(x0 + 1, z0 + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
export function fbm(x: number, z: number, oct = 4): number {
  let a = 0, f = 1, amp = 1, tot = 0;
  for (let i = 0; i < oct; i++) { a += vnoise(x * f, z * f) * amp; tot += amp; f *= 2.03; amp *= 0.5; }
  return a / tot;
}

/** Áreas planas (platôs) onde as construções assentam: o terreno é puxado para a altura delas. */
export interface Flat { x: number; z: number; w: number; d: number; rot: number; y: number; feather: number }
const flats: Flat[] = [];
export function addFlat(f: Flat): void { flats.push(f); }

/** Caminhos (estrada velha, rua de cima) — suavizam e fixam altura ao longo de polilinhas. */
export interface Path { pts: [number, number][]; width: number }
const paths: Path[] = [];
export function addPath(p: Path): void { paths.push(p); }

function baseHeight(x: number, z: number): number {
  // margem norte sobe forte (barranco até a guarita), sul desce para a água remanescente
  const north = Math.max(0, -z - 60);
  let h = 0;
  h += Math.pow(north / 70, 1.6) * 16;
  // leve declive geral para o sul
  h += -z * 0.012;
  // depressão do antigo leito do rio ao sul
  const south = Math.max(0, z - 95);
  h -= Math.pow(south / 40, 1.4) * 3.2;
  // margem leste sobe um pouco (paliteiro em terreno ondulado)
  h += Math.max(0, x - 60) * 0.03;
  // ondulação de sedimento
  h += (fbm(x * 0.03, z * 0.03) - 0.5) * 1.6 + (fbm(x * 0.12 + 7, z * 0.12) - 0.5) * 0.35;
  return h;
}

function distSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): { d: number; t: number } {
  const dx = bx - ax, dz = bz - az;
  const L = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L));
  const cx = ax + dx * t, cz = az + dz * t;
  return { d: Math.hypot(px - cx, pz - cz), t };
}

export function heightAt(x: number, z: number): number {
  let h = baseHeight(x, z);
  for (const p of paths) {
    for (let i = 0; i < p.pts.length - 1; i++) {
      const [ax, az] = p.pts[i], [bx, bz] = p.pts[i + 1];
      const { d } = distSeg(x, z, ax, az, bx, bz);
      if (d < p.width * 1.6) {
        // estrada: altura média local (alisa) e leve abaulamento
        const k = 1 - Math.max(0, (d - p.width * 0.5) / (p.width * 1.1));
        const smooth = baseHeightSmooth(x, z);
        h = h + (smooth - 0.05 - h) * Math.max(0, Math.min(1, k)) * 0.85;
      }
    }
  }
  for (const f of flats) {
    const c = Math.cos(-f.rot), s = Math.sin(-f.rot);
    const lx = (x - f.x) * c - (z - f.z) * s, lz = (x - f.x) * s + (z - f.z) * c;
    const ox = Math.max(0, Math.abs(lx) - f.w / 2), oz = Math.max(0, Math.abs(lz) - f.d / 2);
    const d = Math.hypot(ox, oz);
    if (d < f.feather) {
      const k = 1 - d / f.feather;
      const kk = k * k * (3 - 2 * k);
      h = h + (f.y - h) * kk;
    }
  }
  return h;
}

function baseHeightSmooth(x: number, z: number): number {
  let a = 0;
  for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) a += baseHeight(x + dx, z + dz);
  return a / 5;
}

/** Altura do terreno "bruta" sem platôs (para posicionar platôs). */
export const rawHeightAt = baseHeight;

export function buildTerrain(ph: Physics | null, mat: THREE.Material, step = 2): THREE.Mesh {
  const nx = Math.round((WORLD.maxX - WORLD.minX) / step);
  const nz = Math.round((WORLD.maxZ - WORLD.minZ) / step);
  const g = new THREE.PlaneGeometry(WORLD.maxX - WORLD.minX, WORLD.maxZ - WORLD.minZ, nx, nz);
  g.rotateX(-Math.PI / 2);
  g.translate((WORLD.minX + WORLD.maxX) / 2, 0, (WORLD.minZ + WORLD.maxZ) / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const uvA = g.attributes.uv as THREE.BufferAttribute;
  const col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const y = heightAt(x, z);
    p.setY(i, y);
    uvA.setXY(i, x * 0.25, z * 0.25);
    // poças e manchas escuras de lodo
    const wet = Math.max(0, Math.min(1, (0.6 - y) * 0.35)) * 0.35 + (fbm(x * 0.08 + 3, z * 0.08) > 0.62 ? 0.12 : 0);
    const k = 1 - wet;
    col.push(k, k * 0.98, k * 0.95);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  if (ph) {
    // heightfield do Rapier: linhas = eixo Z, colunas = eixo X, matriz em ordem coluna-maior (testado)
    const rows = nz, cols = nx;
    const hs = new Float32Array((rows + 1) * (cols + 1));
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        const x = WORLD.minX + (j / cols) * (WORLD.maxX - WORLD.minX);
        const z = WORLD.minZ + (i / rows) * (WORLD.maxZ - WORLD.minZ);
        hs[j * (rows + 1) + i] = heightAt(x, z);
      }
    }
    ph.addHeightfield(rows, cols, hs, { x: WORLD.maxX - WORLD.minX, y: 1, z: WORLD.maxZ - WORLD.minZ },
      { x: (WORLD.minX + WORLD.maxX) / 2, y: 0, z: (WORLD.minZ + WORLD.maxZ) / 2 }, 'mud');
  }
  return mesh;
}
