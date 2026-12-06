// Kit do nível de Desterro: texturas em canvas, objetos dinâmicos (props do roteiro) e peças
// estáticas específicas (postes de madeira, cercas de mourão, carros, túmulos, escada da torre).
// Tudo procedural: nenhum arquivo novo é baixado.
import * as THREE from 'three/webgpu';
import type { Builder } from './builder';
import type { MatKey } from './materials';
import { loc } from './props';

export type V3 = THREE.Vector3;

/** PRNG determinístico (o mapa é sempre o mesmo). */
export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ materiais dos props dinâmicos
const matCache = new Map<string, THREE.MeshStandardMaterial>();
/** Material simples compartilhado (props dinâmicos, fora do Builder). */
export function pmat(color: number, rough = 0.8, metal = 0, emissive = 0, emissiveIntensity = 1): THREE.MeshStandardMaterial {
  const k = `${color}|${rough}|${metal}|${emissive}|${emissiveIntensity}`;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity });
    matCache.set(k, m);
  }
  return m;
}

/** Material que só brilha (chama, lente acesa). Não recebe luz; respeita a névoa. */
export function glowMat(color: number, opacity = 1, additive = true): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1 || additive, opacity, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false });
}

// ------------------------------------------------------------------ canvas
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (g) draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let glowTexCache: THREE.Texture | null = null;
/** Halo radial (chamas, luz da torre, faróis). */
export function glowTex(): THREE.Texture {
  if (glowTexCache) return glowTexCache;
  glowTexCache = canvasTex(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,240,215,1)');
    r.addColorStop(0.18, 'rgba(255,200,130,0.55)');
    r.addColorStop(0.5, 'rgba(255,150,70,0.12)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
  return glowTexCache;
}

export function glowSprite(color: number, size: number, fog = true): THREE.Sprite {
  const m = new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog });
  const s = new THREE.Sprite(m);
  s.scale.set(size, size, 1);
  return s;
}

/** Plano decalque (pintura em parede, pegadas no forro, placas). yaw = direção da normal no plano XZ. */
export function decal(parent: THREE.Object3D, tex: THREE.Texture, w: number, h: number, pos: V3, yaw: number,
  o: { pitch?: number; roll?: number; opacity?: number; rough?: number; color?: number; transparent?: boolean; emissive?: number; doubleSide?: boolean } = {}): THREE.Mesh {
  const m = new THREE.MeshStandardMaterial({
    map: tex, transparent: o.transparent ?? true, opacity: o.opacity ?? 1, depthWrite: !(o.transparent ?? true),
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: o.rough ?? 0.95, color: o.color ?? 0xffffff,
    emissive: o.emissive ?? 0, emissiveMap: o.emissive ? tex : null, side: o.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.position.copy(pos);
  mesh.rotation.set(o.pitch ?? 0, yaw, o.roll ?? 0, 'YXZ');
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  parent.add(mesh);
  return mesh;
}

// tinta de parede / letra de mão
function jitterText(g: CanvasRenderingContext2D, s: string, x: number, y: number, rng: () => number, rot = 0.03): void {
  g.save();
  g.translate(x, y);
  g.rotate((rng() - 0.5) * rot);
  g.fillText(s, 0, 0);
  g.restore();
}

/** Tabela da Copa de 94 pintada a cal no muro da venda (final em branco). */
export function copaTex(): THREE.CanvasTexture {
  const rng = mulberry32(94);
  return canvasTex(512, 300, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // fundo de cal escorrida
    g.fillStyle = 'rgba(214,208,186,0.55)';
    g.fillRect(8, 8, w - 16, h - 16);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(120,118,96,${0.08 + rng() * 0.12})`; g.fillRect(rng() * w, rng() * h * 0.3 + h * 0.6, 3 + rng() * 6, 20 + rng() * 60); }
    // faixas verde-amarelas desbotadas
    g.fillStyle = 'rgba(80,120,60,0.55)'; g.fillRect(8, 8, w - 16, 14);
    g.fillStyle = 'rgba(170,150,50,0.55)'; g.fillRect(8, 22, w - 16, 8);
    g.fillStyle = 'rgba(40,46,40,0.9)';
    g.font = 'bold 34px serif';
    jitterText(g, 'COPA 94  ·  USA', 120, 66, rng);
    g.font = 'bold 22px sans-serif';
    const rows: [string, string][] = [
      ['BRASIL 2 x 0 RÚSSIA', '20/6'], ['BRASIL 3 x 0 CAMARÕES', '24/6'], ['BRASIL 1 x 1 SUÉCIA', '28/6'],
      ['OITAVAS  BRASIL 1 x 0 EUA', '4/7'], ['QUARTAS  BRASIL 3 x 2 HOLANDA', '9/7'], ['SEMI  BRASIL 1 x 0 SUÉCIA', '13/7'],
    ];
    rows.forEach(([a, d], i) => { jitterText(g, a, 34, 104 + i * 28, rng); jitterText(g, d, 430, 104 + i * 28, rng); });
    g.font = 'bold 26px sans-serif';
    jitterText(g, 'FINAL  BRASIL ___ x ___ ITÁLIA   17/7', 30, 282, rng);
    // lodo na base
    const grd = g.createLinearGradient(0, h * 0.7, 0, h);
    grd.addColorStop(0, 'rgba(40,48,34,0)'); grd.addColorStop(1, 'rgba(40,48,34,0.6)');
    g.fillStyle = grd; g.fillRect(0, h * 0.7, w, h * 0.3);
  });
}

export function signTex(lines: string[], bg: string, fg: string, w = 256, h = 160, border = fg): THREE.CanvasTexture {
  const rng = mulberry32(lines.join('').length * 7 + 3);
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = border; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = fg; g.textAlign = 'center';
    const lh = (h - 30) / lines.length;
    lines.forEach((l, i) => { g.font = `bold ${Math.min(30, Math.floor(lh * 0.62))}px sans-serif`; g.fillText(l, w / 2, 26 + lh * (i + 0.62)); });
    // ferrugem e sujeira
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${90 + rng() * 40},${50 + rng() * 20},20,${rng() * 0.35})`; g.beginPath(); g.arc(rng() * w, rng() * h, 1 + rng() * 6, 0, 7); g.fill(); }
  });
}

