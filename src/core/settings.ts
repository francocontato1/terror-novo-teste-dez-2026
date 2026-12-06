// Configurações persistentes do jogador (localStorage).

export type Quality = 'low' | 'medium' | 'high';
export type Backend = 'auto' | 'webgl' | 'webgpu';

export interface Settings {
  quality: Quality;
  backend: Backend;
  masterVol: number;
  musicVol: number;
  sfxVol: number;
  voiceVol: number;
  subtitles: boolean;
  subScale: number;
  subBg: number;
  sensitivity: number;
  invertY: boolean;
  headBob: boolean;
  breathToggle: boolean; // mobile: tocar = alternar (padrão) / segurar
  runToggle: boolean;
  crouchToggle: boolean;
  vibration: boolean;
  reduceFlashes: boolean;
  reduceScares: boolean; // "modo menos sustos": sem stingers altos, sem tremor
  brightness: number; // -1..1
  fov: number;
  showFps: boolean;
}

const KEY = 'vazante.settings.v1';

export const isTouch = (): boolean =>
  typeof window !== 'undefined' && (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && matchMedia('(pointer: coarse)').matches;

export const isIOS = (): boolean => {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
};

export const isStandalone = (): boolean =>
  matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

function defaults(): Settings {
  const touch = isTouch();
  return {
    quality: touch ? 'low' : 'high',
    backend: 'auto',
    masterVol: 0.9,
    musicVol: 0.7,
    sfxVol: 0.9,
    voiceVol: 1,
    subtitles: true,
    subScale: 1,
    subBg: 0.55,
    sensitivity: 1,
    invertY: false,
    headBob: true,
    breathToggle: true,
    runToggle: touch,
    crouchToggle: true,
    vibration: true,
    reduceFlashes: false,
    reduceScares: false,
    brightness: 0,
    fov: 72,
    showFps: false,
  };
}

let current: Settings = load();
const listeners = new Set<(s: Settings) => void>();

function load(): Settings {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...d, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch { /* armazenamento indisponível: usa padrão */ }
  return d;
}

export const settings = (): Settings => current;

export function updateSettings(patch: Partial<Settings>): void {
  current = { ...current, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* ignora */ }
  for (const l of listeners) l(current);
}

export function onSettings(fn: (s: Settings) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function resetSettings(): void {
  updateSettings(defaults());
}
