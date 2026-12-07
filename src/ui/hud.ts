// HUD mínimo e diegético: legendas, aviso de interação, objetivo (caderno), leitor, bateria, fades.
import { settings, onSettings } from '../core/settings';
import { el } from './menus';

export interface NotebookEntry { id: string; time: string; text: string; struck?: boolean; late?: boolean }

export class Hud {
  root: HTMLDivElement;
  private subs: HTMLDivElement;
  private prompt: HTMLDivElement;
  private dot: HTMLDivElement;
  private objective: HTMLDivElement;
  private battery: HTMLDivElement;
  private fadeEl: HTMLDivElement;
  private letterbox: HTMLDivElement;
  private card: HTMLDivElement;
  breathFx: HTMLDivElement;
  private holdbar: HTMLDivElement;
  private toastEl: HTMLDivElement;
  private subTimer = 0;
  private objTimer = 0;
  private batTimer = 0;
  private toastTimer = 0;
  notebook: NotebookEntry[] = [];
  goal = '';
  goalTitle = '';
  overlayOpen = false;
  touch = false;

  constructor(ui: HTMLElement) {
    const r = el('div', { id: 'hud' });
    r.innerHTML = `<div id="breathfx"></div><div id="letterbox"></div><div id="dot"></div><div id="prompt"></div>
      <div id="subs" aria-live="polite"></div><div id="objective"></div><div id="battery"></div>
      <div id="holdbar"><i></i></div><div id="toast"></div><div id="card"></div><div id="fade"></div>`;
    ui.appendChild(r);
    this.root = r;
    const q = (id: string) => r.querySelector('#' + id) as HTMLDivElement;
    this.subs = q('subs'); this.prompt = q('prompt'); this.dot = q('dot'); this.objective = q('objective');
    this.battery = q('battery'); this.fadeEl = q('fade'); this.letterbox = q('letterbox'); this.card = q('card');
    this.breathFx = q('breathfx'); this.holdbar = q('holdbar'); this.toastEl = q('toast');
    const apply = () => {
      const s = settings();
      document.documentElement.style.setProperty('--sub-scale', String(s.subScale));
      document.documentElement.style.setProperty('--sub-bg', String(s.subBg));
    };
    apply();
    onSettings(apply);
  }

  update(dt: number): void {
    if (this.subTimer > 0) { this.subTimer -= dt; if (this.subTimer <= 0) this.subs.innerHTML = ''; }
    if (this.objTimer > 0) { this.objTimer -= dt; if (this.objTimer <= 0) this.objective.classList.remove('show'); }
    if (this.batTimer > 0) { this.batTimer -= dt; if (this.batTimer <= 0) this.battery.classList.remove('show'); }
    if (this.toastTimer > 0) { this.toastTimer -= dt; if (this.toastTimer <= 0) this.toastEl.classList.remove('show'); }
  }

  /** Mostra uma legenda por `dur` segundos. speaker vazio = sem rótulo. */
  sub(text: string, speaker: string, dur: number, thought = false): void {
    if (!settings().subtitles) return;
    const who = speaker ? `<span class="who">${speaker}</span>` : '';
    this.subs.innerHTML = `<span class="line${thought ? ' thought' : ''}">${who}${escapeHtml(text)}</span>`;
    this.subTimer = dur;
  }
  clearSub(): void { this.subs.innerHTML = ''; this.subTimer = 0; }

  private promptKey: string | null = null;
  /** Chamado a cada quadro pelo Game: só reescreve o DOM quando o texto muda (innerHTML por quadro custa caro no celular). */
  setPrompt(text: string | null, key?: string): void {
    const k = key ?? (this.touch ? '' : 'E');
    const id = text ? k + '\u0000' + text : null;
    if (id === this.promptKey) return;
    this.promptKey = id;
    if (!text) { this.prompt.classList.remove('show'); this.dot.classList.remove('show'); return; }
    this.prompt.innerHTML = `${k ? `<kbd>${k}</kbd>` : ''}${escapeHtml(text)}`;
    this.prompt.classList.add('show');
    this.dot.classList.add('show');
  }

  showObjective(title: string, goal: string, secs = 6): void {
    this.goalTitle = title; this.goal = goal;
    this.objective.innerHTML = `<small>${escapeHtml(title)}</small>${escapeHtml(goal)}`;
    this.objective.classList.add('show');
    this.objTimer = secs;
  }

