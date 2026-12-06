// Física: Rapier (WASM). Colisores estáticos de caixa/heightfield e controlador cinemático do jogador.
import RAPIER from '@dimforge/rapier3d-compat';

export type R = typeof RAPIER;
export type Surface = 'mud' | 'wood' | 'tile' | 'gravel' | 'water' | 'stone' | 'earth' | 'metal';

export interface ColliderTag { surface: Surface; group?: string; door?: string }

export class Physics {
  R: R;
  world: RAPIER.World;
  tags = new Map<number, ColliderTag>();
  private groups = new Map<string, RAPIER.Collider[]>();

  private constructor(r: R) {
    this.R = r;
    this.world = new r.World({ x: 0, y: -9.81, z: 0 });
  }

  static async create(): Promise<Physics> {
    await RAPIER.init();
    return new Physics(RAPIER);
  }

  addBox(cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, rotY = 0, tag: ColliderTag = { surface: 'stone' }): RAPIER.Collider {
    const d = this.R.ColliderDesc.cuboid(Math.max(0.01, hx), Math.max(0.01, hy), Math.max(0.01, hz)).setTranslation(cx, cy, cz);
    if (rotY) d.setRotation({ x: 0, y: Math.sin(rotY / 2), z: 0, w: Math.cos(rotY / 2) });
    const c = this.world.createCollider(d);
    this.tags.set(c.handle, tag);
    if (tag.group) {
      const g = this.groups.get(tag.group) ?? [];
      g.push(c);
      this.groups.set(tag.group, g);
    }
    return c;
  }

  addHeightfield(nrows: number, ncols: number, heights: Float32Array, scale: { x: number; y: number; z: number }, center: { x: number; y: number; z: number }, surface: Surface): RAPIER.Collider {
    const d = this.R.ColliderDesc.heightfield(nrows, ncols, heights, scale).setTranslation(center.x, center.y, center.z);
    const c = this.world.createCollider(d);
    this.tags.set(c.handle, { surface });
    return c;
  }

  setGroupEnabled(group: string, on: boolean): void {
    for (const c of this.groups.get(group) ?? []) c.setEnabled(on);
  }

  removeGroup(group: string): void {
    for (const c of this.groups.get(group) ?? []) { this.tags.delete(c.handle); this.world.removeCollider(c, false); }
    this.groups.delete(group);
  }

  setColliderPose(c: RAPIER.Collider, x: number, y: number, z: number, rotY: number): void {
    c.setTranslation({ x, y, z });
    c.setRotation({ x: 0, y: Math.sin(rotY / 2), z: 0, w: Math.cos(rotY / 2) });
  }

  /** Raio contra a cena estática. Retorna distância ou null. */
  ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, exclude?: RAPIER.Collider): { toi: number; tag: ColliderTag | undefined; collider: RAPIER.Collider } | null {
    const r = new this.R.Ray({ x: ox, y: oy, z: oz }, { x: dx, y: dy, z: dz });
    const hit = this.world.castRay(r, max, true, undefined, undefined, exclude);
    if (!hit) return null;
    return { toi: hit.timeOfImpact, tag: this.tags.get(hit.collider.handle), collider: hit.collider };
  }

  surfaceBelow(x: number, y: number, z: number, exclude?: RAPIER.Collider): Surface {
    const h = this.ray(x, y, z, 0, -1, 0, 1.2, exclude);
    return h?.tag?.surface ?? 'mud';
  }

  step(dt: number): void {
    this.world.timestep = dt;
    this.world.step();
  }
}

/** Corpo do jogador: cápsula cinemática com KCC (degraus, rampas, snap ao chão). */
export class PlayerBody {
  ph: Physics;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  kcc: RAPIER.KinematicCharacterController;
  radius = 0.3;
  standHalf = 0.6; // meia altura do segmento (altura total = 2*(half+radius) = 1.8)
  crouchHalf = 0.25;
  half = 0.6;
  grounded = false;
  vy = 0;

  constructor(ph: Physics, x: number, y: number, z: number) {
    this.ph = ph;
    const R = ph.R;
    this.body = ph.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z));
    this.collider = ph.world.createCollider(R.ColliderDesc.capsule(this.standHalf, this.radius), this.body);
    this.kcc = ph.world.createCharacterController(0.02);
    this.kcc.setUp({ x: 0, y: 1, z: 0 });
    this.kcc.setMaxSlopeClimbAngle((48 * Math.PI) / 180);
    this.kcc.setMinSlopeSlideAngle((55 * Math.PI) / 180);
    this.kcc.enableAutostep(0.36, 0.18, false);
    this.kcc.enableSnapToGround(0.4);
    this.kcc.setApplyImpulsesToDynamicBodies(false);
  }

  get pos(): { x: number; y: number; z: number } { return this.body.translation(); }

  /** Pés (base da cápsula). */
  get feetY(): number { return this.body.translation().y - this.half - this.radius; }

  teleport(x: number, feetY: number, z: number): void {
    this.body.setTranslation({ x, y: feetY + this.half + this.radius + 0.02, z }, true);
    this.body.setNextKinematicTranslation({ x, y: feetY + this.half + this.radius + 0.02, z });
    this.vy = 0;
  }

  /** Tenta mudar a altura (agachar). Retorna se conseguiu (não levanta sob teto baixo). */
  setCrouch(crouch: boolean): boolean {
    const target = crouch ? this.crouchHalf : this.standHalf;
    if (Math.abs(target - this.half) < 1e-3) return true;
    const p = this.body.translation();
    if (!crouch) {
      // há espaço para levantar?
      const up = this.ph.ray(p.x, p.y + this.half + this.radius + 0.01, p.z, 0, 1, 0, (this.standHalf - this.half) * 2 + 0.05, this.collider);
      if (up) return false;
    }
    const feet = p.y - this.half - this.radius;
    this.half = target;
    this.collider.setHalfHeight(target);
    this.body.setTranslation({ x: p.x, y: feet + target + this.radius + 0.01, z: p.z }, true);
    return true;
  }

  move(dx: number, dz: number, dt: number): { x: number; y: number; z: number } {
    // no chão: empurrão vertical mínimo (o snap cuida das descidas). Com -1 m/s o autostep do Rapier
    // falhava em degraus > ~0.15 m a velocidade de caminhada; com -0.1 sobe até ~0.3 m.
    this.vy = this.grounded ? -0.1 : Math.max(this.vy - 9.81 * dt, -20);
    const desired = { x: dx, y: this.vy * dt, z: dz };
    this.kcc.computeColliderMovement(this.collider, desired);
    const m = this.kcc.computedMovement();
    this.grounded = this.kcc.computedGrounded();
    const p = this.body.translation();
    const n = { x: p.x + m.x, y: p.y + m.y, z: p.z + m.z };
    this.body.setNextKinematicTranslation(n);
    this.body.setTranslation(n, true);
    return n;
  }
}
