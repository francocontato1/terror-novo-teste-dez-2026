// @ts-nocheck — as tipagens TSL de @types/three ainda rejeitam UniformNode em operações aritméticas válidas; o grafo é verificado em tempo de execução.
// Renderizador: WebGPURenderer (WebGPU com fallback automático para WebGL2) + pós-processamento em TSL.
import * as THREE from 'three/webgpu';
import {
  pass, renderOutput, uniform, vec2, vec3, vec4, float, screenUV, mix, smoothstep, length,
  time, rand, clamp, luminance, Fn, max,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { settings, updateSettings, isIOS, type Quality } from './settings';

export interface PostParams {
  vignette: { value: number };
  grain: { value: number };
  aberration: { value: number };
  exposure: { value: number };
  fear: { value: number }; // 0..1: dessatura e estreita
  flash: { value: number }; // 0..1: clarão (relâmpago)
  black: { value: number }; // 0..1: fade para preto
  tint: { value: THREE.Color };
  blur: { value: number }; // 0..1: borrão periférico (paralisia)
}

export interface RenderContext {
  renderer: THREE.WebGPURenderer;
  backend: 'webgpu' | 'webgl';
  quality: Quality;
  post: PostParams;
  setScene(scene: THREE.Scene, camera: THREE.Camera): void;
  render(): void;
  resize(): void;
}

function pixelRatioFor(q: Quality): number {
  const dpr = window.devicePixelRatio || 1;
  if (q === 'low') return Math.min(dpr, 1.0);
  if (q === 'medium') return Math.min(dpr, 1.25);
  return Math.min(dpr, 1.75);
}

export async function createRenderer(canvas: HTMLCanvasElement): Promise<RenderContext> {
  const s = settings();
  const forceWebGL = s.backend === 'webgl' || (s.backend === 'auto' && isIOS()) || !('gpu' in navigator);
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL, powerPreference: 'high-performance' });
  await renderer.init();
  const backend: 'webgpu' | 'webgl' = (renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl';
  // rede de segurança: se o dispositivo WebGPU se perder (driver, falta de memória, adaptador por software), a tela
  // ficaria preta para sempre — o WebGPURenderer só cai para WebGL2 quando a inicialização falha. Grava WebGL2 nas
  // configurações e recarrega (o progresso está no último checkpoint salvo). Na QA, o adaptador SwiftShader perde o
  // dispositivo logo no título; um aparelho com GPU de verdade deve seguir em WebGPU.
  const dev = (renderer.backend as unknown as { device?: GPUDevice }).device;
  if (backend === 'webgpu' && dev?.lost) {
    // ao sair/recarregar a página o navegador também destrói o dispositivo: isso não pode gravar WebGL2
    let leaving = false;
    addEventListener('pagehide', () => { leaving = true; });
    addEventListener('beforeunload', () => { leaving = true; });
    void dev.lost.then((info) => {
      if (leaving) return;
      console.warn(`[renderer] dispositivo WebGPU perdido (${info.reason}: ${info.message}); trocando para WebGL2`);
      updateSettings({ backend: 'webgl' });
      setTimeout(() => location.reload(), 300);
    });
  }
  renderer.setPixelRatio(pixelRatioFor(s.quality));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const post: PostParams = {
    vignette: uniform(0.55),
    grain: uniform(0.055),
    aberration: uniform(0.0012), // baixa: na lua do título, mais que isso vira uma franja vermelha
    exposure: uniform(1.0),
    fear: uniform(0),
    flash: uniform(0),
    black: uniform(0),
    tint: uniform(new THREE.Color(1, 1, 1)),
    blur: uniform(0),
  } as unknown as PostParams;

  let pipeline: THREE.RenderPipeline | null = null;
  let current: { scene: THREE.Scene; camera: THREE.Camera } | null = null;
  const quality = s.quality;

  const build = (scene: THREE.Scene, camera: THREE.Camera) => {
    const p = new THREE.RenderPipeline(renderer);
    p.outputColorTransform = false;
    const scenePass = pass(scene, camera);
    const color = scenePass.getTextureNode('output');
    const u = post as unknown as Record<string, ReturnType<typeof uniform>>;

    const outNode = Fn(() => {
      const uvC = screenUV.sub(0.5);
      const r = length(uvC);
      // aberração cromática radial (barata: 3 amostras)
      const ca = u.aberration.mul(r).mul(r).mul(4.0);
      const dir = uvC.normalize();
      const cR = color.sample(screenUV.add(dir.mul(ca))).r;
      const cG = color.sample(screenUV).g;
      const cB = color.sample(screenUV.sub(dir.mul(ca))).b;
      let hdr = vec3(cR, cG, cB).toVar();
      // borrão periférico (paralisia) — 4 amostras deslocadas
      const bl = u.blur.mul(smoothstep(0.15, 0.7, r)).mul(0.012);
      const blurred = color.sample(screenUV.add(vec2(bl, 0))).rgb
        .add(color.sample(screenUV.sub(vec2(bl, 0))).rgb)
        .add(color.sample(screenUV.add(vec2(0, bl))).rgb)
        .add(color.sample(screenUV.sub(vec2(0, bl))).rgb).mul(0.25);
      hdr.assign(mix(hdr, blurred, clamp(u.blur.mul(2.0), 0, 1).mul(smoothstep(0.1, 0.6, r))));
      if (quality !== 'low') {
        const bl2 = bloom(color, 0.32, 0.55, 0.82);
        hdr.addAssign(bl2.rgb);
      }
      hdr.mulAssign(u.exposure);
      hdr.mulAssign(u.tint);
      // relâmpago: soma de luz fria
      hdr.addAssign(vec3(0.55, 0.62, 0.8).mul(u.flash).mul(1.6));
      const toned = renderOutput(vec4(hdr, 1.0), THREE.AgXToneMapping, THREE.SRGBColorSpace).rgb.toVar();
      // medo: dessaturação e contraste
      const l = luminance(toned);
      toned.assign(mix(toned, vec3(l, l, l), u.fear.mul(0.45)));
      // vinheta (cresce com o medo)
      const vig = smoothstep(float(0.85), float(0.2), r.mul(float(1.0).add(u.fear.mul(0.35)))).mul(u.vignette).add(float(1).sub(u.vignette));
      toned.mulAssign(vig);
      // grão de filme + dither (evita banding no escuro)
      const g = rand(screenUV.mul(vec2(1.7, 1.3)).add(time.mul(0.371).fract())).sub(0.5);
      const shadowBoost = float(1.6).sub(luminance(toned));
      toned.addAssign(vec3(g).mul(u.grain).mul(shadowBoost));
      toned.addAssign(vec3(rand(screenUV.add(0.17)).sub(0.5).mul(1.0 / 255.0)));
      toned.mulAssign(float(1).sub(u.black));
      return vec4(max(toned, vec3(0)), 1.0);
    })();
    p.outputNode = outNode;
    return p;
  };

  const ctx: RenderContext = {
    renderer,
    backend,
    quality,
    post,
    setScene(scene, camera) {
      current = { scene, camera };
      pipeline?.dispose();
      pipeline = build(scene, camera);
    },
    render() {
      if (!current || !pipeline) return;
      pipeline.render();
    },
    resize() {
      renderer.setPixelRatio(pixelRatioFor(quality));
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      if (current && (current.camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
        const cam = current.camera as THREE.PerspectiveCamera;
        cam.aspect = window.innerWidth / window.innerHeight;
        cam.updateProjectionMatrix();
      }
    },
  };
  window.addEventListener('resize', () => ctx.resize());
  return ctx;
}
