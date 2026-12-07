// Menus: título, configurações, créditos, como jogar, aviso de instalação (iPhone).
import { settings, updateSettings, resetSettings, isTouch, isIOS, isStandalone, type Settings } from '../core/settings';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (html) e.innerHTML = html;
  return e;
}

export interface TitleCallbacks {
  onNew(): void;
  onContinue(): void;
  hasSave(): boolean;
}

export function buildTitle(ui: HTMLElement, cb: TitleCallbacks): { root: HTMLElement; show(): void; hide(): void; refresh(): void } {
  const root = el('div', { id: 'title', class: 'layer interactive' });
  root.innerHTML = `
    <h1>VAZANTE</h1>
    <p class="tag">A seca devolveu ao sol a cidade que a represa engoliu em 1994.<br>Sua irmã desceu até lá e não voltou.</p>
    <nav aria-label="Menu principal">
      <button data-a="continue">Continuar</button>
      <button data-a="new">Novo jogo</button>
      <button data-a="settings">Configurações</button>
      <button data-a="help">Como jogar</button>
      <button data-a="credits">Créditos</button>
    </nav>
    <p class="warn">Melhor com fones de ouvido, no escuro. Contém tensão constante, sustos, morte (sem violência explícita) e o tema da morte de um bebê.</p>
    <div class="foot">versão 1.0 · 2026<br>software livre · recursos CC0 / OFL</div>`;
  ui.appendChild(root);
  const btnC = root.querySelector('[data-a=continue]') as HTMLButtonElement;
  const refresh = () => { btnC.disabled = !cb.hasSave(); btnC.classList.toggle('hidden', !cb.hasSave()); };
  refresh();
  root.querySelector('nav')!.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('button')?.dataset.a;
    if (a === 'new') {
      if (cb.hasSave()) {
        confirmBox(ui, 'Começar de novo apaga o progresso salvo. Continuar?', () => cb.onNew());
      } else cb.onNew();
    }
    if (a === 'continue') cb.onContinue();
    if (a === 'settings') openSettings(ui);
    if (a === 'help') openHelp(ui);
    if (a === 'credits') openCredits(ui);
  });
  return {
    root,
    show() { root.classList.remove('hidden'); requestAnimationFrame(() => root.classList.add('show')); refresh(); },
    hide() { root.classList.remove('show'); root.classList.add('hidden'); },
    refresh,
  };
}

export function confirmBox(ui: HTMLElement, text: string, yes: () => void): void {
  const p = el('div', { class: 'panel', role: 'dialog', 'aria-modal': 'true' });
  p.innerHTML = `<div class="box"><p>${text}</p><div class="actions"><button data-a="y">Sim</button><button data-a="n">Não</button></div></div>`;
  ui.appendChild(p);
  (p.querySelector('[data-a=n]') as HTMLButtonElement).focus();
  p.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('button')?.dataset.a;
    if (a === 'y') { p.remove(); yes(); }
    if (a === 'n') p.remove();
  });
}

type Row =
  | { k: keyof Settings; label: string; hint?: string; type: 'range'; min: number; max: number; step: number }
  | { k: keyof Settings; label: string; hint?: string; type: 'toggle' }
  | { k: keyof Settings; label: string; hint?: string; type: 'select'; options: [string, string][] };

