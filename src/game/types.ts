// Contratos compartilhados entre Game (motor), Level (mundo), Creature (IA) e Story (roteiro).
import type * as THREE from 'three/webgpu';
import type { World } from '../world/buildings';
import type { Physics } from './physics';
import type { MatSet } from '../world/materials';
import type { Quality } from '../core/settings';

/** Lugar onde a jogadora pode se esconder (armário, debaixo da cama, catre). */
export interface HideSpot {
  id: string;
  /** posição dos pés da jogadora escondida */
  pos: THREE.Vector3;
  /** para onde ela olha escondida (yaw, radianos) */
  yaw: number;
  /** de onde se sai (pés) */
  exit: THREE.Vector3;
  label: string;
  /** altura dos olhos escondida (m acima de pos) */
  eye: number;
}

/** Oratório: vela que, acesa, protege (a criatura para diante de santo aceso). */
export interface Oratorio {
  id: string;
  candle: THREE.Vector3;
  lit: boolean;
  /** raio de proteção (m) */
  radius: number;
}

export interface LevelData {
  root: THREE.Group;
  world: World;
  /** pontos nomeados usados pelo roteiro (ver docs/STORY.md) */
  points: Record<string, THREE.Vector3>;
  oratorios: Oratorio[];
  hides: HideSpot[];
  /** objetos dinâmicos que o roteiro mostra/esconde/move (ex.: 'crib', 'recorder', 'lucia_bag') */
  props: Record<string, THREE.Object3D>;
  spawn: { x: number; z: number; yaw: number };
  update(dt: number, t: number, player: THREE.Vector3): void;
  setCandle(id: string, lit: boolean): void;
  /** liga/desliga luzes pontuais nomeadas (ex.: 'tower_window') */
  setLight(id: string, on: boolean, intensity?: number): void;
}

export interface LevelCtx {
  scene: THREE.Scene;
  ph: Physics;
  mats: MatSet;
  quality: Quality;
  base: string;
  onProgress?: (k: number) => void;
}

/** Erro lançado nas esperas do roteiro quando o checkpoint é reiniciado. */
export class Cancelled extends Error {
  constructor() { super('cancelled'); }
}