export function plaqueTex(): THREE.CanvasTexture {
  const rng = mulberry32(694);
  return canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#8a8c88'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2b2a26'; g.textAlign = 'center';
    g.font = 'bold 13px monospace'; g.fillText('TRASLADADO', w / 2, 18);
    g.font = '10px monospace'; g.fillText('PARAÚNA ENERGIA', w / 2, 34); g.fillText('06/94', w / 2, 50);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(120,66,30,${rng() * 0.5})`; g.beginPath(); g.arc(rng() * w, rng() * h, 1 + rng() * 5, 0, 7); g.fill(); }
  });
}

export function handTextTex(lines: string[], paper = '#d6ccb4', ink = '#1d2230', w = 256, h = 160, font = 'italic 26px serif'): THREE.CanvasTexture {
  const rng = mulberry32(lines.join('').length * 13 + 1);
  return canvasTex(w, h, (g) => {
    g.fillStyle = paper; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(110,90,60,${rng() * 0.12})`; g.beginPath(); g.arc(rng() * w, rng() * h, 4 + rng() * 18, 0, 7); g.fill(); }
    g.fillStyle = ink; g.font = font;
    lines.forEach((l, i) => jitterText(g, l, 16, 44 + i * 34, rng, 0.05));
  });
}

/** Tábua com "ZILÁ" a pincel atômico (letra de Lúcia). */
export function zilaPlankTex(): THREE.CanvasTexture {
  const rng = mulberry32(1926);
  return canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#6b5a46'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(40,30,20,${0.2 + rng() * 0.3})`; g.lineWidth = 1 + rng() * 2; g.beginPath(); const y = rng() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + rng() * 6 - 3, w * 0.6, y + rng() * 6 - 3, w, y + rng() * 4 - 2); g.stroke(); }
    g.fillStyle = '#121212'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center';
    jitterText(g, 'ZILÁ', w / 2, 50, rng, 0.04);
  });
}

/** Pegadas e mãos de lama no forro (dedos compridos demais), com arranhões. */
export function ceilingPrintsTex(seed: number): THREE.CanvasTexture {
  const rng = mulberry32(seed);
  return canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const mud = (a: number) => `rgba(${46 + rng() * 14},${38 + rng() * 10},${26 + rng() * 8},${a})`;
    // trilha diagonal manca: mão, mão, pé arrastado
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const cx = w * (0.1 + t * 0.8) + (i % 2 ? 40 : -40), cy = h * (0.92 - t * 0.84) + (rng() - 0.5) * 20;
      const ang = -0.7 + (rng() - 0.5) * 0.4;
      g.save(); g.translate(cx, cy); g.rotate(ang);
      g.fillStyle = mud(0.75);
      if (i % 3 !== 2) {
        // mão: palma + 5 dedos longos
        g.beginPath(); g.ellipse(0, 0, 16, 20, 0, 0, 7); g.fill();
        for (let f = 0; f < 5; f++) {
          const fa = -0.9 + f * 0.42, len = f === 0 ? 26 : 44 + rng() * 10;
          g.save(); g.rotate(fa); g.fillRect(-3, -18 - len, 6, len); g.beginPath(); g.arc(0, -18 - len, 4, 0, 7); g.fill(); g.restore();
        }
      } else {
        // pé arrastado (manca): mancha comprida
        g.beginPath(); g.ellipse(0, 10, 13, 34, 0, 0, 7); g.fill();
        g.fillStyle = mud(0.35); g.fillRect(-10, 40, 20, 50);
      }
      g.restore();
    }
    // respingos
    for (let i = 0; i < 160; i++) { g.fillStyle = mud(rng() * 0.5); g.beginPath(); g.arc(rng() * w, rng() * h, rng() * 3, 0, 7); g.fill(); }
    // arranhões compridos no forro
    g.strokeStyle = 'rgba(150,130,105,0.45)'; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const x0 = w * (0.15 + rng() * 0.7), y0 = h * (0.1 + rng() * 0.2);
      for (let f = 0; f < 4; f++) { g.lineWidth = 2 + rng() * 2; g.beginPath(); g.moveTo(x0 + f * 9, y0); g.lineTo(x0 + f * 9 + 30 + rng() * 20, y0 + 180 + rng() * 120); g.stroke(); }
    }
  });
}

/** Arranhões verticais compridos (portas e paredes da casa de Zilá, do chão até o teto). */
export function scratchesTex(): THREE.CanvasTexture {
  const rng = mulberry32(716);
  return canvasTex(256, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.lineCap = 'round';
    for (let k = 0; k < 7; k++) {
      const x0 = rng() * w * 0.85, y0 = h * (0.02 + rng() * 0.2), len = h * (0.45 + rng() * 0.5);
      const a = (rng() - 0.5) * 0.25;
      for (let f = 0; f < 4; f++) {
        g.strokeStyle = `rgba(${170 + rng() * 30},${158 + rng() * 25},${130 + rng() * 20},${0.35 + rng() * 0.3})`;
        g.lineWidth = 1.5 + rng() * 2.5;
        g.beginPath(); g.moveTo(x0 + f * 8, y0);
        g.quadraticCurveTo(x0 + f * 8 + Math.sin(a) * len * 0.5 + (rng() - 0.5) * 12, y0 + len * 0.5, x0 + f * 8 + Math.sin(a) * len, y0 + len); g.stroke();
      }
    }
  });
}