export function openSettings(ui: HTMLElement, onClose?: () => void, inGame = false): void {
  const p = el('div', { class: 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Configurações' });
  const rows: Row[] = [
    { k: 'quality', label: 'Qualidade gráfica', hint: inGame ? 'Vale ao reiniciar o jogo' : 'Baixa é recomendada para celular', type: 'select', options: [['low', 'Baixa'], ['medium', 'Média'], ['high', 'Alta']] },
    { k: 'backend', label: 'Renderizador', hint: 'Automático usa WebGL2 no iPhone/iPad', type: 'select', options: [['auto', 'Automático'], ['webgl', 'WebGL2'], ['webgpu', 'WebGPU']] },
    { k: 'brightness', label: 'Brilho', hint: 'Ajuste até o símbolo do título mal aparecer no escuro', type: 'range', min: -1, max: 1, step: 0.05 },
    { k: 'fov', label: 'Campo de visão', type: 'range', min: 60, max: 90, step: 1 },
    { k: 'masterVol', label: 'Volume geral', type: 'range', min: 0, max: 1, step: 0.05 },
    { k: 'musicVol', label: 'Música', type: 'range', min: 0, max: 1, step: 0.05 },
    { k: 'sfxVol', label: 'Efeitos e ambiente', type: 'range', min: 0, max: 1, step: 0.05 },
    { k: 'voiceVol', label: 'Vozes', type: 'range', min: 0, max: 1, step: 0.05 },
    { k: 'subtitles', label: 'Legendas', type: 'toggle' },
    { k: 'subScale', label: 'Tamanho das legendas', type: 'range', min: 0.8, max: 1.8, step: 0.1 },
    { k: 'subBg', label: 'Fundo das legendas', type: 'range', min: 0, max: 1, step: 0.05 },
    { k: 'sensitivity', label: 'Sensibilidade da câmera', type: 'range', min: 0.3, max: 2.5, step: 0.05 },
    { k: 'invertY', label: 'Inverter eixo vertical', type: 'toggle' },
    { k: 'headBob', label: 'Balanço da cabeça', hint: 'Desligue se sentir enjoo', type: 'toggle' },
    { k: 'breathToggle', label: 'Fôlego no toque: alternar', hint: 'Desligado = segurar o botão', type: 'toggle' },
    { k: 'runToggle', label: 'Correr: alternar', type: 'toggle' },
    { k: 'crouchToggle', label: 'Agachar: alternar', type: 'toggle' },
    { k: 'vibration', label: 'Vibração', hint: 'Android e controle (o iPhone não permite)', type: 'toggle' },
    { k: 'reduceFlashes', label: 'Reduzir clarões', hint: 'Relâmpagos e piscadas suaves', type: 'toggle' },
    { k: 'reduceScares', label: 'Modo menos sustos', hint: 'Sem estouros de som; mesma história', type: 'toggle' },
    { k: 'showFps', label: 'Mostrar FPS', type: 'toggle' },
  ];
  const s = settings();
  const box = el('div', { class: 'box' });
  box.appendChild(el('h2', {}, 'Configurações'));
  for (const r of rows) {
    const row = el('div', { class: 'row' });
    const id = 'set-' + r.k;
    row.appendChild(el('label', { for: id }, `${r.label}${r.hint ? `<small>${r.hint}</small>` : ''}`));
    if (r.type === 'range') {
      const i = el('input', { type: 'range', id, min: String(r.min), max: String(r.max), step: String(r.step), value: String(s[r.k]) });
      i.addEventListener('input', () => updateSettings({ [r.k]: Number(i.value) } as Partial<Settings>));
      row.appendChild(i);
    } else if (r.type === 'toggle') {
      const b = el('button', { class: 'toggle', id, 'aria-pressed': String(!!s[r.k]) }, s[r.k] ? 'Ligado' : 'Desligado');
      b.addEventListener('click', () => {
        const v = !settings()[r.k];
        updateSettings({ [r.k]: v } as Partial<Settings>);
        b.setAttribute('aria-pressed', String(v)); b.textContent = v ? 'Ligado' : 'Desligado';
      });
      row.appendChild(b);
    } else {
      const sel = el('select', { id });
      for (const [v, t] of r.options) { const o = el('option', { value: v }, t); if (String(s[r.k]) === v) o.selected = true; sel.appendChild(o); }
      sel.addEventListener('change', () => updateSettings({ [r.k]: sel.value } as Partial<Settings>));
      row.appendChild(sel);
    }
    box.appendChild(row);
  }
  const act = el('div', { class: 'actions' });
  act.innerHTML = '<button data-a="reset">Restaurar padrão</button><button data-a="close">Voltar</button>';
  box.appendChild(act);
  p.appendChild(box);
  ui.appendChild(p);
  const close = () => { p.remove(); onClose?.(); };
  act.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('button')?.dataset.a;
    if (a === 'close') close();
    if (a === 'reset') { resetSettings(); p.remove(); openSettings(ui, onClose, inGame); }
  });
  p.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  (act.querySelector('[data-a=close]') as HTMLButtonElement).focus();
}

export function openHelp(ui: HTMLElement, onClose?: () => void): void {
  const p = el('div', { class: 'panel', role: 'dialog', 'aria-modal': 'true' });
  const touch = isTouch();
  p.innerHTML = `<div class="box"><h2>Como jogar</h2>
  ${touch ? `<p><b>Andar:</b> arraste o polegar esquerdo em qualquer ponto da metade esquerda da tela.<br>
  <b>Olhar:</b> arraste na metade direita.<br>
  <b>LUZ:</b> toque liga/desliga · segure para concentrar o facho.<br>
  <b>FÔLEGO:</b> prende a respiração (toque de novo para soltar devagar).<br>
  <b>USAR:</b> acende quando há algo para pegar, abrir ou ouvir.<br>
  <b>◀ ▶:</b> inclinar para espiar · <b>CAD:</b> caderno com o objetivo.</p>`
    : `<p><b>WASD</b> andar · <b>mouse</b> olhar · <b>Shift</b> correr · <b>C</b> agachar<br>
  <b>Clique esquerdo</b> ou <b>E</b> interagir · <b>F</b> lanterna · <b>clique direito</b> concentrar o facho<br>
  <b>Espaço</b> (segurar) prender a respiração · <b>Z / X</b> inclinar para espiar<br>
  <b>J</b> ou <b>Tab</b> caderno · <b>Esc</b> pausa · <b>Enter</b> pular cena<br>
  Controle (gamepad): analógicos, A interage, X lanterna, Y foco, LT fôlego, RT correr, LB/RB inclinar.</p>`}
  <p>Ela escuta. Ela vê a luz. Ela não pisa na terra. Ouça de onde vem o som — quase sempre de cima.</p>
  <p>O jogo salva quando você acende a vela de um oratório e em pontos fixos da história.</p>
  <div class="actions"><button data-a="close">Voltar</button></div></div>`;
  ui.appendChild(p);
  p.querySelector('[data-a=close]')!.addEventListener('click', () => { p.remove(); onClose?.(); });
  (p.querySelector('[data-a=close]') as HTMLButtonElement).focus();
}

