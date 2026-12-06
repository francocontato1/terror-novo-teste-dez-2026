// Salvamento por checkpoint (oratórios e pontos fixos da história).

export interface SaveData {
  version: 1;
  checkpoint: string; // id do checkpoint em story/checkpoints
  flags: Record<string, boolean | number | string>;
  inventory: string[];
  battery: { charge: number; spare: number; has: boolean }; // pilha atual
  notebook: { id: string; time: string; text: string; struck?: boolean; late?: boolean }[];
  playTime: number; // segundos
  savedAt: number;
}

const KEY = 'vazante.save.v1';

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as SaveData;
    if (d.version !== 1 || typeof d.checkpoint !== 'string') return null;
    return d;
  } catch {
    return null;
  }
}

export function writeSave(d: Omit<SaveData, 'version' | 'savedAt'>): void {
  const data: SaveData = { ...d, version: 1, savedAt: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* sem espaço: segue sem salvar */ }
}

export function clearSave(): void {
  try { localStorage.removeItem(KEY); } catch { /* ignora */ }
}
