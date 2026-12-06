// Materiais do mundo. Texturas CC0 (ambientCG) em WebP; tingimento por cor de vértice.
import * as THREE from 'three/webgpu';
import { texture, uv, vec2, mix, smoothstep, positionWorld, float, vertexColor, mx_noise_float, vec3 } from 'three/tsl';

export type MatKey =
  | 'plaster' | 'roof' | 'floorwood' | 'planks' | 'rust' | 'metal' | 'tiles' | 'stone' | 'concrete'
  | 'fabric' | 'paint' | 'dark' | 'iron' | 'bark' | 'ceramic' | 'paper' | 'glass' | 'wire' | 'tape' | 'candle' | 'mudprop';

export interface MatSet {
  get(k: MatKey): THREE.Material;
  terrain: THREE.Material;
  textures: Record<string, THREE.Texture>;
}

const TEX = ['mud', 'mudcrack', 'plaster', 'roof', 'floorwood', 'planks', 'rust', 'metal', 'tiles', 'stone', 'concrete', 'fabric'];

export async function loadMaterials(base: string, onProgress: (k: number) => void, maxAniso: number): Promise<MatSet> {
  const loader = new THREE.TextureLoader();
  const textures: Record<string, THREE.Texture> = {};
  const jobs: Promise<void>[] = [];
  let done = 0;
  const total = TEX.length * 3;
  for (const name of TEX) {
    for (const tag of ['c', 'n', 'r']) {
      jobs.push(loader.loadAsync(`${base}tex/${name}_${tag}.webp`).then((t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = maxAniso;
        if (tag === 'c') t.colorSpace = THREE.SRGBColorSpace;
        textures[`${name}_${tag}`] = t;
      }).catch(() => { /* textura ausente: material liso */ }).finally(() => onProgress(++done / total)));
    }
  }
  await Promise.all(jobs);

  const std = (name: string | null, color: number, rough = 0.9, metal = 0, normalScale = 1): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, vertexColors: true });
    if (name) {
      if (textures[`${name}_c`]) m.map = textures[`${name}_c`];
      if (textures[`${name}_n`]) { m.normalMap = textures[`${name}_n`]; m.normalScale = new THREE.Vector2(normalScale, normalScale); }
      if (textures[`${name}_r`]) m.roughnessMap = textures[`${name}_r`];
    }
    return m;
  };

  const mats: Partial<Record<MatKey, THREE.Material>> = {};
  mats.plaster = std('plaster', 0xffffff, 1, 0, 1);
  mats.roof = std('roof', 0xffffff, 1, 0, 1.2);
  mats.floorwood = std('floorwood', 0xffffff, 1, 0, 1);
  mats.planks = std('planks', 0xffffff, 1, 0, 1);
  mats.rust = std('rust', 0xffffff, 1, 0.3, 1);
  mats.metal = std('metal', 0xffffff, 0.8, 0.4, 1);
  mats.tiles = std('tiles', 0xffffff, 0.8, 0, 1);
  mats.stone = std('stone', 0xffffff, 1, 0, 1.3);
  mats.concrete = std('concrete', 0xffffff, 1, 0, 1);
  mats.fabric = std('fabric', 0xffffff, 1, 0, 0.6);
  mats.paint = std(null, 0xffffff, 0.85);
  mats.dark = std(null, 0x050505, 1);
  mats.iron = std('rust', 0x7a7a7a, 0.7, 0.6, 0.8);
  mats.bark = std('planks', 0x6b6158, 1, 0, 1.5);
  mats.ceramic = std(null, 0xe8e2d4, 0.35);
  mats.paper = std(null, 0xd9d0bb, 0.95);
  mats.wire = std(null, 0x111111, 0.6, 0.5);
  mats.tape = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.6, emissive: 0x2a0d00, vertexColors: true });
  mats.candle = new THREE.MeshStandardMaterial({ color: 0xeee6d0, roughness: 0.6, emissive: 0x110b04, vertexColors: true });
  mats.mudprop = std('mud', 0x9a8f80, 1, 0, 1);
  const glass = new THREE.MeshStandardMaterial({ color: 0x223038, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.35, vertexColors: true });
  mats.glass = glass;

  // Terreno: barro molhado embaixo, rachado em cima, manchas por ruído; mais escuro e liso perto d'água.
  const terrain = new THREE.MeshStandardNodeMaterial();
  const mudC = textures.mud_c, crackC = textures.mudcrack_c, mudN = textures.mud_n, mudR = textures.mud_r;
  if (mudC && crackC) {
    const wuv = positionWorld.xz.mul(0.25);
    const n = mx_noise_float(positionWorld.xz.mul(0.045)).mul(0.5).add(0.5);
    const dryK = smoothstep(float(-0.4), float(1.6), positionWorld.y.add(n.mul(1.4).sub(0.7))).toVar();
    const wet = mix(texture(mudC, wuv).rgb.mul(vec3(0.42, 0.37, 0.31)), texture(crackC, wuv.mul(0.7)).rgb.mul(vec3(0.62, 0.56, 0.48)), dryK);
    terrain.colorNode = wet.mul(vertexColor().rgb);
    terrain.roughnessNode = mix(texture(mudR ?? mudC, wuv).r.mul(0.55).add(0.18), float(0.95), dryK);
    terrain.normalMap = mudN ?? null;
    terrain.normalScale = new THREE.Vector2(0.8, 0.8);
  } else {
    terrain.color = new THREE.Color(0x3a3128);
    terrain.roughness = 0.9;
  }
  terrain.vertexColors = true;
  void uv; void vec2;

  return {
    get: (k) => mats[k] ?? mats.paint!,
    terrain,
    textures,
  };
}