/** Mãos de lama num vidro, pelo lado de dentro. */
export function handprintsTex(): THREE.CanvasTexture {
  const rng = mulberry32(1607);
  return canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const cx = w * (0.2 + rng() * 0.6), cy = h * (0.3 + rng() * 0.5);
      g.save(); g.translate(cx, cy); g.rotate((rng() - 0.5) * 0.8);
      g.fillStyle = `rgba(${70 + rng() * 20},${58 + rng() * 12},40,${0.55 + rng() * 0.3})`;
      g.beginPath(); g.ellipse(0, 0, 18, 22, 0, 0, 7); g.fill();
      for (let f = 0; f < 5; f++) { g.save(); g.rotate(-0.85 + f * 0.42); g.fillRect(-3, -20 - (f ? 46 : 26), 6, f ? 46 : 26); g.restore(); }
      // escorrido
      g.fillRect(-6, 18, 4, 30 + rng() * 40); g.fillRect(5, 16, 3, 20 + rng() * 30);
      g.restore();
    }
  });
}

/** Foto de família de 1994 (cópia de Lúcia) — o rosto de Marta criança riscado a caneta (E9). */
export function familyPhotoTex(): THREE.CanvasTexture {
  const rng = mulberry32(1993);
  return canvasTex(256, 192, (g, w, h) => {
    g.fillStyle = '#e8e0cc'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9a8a6a'; g.fillRect(10, 10, w - 20, h - 34);
    // parede e porta
    g.fillStyle = '#b9ae8c'; g.fillRect(10, 10, w - 20, h - 34);
    g.fillStyle = '#5c4632'; g.fillRect(150, 26, 52, h - 50);
    const person = (x: number, y: number, s: number, shirt: string) => {
      g.fillStyle = shirt; g.beginPath(); g.ellipse(x, y + 34 * s, 16 * s, 34 * s, 0, 0, 7); g.fill();
      g.fillStyle = '#8a6448'; g.beginPath(); g.arc(x, y, 11 * s, 0, 7); g.fill();
      g.fillStyle = '#2a2018'; g.beginPath(); g.arc(x, y - 4 * s, 11 * s, Math.PI, 0); g.fill();
    };
    person(118, 52, 1.35, '#8c3c2e'); // Ademar (camisa xadrez)
    g.fillStyle = '#e6dccb'; g.beginPath(); g.ellipse(132, 98, 13, 9, 0.3, 0, 7); g.fill(); // Davi no colo
    g.fillStyle = '#9c7454'; g.beginPath(); g.arc(138, 92, 6, 0, 7); g.fill();
    person(70, 96, 0.9, '#6a7a96'); // Marta, 9 anos
    person(42, 112, 0.7, '#c8a040'); // Lúcia, 4 anos
    // rosto de Marta riscado a caneta
    g.strokeStyle = 'rgba(20,24,60,0.9)'; g.lineWidth = 2;
    for (let i = 0; i < 26; i++) { g.beginPath(); g.moveTo(70 + (rng() - 0.5) * 22, 96 + (rng() - 0.5) * 22); g.lineTo(70 + (rng() - 0.5) * 22, 96 + (rng() - 0.5) * 22); g.stroke(); }
    // desbotado e mancha d'água
    g.fillStyle = 'rgba(230,220,190,0.25)'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,100,60,0.18)'; g.beginPath(); g.ellipse(200, 150, 60, 40, 0.4, 0, 7); g.fill();
    g.fillStyle = '#3a3428'; g.font = 'italic 14px serif'; g.fillText('Desterro, jun/94', 16, h - 8);
  });
}

/** Mural de Lúcia: certidão, prontuário, recorte de jornal com a foto de Zilá, lista de traslados, barbante. */
export function muralTex(): THREE.CanvasTexture {
  const rng = mulberry32(1607);
  return canvasTex(1024, 560, (g, w, h) => {
    g.fillStyle = '#6e5636'; g.fillRect(0, 0, w, h); // cortiça
    for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(${60 + rng() * 60},${40 + rng() * 40},20,0.35)`; g.fillRect(rng() * w, rng() * h, 2, 2); }
    const paper = (x: number, y: number, pw: number, ph: number, title: string, lines: number, col = '#ddd5c2') => {
      g.save(); g.translate(x + pw / 2, y + ph / 2); g.rotate((rng() - 0.5) * 0.06); g.translate(-pw / 2, -ph / 2);
      g.fillStyle = col; g.fillRect(0, 0, pw, ph);
      g.fillStyle = '#1d1d1d'; g.font = 'bold 15px monospace'; g.fillText(title, 10, 22);
      g.fillStyle = 'rgba(30,30,30,0.7)';
      for (let i = 0; i < lines; i++) g.fillRect(10, 34 + i * 13, pw * (0.5 + rng() * 0.4), 3);
      g.fillStyle = '#b0302a'; g.beginPath(); g.arc(pw / 2, 6, 5, 0, 7); g.fill(); // alfinete
      g.restore();
    };
    paper(40, 40, 220, 280, 'CERTIDÃO DE ÓBITO', 18);
    g.fillStyle = '#20202a'; g.font = '12px monospace'; g.fillText('causa: indeterminada', 52, 300); g.fillText('— morte súbita', 52, 314);
    paper(300, 60, 230, 300, 'PRONTUÁRIO — H. REG.', 20);
    paper(570, 30, 250, 330, 'O PARAÚNA — jul/1994', 8, '#cfc6ae');
    g.fillStyle = '#4a4a46'; g.fillRect(590, 150, 120, 150); // foto de jornal (Zilá)
    g.fillStyle = '#6c6c66'; g.beginPath(); g.ellipse(650, 205, 30, 38, 0, 0, 7); g.fill();
    g.fillStyle = '#2a2a28'; g.font = 'bold 14px serif'; g.fillText('BENZEDEIRA SE RECUSA', 590, 330); g.fillText('A DEIXAR A CASA', 590, 346);
    paper(860, 50, 140, 420, 'TRASLADOS', 30, '#e2dccb');
    paper(120, 360, 300, 170, 'NOVA DESTERRO — reassent.', 9);
    paper(480, 390, 260, 140, 'fita: "pra Martinha"', 6, '#e9e3d0');
    // barbante vermelho
    g.strokeStyle = 'rgba(150,30,26,0.85)'; g.lineWidth = 2;
    const pins: [number, number][] = [[150, 46], [415, 66], [695, 36], [930, 56], [270, 366], [610, 396]];
    for (let i = 0; i < pins.length - 1; i++) { g.beginPath(); g.moveTo(pins[i][0], pins[i][1]); g.lineTo(pins[i + 1][0], pins[i + 1][1]); g.stroke(); }
    g.beginPath(); g.moveTo(695, 36); g.lineTo(270, 366); g.stroke();
  });
}

export function headstoneTex(lines: string[]): THREE.CanvasTexture {
  const rng = mulberry32(1971);
  return canvasTex(256, 192, (g, w, h) => {
    g.fillStyle = '#7d786e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${40 + rng() * 60},${50 + rng() * 50},${30 + rng() * 30},${rng() * 0.35})`; g.fillRect(rng() * w, rng() * h, 3, 3); }
    g.fillStyle = '#2e2b26'; g.textAlign = 'center';
    lines.forEach((l, i) => { g.font = i === lines.length - 1 ? '20px serif' : 'bold 22px serif'; g.fillText(l, w / 2, 50 + i * 36); });
    g.fillStyle = 'rgba(40,52,30,0.45)'; g.fillRect(0, h * 0.75, w, h * 0.25);
  });
}