  write(entry: NotebookEntry, show = true): void {
    const i = this.notebook.findIndex((e) => e.id === entry.id);
    if (i >= 0) this.notebook[i] = entry; else this.notebook.push(entry);
    if (show) {
      this.objective.innerHTML = `<small>${escapeHtml(entry.time)}</small>${entry.struck ? `<s>${escapeHtml(entry.text)}</s>` : escapeHtml(entry.text)}`;
      this.objective.classList.add('show');
      this.objTimer = 5;
    }
  }

  showBattery(charge: number, spare: number): void {
    const bars = Math.max(0, Math.ceil(charge * 4));
    this.battery.innerHTML = [0, 1, 2, 3].map((i) => `<i class="${i < bars ? 'on' : ''}"></i>`).join('') + `<span>+${spare}</span>`;
    this.battery.classList.add('show');
    this.batTimer = 3;
  }

  toast(text: string, secs = 3): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    this.toastTimer = secs;
  }

  fade(to: number, secs: number): Promise<void> {
    this.fadeEl.style.transition = `opacity ${secs}s ease`;
    this.fadeEl.style.opacity = String(to);
    return new Promise((r) => setTimeout(r, secs * 1000));
  }

  bars(on: boolean): void { this.letterbox.classList.toggle('on', on); }

  showCard(html: string, secs: number): Promise<void> {
    this.card.innerHTML = html;
    this.card.classList.add('show');
    return new Promise((r) => setTimeout(() => { this.card.classList.remove('show'); setTimeout(r, 1800); }, secs * 1000));
  }

  private brHold = false;
  private brBar = -1;
  private brFx = -1;
  /** Chamado a cada quadro: escreve estilos só quando mudam de forma perceptível. */
  setBreath(holding: boolean, frac: number, fear: number): void {
    if (holding !== this.brHold) { this.brHold = holding; this.holdbar.classList.toggle('show', holding); }
    const bar = Math.round(Math.max(0, 1 - frac) * 200) / 200;
    if (holding && bar !== this.brBar) { this.brBar = bar; (this.holdbar.firstElementChild as HTMLElement).style.transform = `scaleX(${bar})`; }
    const k = holding ? Math.max(0, (frac - 0.55) / 0.45) : 0;
    const fx = Math.round(Math.min(1, k * 0.9 + fear * 0.35) * 100) / 100;
    if (fx !== this.brFx) { this.brFx = fx; this.breathFx.style.opacity = String(fx); }
  }

  openNotebook(onClose: () => void): void {
    this.overlayOpen = true;
    const p = el('div', { id: 'notebook', role: 'dialog', 'aria-label': 'Caderno de Marta' });
    const lines = this.notebook.map((e) => `<p><span class="t">${escapeHtml(e.time)}</span>${e.struck ? `<s>${escapeHtml(e.text)}</s>` : escapeHtml(e.text)}</p>`).join('');
    p.innerHTML = `<button class="close">FECHAR</button><div class="page">${lines || '<p>…</p>'}${this.goal ? `<p class="goal"><b>${escapeHtml(this.goalTitle)}</b> — ${escapeHtml(this.goal)}</p>` : ''}</div>`;
    this.root.parentElement!.appendChild(p);
    const close = () => { p.remove(); this.overlayOpen = false; window.removeEventListener('keydown', key); onClose(); };
    const key = (e: KeyboardEvent) => { if (['Escape', 'KeyJ', 'Tab', 'KeyE', 'Enter'].includes(e.code)) { e.preventDefault(); close(); } };
    setTimeout(() => window.addEventListener('keydown', key), 50);
    p.querySelector('.close')!.addEventListener('click', close);
    p.addEventListener('click', (e) => { if (e.target === p) close(); });
  }

  /** Lê um documento (bilhete, carta, tela do celular). */
  read(html: string, style: 'paper' | 'hand' | 'screen', onClose: () => void): void {
    this.overlayOpen = true;
    const p = el('div', { id: 'reader', role: 'dialog' });
    p.innerHTML = `<div class="doc ${style === 'hand' ? 'hand' : style === 'screen' ? 'screen' : ''}">${html}</div><div class="hint">${this.touch ? 'toque para fechar' : 'clique ou E para fechar'}</div>`;
    this.root.parentElement!.appendChild(p);
    const close = () => { p.remove(); this.overlayOpen = false; window.removeEventListener('keydown', key); onClose(); };
    const key = (e: KeyboardEvent) => { if (['Escape', 'KeyE', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); close(); } };
    setTimeout(() => { window.addEventListener('keydown', key); p.addEventListener('click', close); }, 250);
  }
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
}
