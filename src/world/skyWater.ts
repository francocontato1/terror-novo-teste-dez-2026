// Céu noturno, lua e normal map de água — gerados em código (zero download).
import * as THREE from 'three/webgpu';

// Ruído de valor tileável (para normal map de ondulação)
function tileNoise(size: number, cells: number, seed: number): Float32Array {
  const g = new Float32Array(cells * cells);
  let s = seed;
  for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = (x / size) * cells, fy = (y / size) * cells;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = g[(y0 % cells) * cells + (x0 % cells)], b = g[(y0 % cells) * cells + ((x0 + 1) % cells)];
    const c = g[((y0 + 1) % cells) * cells + (x0 % cells)], d = g[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
    out[y * size + x] = (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
  }
  return out;
}

export function makeWaterNormalTexture(size = 256): THREE.DataTexture {
  const h = new Float32Array(size * size);
  const layers: [number, number, number][] = [[4, 1, 11], [8, 0.5, 23], [16, 0.25, 37], [32, 0.12, 51]];
  for (const [cells, amp, seed] of layers) {
    const n = tileNoise(size, cells, seed);
    for (let i = 0; i < h.length; i++) h[i] += n[i] * amp;
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const l = h[y * size + ((x - 1 + size) % size)], r = h[y * size + ((x + 1) % size)];
    const u = h[((y - 1 + size) % size) * size + x], d = h[((y + 1) % size) * size + x];
    const nx = (l - r) * 2.2, ny = (u - d) * 2.2, nz = 1;
    const len = Math.hypot(nx, ny, nz);
    const i = (y * size + x) * 4;
    data[i] = ((nx / len) * 0.5 + 0.5) * 255;
    data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
    data[i + 2] = ((nz / len) * 0.5 + 0.5) * 255;
    data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function makeSkyDome(horizon: number, zenith: number, starAmount: number): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.SphereGeometry(700, 32, 16);
  const colors: number[] = [];
  const ch = new THREE.Color(horizon), cz = new THREE.Color(zenith), tmp = new THREE.Color();
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 700;
    const k = Math.pow(Math.max(0, y), 0.45);
    tmp.copy(ch).lerp(cz, k);
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  const dome = new THREE.Mesh(geo, mat);
  dome.renderOrder = -10;
  dome.name = 'skydome';
  group.add(dome);

  if (starAmount > 0) {
    const n = Math.floor(1400 * starAmount);
    const sp = new Float32Array(n * 3);
    const sc = new Float32Array(n * 3);
    let s = 99;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, th = r() * Math.PI * 2;
      const y = Math.abs(u) * 0.95 + 0.05;
      const rr = Math.sqrt(1 - y * y);
      sp[i * 3] = Math.cos(th) * rr * 650; sp[i * 3 + 1] = y * 650; sp[i * 3 + 2] = Math.sin(th) * rr * 650;
      const b = 0.25 + Math.pow(r(), 4) * 0.9;
      sc[i * 3] = b * 0.9; sc[i * 3 + 1] = b * 0.95; sc[i * 3 + 2] = b;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, opacity: 0.85, depthWrite: false }));
    stars.name = 'stars';
    stars.renderOrder = -9;
    group.add(stars);
  }
  return group;
}

export function makeMoonSprite(size: number): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const halo = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  halo.addColorStop(0, 'rgba(220,228,255,0.55)');
  halo.addColorStop(0.35, 'rgba(150,170,220,0.12)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, 256, 256);
  // disco ~93% iluminado (lua de 19/10/2024)
  g.save();
  g.beginPath(); g.arc(128, 128, 26, 0, Math.PI * 2); g.clip();
  g.fillStyle = '#e9ecf4'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(120,125,140,0.35)';
  for (const [x, y, r] of [[120, 118, 7], [136, 134, 5], [118, 140, 4], [140, 116, 3]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  // a parte apagada: borda borrada (terminador), senão a lua parecia ter um dente preto na beira
  g.filter = 'blur(3px)'; // sem suporte (Safari antigo) fica a borda dura de antes
  g.fillStyle = 'rgba(5,7,12,0.8)';
  g.beginPath(); g.ellipse(98, 128, 13, 32, 0, 0, Math.PI * 2); g.fill();
  g.filter = 'none';
  g.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, fog: false, depthWrite: false, transparent: true });
  const s = new THREE.Sprite(mat);
  s.scale.set(size * 4, size * 4, 1);
  s.renderOrder = -8;
  s.name = 'moon';
  return s;
}