export function openCredits(ui: HTMLElement, onClose?: () => void): void {
  const p = el('div', { class: 'panel', role: 'dialog', 'aria-modal': 'true' });
  p.innerHTML = `<div class="box credits"><h2>Créditos</h2>
  <p><i>Vazante</i> — um jogo original. Personagens, história e lugares são ficção. Desterro não existe; as cidades que a água engoliu, sim.</p>
  <p>Feito só com software livre e recursos gratuitos: nenhum serviço pago, nenhum teste grátis, nenhuma API paga.</p>
  <h3>Bibliotecas</h3>
  <p>three.js (MIT) · meshoptimizer (MIT, Arseny Kapoulkine) · Rapier (Apache-2.0, Dimforge) · Workbox (MIT) · Vite e vite-plugin-pwa (MIT)</p>
  <h3>Fontes tipográficas</h3>
  <p>Spectral (Production Type) · IBM Plex Mono (IBM, Mike Abbink e Bold Monday) · Caveat (Pablo Impallari) — SIL Open Font License 1.1.</p>
  <h3>Texturas</h3>
  <p>ambientCG (Lennart Demes) — CC0: Ground054, Ground109, Plaster007, RoofingTiles006, Planks037A, Planks040, Rust009, Metal064, Tiles139, Bricks113A, Concrete034, Fabric087.</p>
  <h3>Personagens</h3>
  <p>Modelados por script no Blender (GPL) com MPFB2 / MakeHuman. Ativos CC0 de MakeHuman team, Margaret Toigo, Namuhekam e Mindfront. Animações: Universal Animation Library, Quaternius (CC0). Nenhum rosto ou corpo de pessoa real.</p>
  <h3>Vozes</h3>
  <p>100% sintéticas, geradas offline com Chatterbox (Resemble AI, MIT) e Kokoro-82M (hexgrad, Apache-2.0); legendas conferidas com faster-whisper (MIT). Nenhuma voz de pessoa real foi gravada ou clonada.</p>
  <h3>Sons e música</h3>
  <p>Síntese procedural feita para este jogo (Python, NumPy, SciPy). Nenhuma gravação ou amostra de terceiros.</p>
  <h3>Ferramentas</h3>
  <p>Blender (GPL) · MPFB2 (GPL-3, ativos CC0) · glTF-Transform (MIT) · FFmpeg (LGPL) · Python — usadas só na produção, não fazem parte do jogo.</p>
  <h3>Licença</h3>
  <p>Código original: MIT. História, textos, arte, sons e vozes originais: CC BY 4.0. Os itens de terceiros mantêm as licenças acima.</p>
  <p>Lista completa de fontes, versões e licenças: <a href="https://github.com/francocontato1/terror-novo-teste-dez-2026/blob/HEAD/CREDITS.md" target="_blank" rel="noopener">CREDITS.md</a></p>
  <div class="actions"><button data-a="close">Voltar</button></div></div>`;
  ui.appendChild(p);
  p.querySelector('[data-a=close]')!.addEventListener('click', () => { p.remove(); onClose?.(); });
  // foco no Voltar sem rolar: o texto abre do começo
  (p.querySelector('[data-a=close]') as HTMLButtonElement).focus({ preventScroll: true });
}

export function maybeInstallHint(ui: HTMLElement): void {
  if (!isIOS() || isStandalone()) return;
  try { if (localStorage.getItem('vazante.installHint') === 'no') return; } catch { /* ok */ }
  const d = el('div', { id: 'install', role: 'note' });
  d.innerHTML = `<button aria-label="Fechar aviso">OK</button><b>Tela cheia no iPhone:</b> toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>. Abra o Vazante pelo ícone. Também desligue o modo silencioso para ouvir o som.`;
  ui.appendChild(d);
  d.querySelector('button')!.addEventListener('click', () => { d.remove(); try { localStorage.setItem('vazante.installHint', 'no'); } catch { /* ok */ } });
}