export function phoneScreenTex(): THREE.CanvasTexture {
  const rng = mulberry32(2);
  return canvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#0b1218'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#25313b'; g.fillRect(4, 18, w - 8, 18); g.fillRect(4, 44, w - 22, 14); g.fillRect(18, 66, w - 22, 14);
    g.fillStyle = '#c0392b'; g.font = 'bold 10px sans-serif'; g.fillText('2%', w - 20, 11);
    g.strokeStyle = 'rgba(220,230,240,0.55)'; g.lineWidth = 1;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(20, 90); g.lineTo(rng() * w, rng() * h); g.stroke(); }
  });
}

// ------------------------------------------------------------------ peças estáticas (Builder)

/** Cilindro de `a` até `b` (galhos, escoras). */
export function limb(b: Builder, mat: MatKey, a: V3, c: V3, r0: number, r1: number, seg = 5, color = 0x5a5148): void {
  const d = c.clone().sub(a);
  const len = d.length();
  if (len < 0.01) return;
  d.normalize();
  const rz = -Math.asin(Math.max(-1, Math.min(1, d.x)));
  const rx = Math.atan2(d.z, d.y);
  b.cyl(mat, a.x, a.y, a.z, r0, r1, len, seg, { color, rx, rz });
}

/** Barra reta entre dois pontos (arame esticado, corrimão, cumeeira de lata). */
export function bar(b: Builder, mat: MatKey, a: V3, c: V3, t: number, color: number, cast = false): void {
  const d = c.clone().sub(a);
  const len = d.length();
  if (len < 0.01) return;
  const g = new THREE.BoxGeometry(len, t, t);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
  const m = new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  b.geo(mat, g, m, { color, cast, uvScale: 1 });
  g.dispose();
}

/** Poste de madeira de 1994 (rua): tronco, cruzeta, isoladores. Retorna o topo (onde passa a fiação). */
export function woodPole(b: Builder, x: number, y: number, z: number, h: number, rng: () => number, yaw = 0): V3 {
  const lean = (rng() - 0.5) * 0.06;
  const leanDir = rng() * Math.PI * 2;
  const rx = Math.cos(leanDir) * lean, rz = Math.sin(leanDir) * lean;
  b.cyl('bark', x, y - 0.8, z, 0.14, 0.1, h + 0.8, 7, { color: 0x4d443a, rx, rz });
  const up = new THREE.Vector3(0, h, 0).applyEuler(new THREE.Euler(rx, 0, rz));
  const top = new THREE.Vector3(x + up.x, y + up.y, z + up.z);
  b.box('planks', top.x, top.y - 0.35, top.z, 1.5, 0.1, 0.1, yaw, { color: 0x3f372f });
  for (const sx of [-0.6, -0.2, 0.6]) {
    const p = loc(top.x, top.z, yaw, sx, 0);
    b.cyl('ceramic', p.x, top.y - 0.3, p.z, 0.035, 0.028, 0.09, 6, { color: 0x5f6e78 });
  }
  b.collider(x, y + h / 2, z, 0.3, h, 0.3, 0, 'wood');
  return top.setY(top.y - 0.22);
}

/** Fita laranja de marcação (Lúcia) amarrada num poste/estaca: anel + duas pontas soltas. */
export function orangeTape(b: Builder, x: number, y: number, z: number, r: number, rng: () => number): void {
  b.cyl('tape', x, y, z, r + 0.012, r + 0.012, 0.05, 8, { cast: false });
  const a = rng() * Math.PI * 2;
  for (let i = 0; i < 2; i++) {
    const aa = a + (i ? 0.5 : -0.3);
    const px = x + Math.cos(aa) * (r + 0.02), pz = z + Math.sin(aa) * (r + 0.02);
    const len = 0.35 + rng() * 0.3;
    b.box('tape', px, y - len / 2, pz, 0.045, len, 0.006, -aa + Math.PI / 2, { cast: false });
  }
}

export interface FenceOpts { spacing?: number; wires?: number; collide?: boolean; color?: number; h?: number; stake?: number }
/**
 * Cerca de mourão: postes (com colisor) e arame farpado em parte dos vãos (com colisor no vão).
 * `wires` = fração dos vãos que ainda têm arame (0 = só mourões, passa-se entre eles).
 * Retorna o topo de cada mourão (para o grafo da criatura).
 */
