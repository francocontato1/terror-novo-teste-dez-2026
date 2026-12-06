// STUB — substituído pela implementação completa.
import type { Game } from './Game';
export class Story {
  g: Game;
  constructor(g: Game) { this.g = g; }
  async run(_checkpoint: string, _resumed = false): Promise<void> { this.g.markCheckpointState(); }
}
