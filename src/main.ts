// Entrada: primeira pintura instantânea (HTML inline) → renderizador → cena de título ao vivo → jogo.
import './style.css';
import { createRenderer, type RenderContext } from './core/renderer';
import { AudioEngine } from './core/audio';
import { settings, onSettings, isTouch, isIOS } from './core/settings';
import { loadSave, clearSave } from './core/save';
import { buildTitle, maybeInstallHint } from './ui/menus';
import { createTitleScene, type TitleScene } from './title/titleScene';

const BASE = import.meta.env.BASE_URL;
const bootBar = document.getElementById('boot-bar') as HTMLElement;
const bootMsg = document.getElementById('boot-msg') as HTMLElement;
const boot = document.getElementById('boot') as HTMLElement;
const canvas = document.getElementById('view') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
const progress = (k: number) => { bootBar.style.width = `${Math.round(k * 100)}%`; };

type GameModule = typeof import('./game/Game');
let gameMod: Promise<GameModule> | null = null;
const loadGame = () => (gameMod ??= import('./game/Game'));

function showError(msg: string): void {
  bootMsg.textContent = msg;
  bootMsg.style.color = '#c98';
  boot.classList.remove('gone');
}

async function enterFullscreen(): Promise<void> {
  const d = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  try {
    if (!document.fullscreenElement && d.requestFullscreen) await d.requestFullscreen({ navigationUI: 'hide' });
    else if (d.webkitRequestFullscreen) d.webkitRequestFullscreen();
  } catch { /* iPhone: sem Fullscreen API; usamos PWA */ }
  try {
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    if (isTouch() && o?.lock) await o.lock('landscape');
  } catch { /* não suportado */ }
}

async function main(): Promise<void> {
  progress(0.15);
  let rc: RenderContext;
  try {
    rc = await createRenderer(canvas);
  } catch (e) {
    console.error(e);
    showError('Seu navegador não conseguiu abrir o 3D (WebGL2/WebGPU). Tente atualizar o navegador ou outro aparelho.');
    return;
  }
  progress(0.45);
  const audio = new AudioEngine(BASE);
  const audioReady = audio.init();
  const title: TitleScene = createTitleScene(window.innerWidth / window.innerHeight);
  rc.setScene(title.scene, title.camera);
  const applyLook = () => {
    const s = settings();
    rc.post.exposure.value = 1.0 + s.brightness * 0.6;
  };
  applyLook();
  onSettings(applyLook);
  // compila os shaders da cena de título antes de mostrar
  try { await rc.renderer.compileAsync(title.scene, title.camera); } catch { /* segue */ }
  progress(0.8);

  let running: 'title' | 'game' = 'title';
  let last = performance.now();
  let t0 = last;
  const perf = document.createElement('div');
  perf.id = 'perf';
  perf.className = settings().showFps ? '' : 'hidden';
  onSettings((s) => perf.classList.toggle('hidden', !s.showFps));
  ui.appendChild(perf);
  let frames = 0, acc = 0;
  const loop = () => {
    if (running !== 'title') return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    title.update(dt, (now - t0) / 1000);
    rc.render();
    frames++; acc += dt;
    if (acc > 0.5) { perf.textContent = `${Math.round(frames / acc)} fps · ${rc.backend}`; frames = 0; acc = 0; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  progress(1);
  boot.classList.add('gone');
  setTimeout(() => boot.classList.add('hidden'), 1400);

  // áudio do título só começa depois de um gesto (política dos navegadores)
  let titleSounds: { stop(f?: number): void }[] = [];
  let audioStarted = false;
  const startTitleAudio = async () => {
    if (audioStarted) return;
    audioStarted = true;
    await audio.unlock();
    await audioReady;
    if (running !== 'title') return;
    titleSounds = [
      audio.play('mus_title', { bus: 'music', loop: true, fadeIn: 4, gain: 0.8 }),
      audio.play('amb_water_lap', { bus: 'amb', loop: true, fadeIn: 3, gain: 0.5 }),
      audio.play('amb_insects', { bus: 'amb', loop: true, fadeIn: 5, gain: 0.25 }),
    ];
  };
  window.addEventListener('pointerdown', startTitleAudio, { once: true });
  window.addEventListener('keydown', startTitleAudio, { once: true });

  // pré-carrega o jogo em segundo plano
  setTimeout(() => { loadGame().catch(() => { /* tenta de novo ao clicar */ }); }, 1500);

  const start = async (cont: boolean) => {
    if (running !== 'title') return;
    await startTitleAudio();
    enterFullscreen();
    menu.hide();
    const fade = document.createElement('div');
    fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;transition:opacity 1.6s;z-index:40;pointer-events:none';
    document.body.appendChild(fade);
    requestAnimationFrame(() => { fade.style.opacity = '1'; });
    for (const s of titleSounds) s.stop(1.6);
    let mod: GameModule;
    try {
      [mod] = await Promise.all([loadGame(), new Promise((r) => setTimeout(r, 1700))]);
    } catch (e) {
      console.error(e);
      fade.remove();
      menu.show();
      showError('Falha ao baixar o jogo. Verifique a conexão e tente de novo.');
      setTimeout(() => boot.classList.add('gone'), 3000);
      return;
    }
    running = 'game';
    title.dispose();
    document.body.classList.add('playing');
    // aviso de girar o celular (só aparece em pé, via CSS em body.playing #rotate)
    const rot = document.createElement('div');
    rot.id = 'rotate';
    rot.setAttribute('role', 'alert');
    rot.textContent = 'Vire o celular de lado para jogar.';
    ui.appendChild(rot);
    if (!cont) clearSave();
    await mod.startGame({
      rc, audio, ui, canvas, base: BASE,
      save: cont ? loadSave() : null,
      onLoaded: () => { fade.style.opacity = '0'; setTimeout(() => fade.remove(), 1800); },
      onQuitToTitle: () => { location.reload(); },
    });
  };

  const menu = buildTitle(ui, {
    onNew: () => { void start(false); },
    onContinue: () => { void start(true); },
    hasSave: () => !!loadSave(),
  });
  menu.show();
  maybeInstallHint(ui);
  if (isIOS()) document.body.classList.add('ios');
}

main().catch((e) => {
  console.error(e);
  showError('Algo deu errado ao iniciar. Recarregue a página.');
});
