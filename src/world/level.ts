// STUB — substituído pela implementação completa.
import * as THREE from 'three/webgpu';
import { World } from './buildings';
import { buildTerrain } from './terrain';
import type { LevelCtx, LevelData } from '../game/types';
export async function buildLevel(ctx: LevelCtx): Promise<LevelData> {
  const root = new THREE.Group();
  ctx.scene.add(root);
  root.add(buildTerrain(ctx.ph, ctx.mats.terrain, 2));
  return { root, world: new World(), points: {}, oratorios: [], hides: [], props: {}, spawn: { x: 0, z: 0, yaw: 0 },
    update() {}, setCandle() {}, setLight() {} };
}
