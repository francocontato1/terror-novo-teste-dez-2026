// STUB — substituído pela implementação completa.
import type { Game } from './Game';
export class Creature {
  g: Game;
  constructor(g: Game) { this.g = g; }
  async load(): Promise<void> {}
  update(_dt: number): void {}
  reset(): void {}
}