export function fence(b: Builder, pts: V3[], rng: () => number, ground: (x: number, z: number) => number, o: FenceOpts = {}): V3[] {
  const sp = o.spacing ?? 2.4, wires = o.wires ?? 1, h0 = o.h ?? 1.35;
  const tops: V3[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], c = pts[i + 1];
    const n = Math.max(1, Math.round(Math.hypot(c.x - a.x, c.z - a.z) / sp));
    for (let k = 0; k < n + (i === pts.length - 2 ? 1 : 0); k++) {
      const x = a.x + ((c.x - a.x) * k) / n, z = a.z + ((c.z - a.z) * k) / n;
      const y = ground(x, z);
      const h = h0 + (rng() - 0.5) * 0.25;
      b.cyl('bark', x, y - 0.4, z, 0.075, 0.055, h + 0.4, 5, { color: o.color ?? 0x5a5148, rx: (rng() - 0.5) * 0.12, rz: (rng() - 0.5) * 0.12 });
      if (o.collide !== false) b.collider(x, y + h / 2, z, 0.18, h, 0.18, 0, 'wood');
      tops.push(new THREE.Vector3(x, y + h - 0.05, z));
    }
  }
  for (let i = 0; i < tops.length - 1; i++) {
    const a = tops[i], c = tops[i + 1];
    if (Math.hypot(c.x - a.x, c.z - a.z) > sp * 1.8) continue;
    if (rng() > wires) continue;
    for (const dy of [-0.18, -0.62]) bar(b, 'wire', a.clone().setY(a.y + dy), c.clone().setY(c.y + dy + (rng() - 0.5) * 0.05), 0.012, 0x2b2520);
    if (o.collide !== false) {
      const mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2, my = (a.y + c.y) / 2 - 0.6;
      b.collider(mx, my, mz, Math.hypot(c.x - a.x, c.z - a.z), 1.3, 0.12, Math.atan2(-(c.z - a.z), c.x - a.x), 'wood');
    }
  }
  return tops;
}

/** Armário-esconderijo: duas folhas quase fechadas, com fresta no meio (visão do esconderijo). */
export function hideWardrobe(b: Builder, x: number, y: number, z: number, rot: number, color = 0x4f4034): void {
  const w = 1.1, d = 0.6, h = 2.0;
  for (const sx of [-1, 1]) {
    const p = loc(x, z, rot, sx * (w / 2 - 0.02), 0);
    b.box('planks', p.x, y + h / 2, p.z, 0.04, h, d, rot, { color, collide: 'wood' });
  }
  const bk = loc(x, z, rot, 0, -d / 2 + 0.02);
  b.box('planks', bk.x, y + h / 2, bk.z, w, h, 0.03, rot, { color, collide: 'wood' });
  b.box('planks', x, y + h - 0.02, z, w + 0.08, 0.06, d + 0.05, rot, { color });
  b.box('planks', x, y + 0.06, z, w, 0.12, d, rot, { color });
  // cornija e pés
  b.box('planks', x, y + h + 0.05, z, w + 0.14, 0.08, d + 0.1, rot, { color: 0x3e3329 });
  // folhas: a esquerda um dedo aberta, a direita fechada — fresta de ~4 cm
  const leafW = w / 2 - 0.04;
  const lh = loc(x, z, rot, -w / 2 + 0.03, d / 2 - 0.01);
  const g = new THREE.BoxGeometry(leafW, h - 0.16, 0.025);
  g.translate(leafW / 2, 0, 0);
  b.geo('planks', g, new THREE.Matrix4().compose(new THREE.Vector3(lh.x, y + h / 2, lh.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot + 0.06, 0)), new THREE.Vector3(1, 1, 1)), { color, uvScale: 1 });
  g.dispose();
  const rp = loc(x, z, rot, w / 4 + 0.01, d / 2 - 0.01);
  b.box('planks', rp.x, y + h / 2, rp.z, leafW, h - 0.16, 0.025, rot, { color });
  // espelho manchado na folha direita e puxadores
  const mp = loc(x, z, rot, w / 4 + 0.01, d / 2 + 0.005);
  b.box('glass', mp.x, y + 1.2, mp.z, 0.28, 0.7, 0.01, rot, { color: 0x3a4248 });
  for (const sx of [-0.05, 0.06]) { const kp = loc(x, z, rot, sx, d / 2 + 0.02); b.box('iron', kp.x, y + 1.05, kp.z, 0.02, 0.08, 0.02, rot, { color: 0x2c2620 }); }
  b.collider(loc(x, z, rot, 0, d / 2 - 0.01).x, y + h / 2, loc(x, z, rot, 0, d / 2 - 0.01).z, w, h, 0.04, rot, 'wood');
}

