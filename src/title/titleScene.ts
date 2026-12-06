// Cena 3D ao vivo da tela de título: a represa cheia, a torre da igreja meio submersa, lua, névoa.
// Tudo procedural: nenhum download além do código.
import * as THREE from 'three/webgpu';
import { makeWaterNormalTexture, makeSkyDome, makeMoonSprite } from '../world/skyWater';

export interface TitleScene {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update(dt: number, t: number): void;
  dispose(): void;
}

function towerGeometry(): THREE.Group {
  const g = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: 0x8d877c, roughness: 0.95 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 1 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.9 });
  // fuste quadrado com cantos reforçados
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(4.2, 14, 4.2), wall);
  shaft.position.y = 7;
  g.add(shaft);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.6, 14.2, 0.6), wall);
    c.position.set(sx * 2.05, 7.1, sz * 2.05);
    g.add(c);
  }
  // cornija
  const corn = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.35, 4.9), wall);
  corn.position.y = 14.1;
  g.add(corn);
  // vãos dos sinos (arcos escuros) nas quatro faces
  const arch = new THREE.Shape();
  arch.moveTo(-0.7, 0); arch.lineTo(0.7, 0); arch.lineTo(0.7, 1.6);
  arch.absarc(0, 1.6, 0.7, 0, Math.PI, false); arch.lineTo(-0.7, 0);
  const archGeo = new THREE.ShapeGeometry(arch, 12);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(archGeo, dark);
    const a = (i * Math.PI) / 2;
    m.position.set(Math.sin(a) * 2.13, 11.1, Math.cos(a) * 2.13);
    m.rotation.y = a;
    g.add(m);
  }
  // janela baixa (de onde a luz pisca)
  const winGeo = new THREE.PlaneGeometry(0.55, 0.9);
  const win = new THREE.Mesh(winGeo, dark);
  win.position.set(0, 8.2, 2.12);
  win.name = 'window';
  g.add(win);
  // telhado piramidal com cruz de ferro
  const pyr = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4.2, 4, 1), roof);
  pyr.position.y = 16.4;
  pyr.rotation.y = Math.PI / 4;
  g.add(pyr);
  const iron = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.6, metalness: 0.6 });
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 0.08), iron);
  crossV.position.y = 19.0;
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.08), iron);
  crossH.position.y = 19.2;
  g.add(crossV, crossH);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

function deadTrees(count: number, rng: () => number): THREE.InstancedMesh {
  const geo = new THREE.CylinderGeometry(0.05, 0.16, 1, 5, 1, true);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0x2b2722, roughness: 1 });
  const im = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    const x = -70 + rng() * 140;
    const z = -40 - rng() * 120;
    const h = 2 + rng() * 6;
    e.set((rng() - 0.5) * 0.25, rng() * 6, (rng() - 0.5) * 0.25);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, -1.2, z), q, new THREE.Vector3(1, h, 1));
    im.setMatrixAt(i, m);
  }
  return im;
}

export function createTitleScene(aspect: number): TitleScene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070b);
  scene.fog = new THREE.FogExp2(0x0b1018, 0.012);

  const camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 900);
  camera.position.set(-6, 1.35, 34);

  let seed = 1337;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // céu + lua
  const sky = makeSkyDome(0x0b1220, 0x020306, 1.0);
  scene.add(sky);
  const moonDir = new THREE.Vector3(0.42, 0.33, -0.85).normalize();
  const moon = makeMoonSprite(28);
  moon.position.copy(moonDir).multiplyScalar(600);
  scene.add(moon);

  const hemi = new THREE.HemisphereLight(0x33435e, 0x0a0806, 0.55);
  scene.add(hemi);
  const moonLight = new THREE.DirectionalLight(0xbfd0ff, 1.25);
  moonLight.position.copy(moonDir).multiplyScalar(80);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  const sc = moonLight.shadow.camera as THREE.OrthographicCamera;
  sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 200;
  moonLight.shadow.bias = -0.0005;
  scene.add(moonLight);

  // água
  const normalTex = makeWaterNormalTexture(256);
  normalTex.wrapS = normalTex.wrapT = THREE.RepeatWrapping;
  normalTex.repeat.set(40, 40);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x05080c, roughness: 0.08, metalness: 0.0, normalMap: normalTex,
    normalScale: new THREE.Vector2(0.35, 0.35), clearcoat: 1, clearcoatRoughness: 0.12,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  scene.add(water);

  // torre meio submersa (o nível da água corta a torre na altura dos sinos, como no epílogo)
  const tower = towerGeometry();
  tower.position.set(6, -6.5, -40);
  tower.rotation.y = -0.35;
  scene.add(tower);
  // luz da janela (três piscadas)
  const blink = new THREE.PointLight(0xffd9a0, 0, 10, 2);
  blink.position.set(0, 8.2, 2.6);
  tower.add(blink);
  const winMesh = tower.getObjectByName('window') as THREE.Mesh;
  const winMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  winMesh.material = winMat;

  // margem distante (serra) e paliteiro
  const ridgeGeo = new THREE.PlaneGeometry(1200, 120, 120, 1);
  const pos = ridgeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    if (pos.getY(i) > 0) pos.setY(i, 20 + Math.sin(x * 0.012) * 14 + Math.sin(x * 0.041 + 2) * 6 + Math.sin(x * 0.13) * 1.5);
    else pos.setY(i, -5);
  }
  ridgeGeo.computeVertexNormals();
  const ridge = new THREE.Mesh(ridgeGeo, new THREE.MeshStandardMaterial({ color: 0x07090c, roughness: 1 }));
  ridge.position.set(0, 0, -360);
  scene.add(ridge);
  scene.add(deadTrees(70, rng));

  let blinkTimer = 6;
  let blinkPhase = -1;
  const camBase = camera.position.clone();
  const look = new THREE.Vector3(4, 5.5, -40);

  return {
    scene,
    camera,
    update(dt, t) {
      normalTex.offset.x = t * 0.004;
      normalTex.offset.y = t * 0.0065;
      // câmera deriva devagar, respirando na altura da água
      camera.position.set(
        camBase.x + Math.sin(t * 0.05) * 3.2,
        camBase.y + Math.sin(t * 0.33) * 0.06 + Math.sin(t * 0.21) * 0.04,
        camBase.z - Math.min(t * 0.06, 9),
      );
      camera.lookAt(look.x + Math.sin(t * 0.07) * 0.6, look.y + Math.sin(t * 0.11) * 0.15, look.z);
      camera.rotation.z += Math.sin(t * 0.17) * 0.004;
      // três piscadas a cada ~22 s
      blinkTimer -= dt;
      if (blinkTimer <= 0 && blinkPhase < 0) blinkPhase = 0;
      if (blinkPhase >= 0) {
        blinkPhase += dt;
        const k = Math.floor(blinkPhase / 0.42);
        const on = k < 6 && k % 2 === 0;
        blink.intensity = on ? 2.6 : 0;
        winMat.color.setHex(on ? 0xffcf88 : 0x000000);
        if (blinkPhase > 3.2) { blinkPhase = -1; blinkTimer = 18 + Math.random() * 8; }
      }
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
    },
  };
}