/** Carro de passeio parado (Marta: sedã escuro; Lúcia: hatch claro). Frente = +X local. */
export function car(b: Builder, x: number, y: number, z: number, rot: number, color: number, hatch: boolean): void {
  const L = hatch ? 3.7 : 4.3, W = 1.62;
  b.box('metal', x, y + 0.62, z, L, 0.62, W, rot, { color, collide: 'metal', uvScale: 3 });
  const cab = loc(x, z, rot, hatch ? -0.35 : -0.2, 0);
  b.box('metal', cab.x, y + 1.18, cab.z, hatch ? 2.1 : 2.2, 0.5, W - 0.12, rot, { color });
  b.collider(cab.x, y + 1.18, cab.z, 2.2, 0.5, W - 0.12, rot, 'metal');
  for (const sz of [-1, 1]) {
    const gw = loc(x, z, rot, hatch ? -0.35 : -0.2, sz * (W / 2 - 0.055));
    b.box('glass', gw.x, y + 1.2, gw.z, hatch ? 1.9 : 2.0, 0.38, 0.02, rot, { color: 0x121820 });
  }
  const ws = loc(x, z, rot, hatch ? 0.72 : 0.92, 0);
  b.box('glass', ws.x, y + 1.18, ws.z, 0.04, 0.42, W - 0.2, rot, { color: 0x121820 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = loc(x, z, rot, sx * (L / 2 - 0.75), sz * (W / 2 - 0.05));
    b.cyl('dark', p.x, y + 0.31, p.z, 0.31, 0.31, 0.2, 12, { color: 0x111111, rx: Math.PI / 2, ry: rot });
  }
  // para-choques e lanternas
  for (const sx of [-1, 1]) { const p = loc(x, z, rot, sx * (L / 2 + 0.03), 0); b.box('metal', p.x, y + 0.45, p.z, 0.08, 0.16, W, rot, { color: 0x2a2a2a }); }
  for (const sz of [-1, 1]) { const p = loc(x, z, rot, -L / 2 - 0.01, sz * 0.6); b.box('paint', p.x, y + 0.72, p.z, 0.03, 0.12, 0.28, rot, { color: 0x5a1010 }); }
  // poeira de estrada de terra na lataria
  b.box('mudprop', x, y + 0.34, z, L + 0.02, 0.12, W + 0.02, rot, { color: 0x8a7b62, cast: false });
}

/** Túmulo de alvenaria fechado com lápide. */
export function tomb(b: Builder, x: number, y: number, z: number, rot: number, rng: () => number, child = false): void {
  const L = child ? 1.4 : 2.1, W = child ? 0.75 : 0.95, H = 0.45 + rng() * 0.2;
  const col = new THREE.Color(0x7f7a70).multiplyScalar(0.8 + rng() * 0.3);
  b.box('stone', x, y + H / 2 - 0.3, z, W, H + 0.6, L, rot, { color: col, collide: 'stone', uvScale: 1.2 });
  const hp = loc(x, z, rot, 0, -L / 2 + 0.08);
  b.box('stone', hp.x, y + H + 0.35, hp.z, W * 0.8, 0.75, 0.12, rot + (rng() - 0.5) * 0.08, { color: col, collide: 'stone' });
  // lodo e limo na base
  b.box('mudprop', x, y + 0.04, z, W + 0.2, 0.1, L + 0.2, rot, { color: 0x4a4a36, cast: false });
}

/** Carneira vazia de traslado (sem tampa; fundo de terra). Retorna a posição da plaquinha. */
export function emptyVault(b: Builder, x: number, y: number, z: number, rot: number, rng: () => number): { x: number; y: number; z: number } {
  const L = 2.1, W = 0.95, H = 0.5, t = 0.12;
  const col = new THREE.Color(0x7a756a).multiplyScalar(0.8 + rng() * 0.3);
  for (const sx of [-1, 1]) { const p = loc(x, z, rot, sx * (W / 2 - t / 2), 0); b.box('stone', p.x, y + H / 2 - 0.25, p.z, t, H + 0.5, L, rot, { color: col, collide: 'stone' }); }
  for (const sz of [-1, 1]) { const p = loc(x, z, rot, 0, sz * (L / 2 - t / 2)); b.box('stone', p.x, y + H / 2 - 0.25, p.z, W, H + 0.5, t, rot, { color: col, collide: 'stone' }); }
  b.box('mudprop', x, y + 0.03, z, W - 0.2, 0.06, L - 0.2, rot, { color: 0x3c3428, cast: false });
  // laje removida encostada ao lado
  const sl = loc(x, z, rot, W / 2 + 0.25, 0.2);
  const g = new THREE.BoxGeometry(0.85, 0.07, 1.9);
  b.geo('stone', g, new THREE.Matrix4().compose(new THREE.Vector3(sl.x, y + 0.25, sl.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0.45 + rng() * 0.3, 'YXZ')), new THREE.Vector3(1, 1, 1)), { color: col, uvScale: 1 });
  g.dispose();
  const pl = loc(x, z, rot, 0, -L / 2 - 0.005);
  return { x: pl.x, y: y + H - 0.12, z: pl.z };
}

// ------------------------------------------------------------------ props dinâmicos (Object3D separados)

function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, cast = true): THREE.Mesh {
  const me = new THREE.Mesh(g, m);
  me.position.set(x, y, z);
  me.castShadow = cast; me.receiveShadow = true;
  return me;
}

export function candleGroup(): { group: THREE.Group; flame: THREE.Object3D } {
  const group = new THREE.Group();
  group.add(mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.15, 10), pmat(0xe9e0c8, 0.7, 0, 0x140c04), 0, 0.075, 0, false));
  const flame = new THREE.Group();
  flame.position.y = 0.165;
  const core = mesh(new THREE.ConeGeometry(0.011, 0.045, 8), glowMat(0xffc879, 0.95), 0, 0.012, 0, false);
  flame.add(core);
  const halo = glowSprite(0xffa04a, 0.36);
  halo.position.y = 0.01;
  flame.add(halo);
  group.add(flame);
  group.name = 'candle';
  return { group, flame };
}

export function bellGroup(): THREE.Group {
  const pts: THREE.Vector2[] = [];
  const prof = [[0.05, 0.62], [0.2, 0.6], [0.27, 0.5], [0.3, 0.3], [0.36, 0.1], [0.42, 0.0], [0.4, -0.02]];
  for (const [r, yy] of prof) pts.push(new THREE.Vector2(r, yy));
  const g = new THREE.LatheGeometry(pts, 18);
  const grp = new THREE.Group();
  const body = mesh(g, pmat(0x3d3a2e, 0.55, 0.75), 0, -0.68, 0);
  const sideMat = body.material as THREE.MeshStandardMaterial;
  sideMat.side = THREE.DoubleSide;
  grp.add(body);
  grp.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), pmat(0x2a2620, 0.6, 0.6), 0, -0.6, 0));
  grp.add(mesh(new THREE.BoxGeometry(0.1, 0.12, 0.1), pmat(0x2a2620, 0.7, 0.5), 0, -0.02, 0));
  grp.name = 'bell';
  return grp;
}

export function backpackGroup(): THREE.Group {
  const g = new THREE.Group();
  const green = pmat(0x3f4a34, 0.9);
  const body = mesh(new THREE.BoxGeometry(0.34, 0.46, 0.2), green, 0, 0.23, 0);
  g.add(body);
  g.add(mesh(new THREE.BoxGeometry(0.28, 0.18, 0.07), pmat(0x353f2c, 0.9), 0, 0.17, 0.13));
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.2, 10, 1, false, 0, Math.PI), green, 0, 0.46, 0)).rotation.z = Math.PI / 2;
  (g.children[2] as THREE.Mesh).rotation.set(0, 0, Math.PI / 2);
  for (const sx of [-0.1, 0.1]) g.add(mesh(new THREE.BoxGeometry(0.04, 0.4, 0.015), pmat(0x22261e, 0.9), sx, 0.24, -0.11));
  // fita laranja no zíper
  g.add(mesh(new THREE.BoxGeometry(0.03, 0.12, 0.004), pmat(0xff6a1a, 0.6, 0, 0x2a0d00), 0.12, 0.38, 0.105));
  g.name = 'lucia_backpack';
  return g;
}

export function recorderGroup(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.06, 0.02, 0.11), pmat(0x222326, 0.5, 0.3), 0, 0.01, 0));
  g.add(mesh(new THREE.BoxGeometry(0.012, 0.006, 0.012), pmat(0xb01810, 0.4, 0, 0x6a0800, 1.5), 0.018, 0.022, 0.035));
  g.add(mesh(new THREE.BoxGeometry(0.045, 0.004, 0.035), pmat(0x48505a, 0.3, 0.2), 0, 0.021, -0.02));
  g.name = 'recorder';
  return g;
}

export function cameraGroup(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.13, 0.08, 0.06), pmat(0x1b1c1e, 0.5, 0.2), 0, 0.04, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.05, 12), pmat(0x111111, 0.4, 0.4), 0.02, 0.04, 0.05)).rotation.x = Math.PI / 2;
  g.name = 'lucia_camera';
  return g;
}

export function walkmanGroup(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.11, 0.03, 0.085), pmat(0xa8aab0, 0.35, 0.6), 0, 0.015, 0));
  g.add(mesh(new THREE.BoxGeometry(0.07, 0.003, 0.045), pmat(0x2a2c30, 0.2, 0.1), 0, 0.031, 0.008));
  // fones
  const arc = new THREE.TorusGeometry(0.07, 0.006, 5, 14, Math.PI);
  const hp = mesh(arc, pmat(0x1a1a1a, 0.6), 0.12, 0.006, 0.02);
  hp.rotation.x = -Math.PI / 2;
  g.add(hp);
  for (const sx of [0.05, 0.19]) g.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.015, 10), pmat(0xd06a20, 0.8), sx, 0.008, 0.02));
  g.name = 'walkman';
  return g;
}

export function tapesGroup(n = 3): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const t = mesh(new THREE.BoxGeometry(0.1, 0.014, 0.064), pmat(i === n - 1 ? 0x8a6a3a : 0x2d2d30, 0.6), (i - 1) * 0.02, 0.007 + i * 0.015, i * 0.012);
    t.rotation.y = (i - 1) * 0.25;
    g.add(t);
    const lab = mesh(new THREE.BoxGeometry(0.075, 0.002, 0.03), pmat(0xd8d0b8, 0.9), (i - 1) * 0.02, 0.0145 + i * 0.015, i * 0.012);
    lab.rotation.y = (i - 1) * 0.25;
    g.add(lab);
  }
  g.name = 'tapes';
  return g;
}

export function paperGroup(tex: THREE.Texture, w = 0.16, h = 0.1): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  const p = mesh(new THREE.PlaneGeometry(w, h), m, 0, 0.003, 0, false);
  p.rotation.x = -Math.PI / 2;
  g.add(p);
  return g;
}

export function radioGroup(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.065, 0.17, 0.04), pmat(0xd8a820, 0.6), 0, 0.085, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.16, 6), pmat(0x111111, 0.6), 0.02, 0.25, 0));
  g.add(mesh(new THREE.BoxGeometry(0.045, 0.05, 0.004), pmat(0x1c1c1c, 0.4), 0, 0.12, 0.021));
  g.name = 'radio';
  return g;
}

export function thermosGroup(fallen = false): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.3, 12), pmat(0x7a2a22, 0.5, 0.3), 0, 0.15, 0);
  const cap = mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.06, 12), pmat(0x2a2a2a, 0.5), 0, 0.33, 0);
  g.add(body, cap);
  if (fallen) { g.rotation.z = Math.PI / 2; g.position.y = 0.055; }
  g.name = 'thermos';
  return g;
}

export function cellsGroup(n = 2): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const c = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.06, 10), pmat(0x2a3a8a, 0.45, 0.4), i * 0.036, 0.016, 0);
    c.rotation.z = Math.PI / 2;
    g.add(c);
    const tip = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 6), pmat(0xb8b8b0, 0.3, 0.8), i * 0.036 + 0.033, 0.016, 0);
    tip.rotation.z = Math.PI / 2;
    g.add(tip);
  }
  g.name = 'cells';
  return g;
}

export function phoneGroup(screen: THREE.Texture): { group: THREE.Group; screen: THREE.Mesh } {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.075, 0.009, 0.155), pmat(0x141518, 0.35, 0.3), 0, 0.0045, 0));
  const sm = new THREE.MeshBasicMaterial({ map: screen, color: 0x000000 });
  const s = mesh(new THREE.PlaneGeometry(0.066, 0.14), sm, 0, 0.0095, 0, false);
  s.rotation.x = -Math.PI / 2;
  g.add(s);
  g.name = 'lucia_phone';
  return { group: g, screen: s };
}

export function flashlightGroup(lensOn: THREE.Material): { group: THREE.Group; lens: THREE.Mesh } {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 10), pmat(0x1a1a1c, 0.45, 0.7), 0, 0.02, 0);
  body.rotation.z = Math.PI / 2;
  const head = mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.05, 12), pmat(0x1a1a1c, 0.45, 0.7), 0.12, 0.025, 0);
  head.rotation.z = Math.PI / 2;
  const lens = mesh(new THREE.CircleGeometry(0.026, 12), lensOn, 0.146, 0.025, 0, false);
  lens.rotation.y = Math.PI / 2;
  g.add(body, head, lens);
  return { group: g, lens };
}

export function crowbarGroup(): THREE.Group {
  const g = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.75, 6), pmat(0x5a2a22, 0.5, 0.6), 0, 0.012, 0);
  shaft.rotation.z = Math.PI / 2;
  const hook = mesh(new THREE.TorusGeometry(0.04, 0.012, 5, 8, Math.PI), pmat(0x5a2a22, 0.5, 0.6), -0.37, 0.012, 0.04);
  hook.rotation.x = Math.PI / 2;
  g.add(shaft, hook);
  g.name = 'crowbar';
  return g;
}

/** Casaco no cabide (E8): de relance, parece alguém de pé, encostado na parede. */
export function coatGroup(): THREE.Group {
  const g = new THREE.Group();
  const cloth = pmat(0x2c2a26, 0.95);
  const body = mesh(new THREE.CylinderGeometry(0.17, 0.26, 1.05, 10, 1, true), cloth, 0, 1.05, 0);
  (body.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  g.add(body);
  g.add(mesh(new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), cloth, 0, 1.56, 0));
  for (const sx of [-1, 1]) { const arm = mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.78, 6), cloth, sx * 0.2, 1.15, 0.02); arm.rotation.z = sx * 0.08; g.add(arm); }
  // chapéu no gancho, à altura de uma cabeça
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.13, 10), pmat(0x24211c, 0.9), 0, 1.78, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.015, 12), pmat(0x24211c, 0.9), 0, 1.72, 0));
  g.add(mesh(new THREE.BoxGeometry(0.06, 0.04, 0.12), pmat(0x3a3028, 0.8), 0, 1.66, -0.08));
  g.name = 'e8_coat';
  return g;
}

export function coatFloorGroup(): THREE.Group {
  const g = new THREE.Group();
  const m = mesh(new THREE.BoxGeometry(0.62, 0.06, 1.0), pmat(0x1f1d1a, 0.35), 0, 0.03, 0);
  m.rotation.y = 0.4;
  g.add(m);
  g.add(mesh(new THREE.BoxGeometry(0.55, 0.03, 0.18), pmat(0x1f1d1a, 0.35), 0.3, 0.02, 0.35));
  g.name = 'e8_coat_floor';
  return g;
}

export function rattleGroup(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), pmat(0xd6c27a, 0.45), 0, 0.035, 0));
  const h = mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.09, 8), pmat(0x7aa0c8, 0.45), 0.055, 0.03, 0);
  h.rotation.z = Math.PI / 2 - 0.2;
  g.add(h);
  g.name = 'rattle';
  return g;
}

export function glassCup(): THREE.Mesh {
  const m = new THREE.MeshStandardMaterial({ color: 0x9fb4b0, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.45 });
  const c = mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.1, 12, 1, true), m, 0, 0.05, 0, false);
  m.side = THREE.DoubleSide;
  c.name = 'e14_glass';
  return c;
}

export function jarGroup(): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xb8c8b0, roughness: 0.1, transparent: true, opacity: 0.5 });
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12), m, 0, 0.08, 0, false));
  g.add(mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.025, 12), pmat(0x8a6a2a, 0.5, 0.6), 0, 0.17, 0));
  g.add(mesh(new THREE.BoxGeometry(0.08, 0.1, 0.04), pmat(0xd8d0b8, 0.9), 0, 0.08, 0));
  g.name = 's2_jar';
  return g;
}

export function abajurGroup(shade: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.04, 12), pmat(0x6a5a40, 0.5, 0.4), 0, 0.02, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 6), pmat(0x6a5a40, 0.5, 0.4), 0, 0.2, 0));
  const s = mesh(new THREE.CylinderGeometry(0.08, 0.15, 0.17, 14, 1, true), shade, 0, 0.4, 0, false);
  g.add(s);
  g.name = 'abajur';
  return g;
}

export function binocularsGroup(): THREE.Group {
  const g = new THREE.Group();
  for (const sx of [-0.035, 0.035]) { const t = mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.13, 10), pmat(0x1e1e1e, 0.6, 0.2), sx, 0.03, 0); t.rotation.x = Math.PI / 2; g.add(t); }
  g.name = 'binoculars';
  return g;
}

export function headlampGroup(lensOn: THREE.Material): { group: THREE.Group; lens: THREE.Mesh } {
  const g = new THREE.Group();
  const band = mesh(new THREE.TorusGeometry(0.09, 0.012, 5, 16), pmat(0x1c1c1c, 0.9), 0, 0.012, 0);
  band.rotation.x = Math.PI / 2;
  g.add(band);
  g.add(mesh(new THREE.BoxGeometry(0.06, 0.04, 0.035), pmat(0x2b2b2b, 0.5, 0.3), 0, 0.03, 0.095));
  const lens = mesh(new THREE.CircleGeometry(0.016, 10), lensOn, 0, 0.03, 0.114, false);
  g.add(lens);
  g.name = 'miro_headlamp';
  return { group: g, lens };
}

/** Cassete avulsa (S3, porta-luvas do carro da Lúcia). */
export function cassette(labelColor = 0xd8d0b8): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.1, 0.014, 0.064), pmat(0x1e1e22, 0.6), 0, 0.007, 0));
  g.add(mesh(new THREE.BoxGeometry(0.08, 0.002, 0.035), pmat(labelColor, 0.9), 0, 0.0145, 0));
  return g;
}

export function candlesPack(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8), pmat(0xe8dfc8, 0.7), (i - 1.5) * 0.026, 0.012, 0)).rotation.z = Math.PI / 2;
  for (const c of g.children) c.rotation.z = Math.PI / 2;
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.016, 0.035), pmat(0x9a3a20, 0.8), 0, 0.008, 0.07));
  g.name = 'candles_pack';
  return g;
}

/** Placeholder de personagem (o modelo GLB entra aqui). Frente = +Z local. Marcador invisível em produção. */
export function charSlot(name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.userData.slot = true;
  return g;
}
