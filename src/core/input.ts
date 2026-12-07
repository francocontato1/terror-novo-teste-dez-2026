// Entrada unificada: teclado+mouse (Pointer Lock), gamepad e toque (joystick flutuante + arrasto + botões).
import { settings, isTouch } from './settings';

export type Action = 'interact' | 'flashlight' | 'notebook' | 'pause' | 'breath' | 'crouch' | 'run' | 'focus' | 'leanL' | 'leanR' | 'skip';

export class Input {
  move = { x: 0, y: 0 };
  look = { x: 0, y: 0 }; // acumulado desde o último consume (radianos)
  private held = new Set<Action>();
  private pressed = new Set<Action>();
  private released = new Set<Action>();
  private toggles = { breath: false, crouch: false, run: false };
  enabled = true;
  touch: TouchControls | null = null;
  private keys = new Set<string>();
  private canvas: HTMLElement;
  lastDevice: 'kbm' | 'pad' | 'touch' = 'kbm';
  private padPrev: boolean[] = [];

  constructor(canvas: HTMLElement, uiRoot: HTMLElement) {
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    // perder o foco (alt-tab) sem keyup: zera teclas E o vetor de movimento do teclado (senão ela segue andando sozinha)
    window.addEventListener('blur', () => { this.keys.clear(); this.held.clear(); this.updateKeyMove(); this.move.x = this.move.y = 0; });
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== this.canvas || !this.enabled) return;
      const s = settings().sensitivity * 0.0022;
      this.look.x += e.movementX * s;
      this.look.y += e.movementY * s * (settings().invertY ? -1 : 1);
      this.lastDevice = 'kbm';
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement !== canvas) return;
      // botão esquerdo segura de verdade: interações de "segurar" (vela, deitar, falar) também funcionam no mouse
      if (e.button === 0) this.down('interact');
      if (e.button === 2) this.down('focus');
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.up('interact'); if (e.button === 2) this.up('focus'); });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    if (isTouch()) this.touch = new TouchControls(this, uiRoot);
  }

  requestLock(): void {
    if (this.touch) return;
    const el = this.canvas as HTMLElement & { requestPointerLock(o?: unknown): Promise<void> | void };
    try {
      const r = el.requestPointerLock({ unadjustedMovement: true });
      // sem gesto do usuário o navegador rejeita: a trava é pedida de novo no próximo clique (Game.onCanvasClick)
      const retry = (): void => { try { const r2 = el.requestPointerLock(); if (r2 && typeof (r2 as Promise<void>).catch === 'function') (r2 as Promise<void>).catch(() => { /* ok */ }); } catch { /* ok */ } };
      if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(retry);
    } catch { try { const r3 = el.requestPointerLock(); if (r3 && typeof (r3 as Promise<void>).catch === 'function') (r3 as Promise<void>).catch(() => { /* ok */ }); } catch { /* ok */ } }
  }
  exitLock(): void { if (document.pointerLockElement) document.exitPointerLock(); }
  get locked(): boolean { return !!this.touch || document.pointerLockElement === this.canvas; }

  private onKey(e: KeyboardEvent, isDown: boolean): void {
    if (e.repeat) { if (isDown) e.preventDefault(); return; }
    const k = e.code;
    if (isDown) this.keys.add(k); else this.keys.delete(k);
    this.lastDevice = 'kbm';
    const map: Record<string, Action> = {
      KeyF: 'flashlight', KeyJ: 'notebook', Tab: 'notebook', Escape: 'pause', KeyP: 'pause',
      Space: 'breath', ShiftLeft: 'run', ShiftRight: 'run', KeyC: 'crouch', ControlLeft: 'crouch',
      KeyQ: 'leanL', KeyZ: 'leanL', KeyX: 'leanR', KeyE: 'interact', Enter: 'skip',
    };
    const a = map[k];
    if (a) {
      if (k === 'Tab' || k === 'Space') e.preventDefault();
      if (isDown) this.down(a); else this.up(a);
    }
    this.updateKeyMove();
  }

  private updateKeyMove(): void {
    let x = 0, y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    const l = Math.hypot(x, y) || 1;
    this.kbMove.x = x / l; this.kbMove.y = y / l;
  }
  private kbMove = { x: 0, y: 0 };
  touchMove = { x: 0, y: 0 };

  down(a: Action): void {
    if (!this.held.has(a)) this.pressed.add(a);
    this.held.add(a);
    const s = settings();
    if (a === 'crouch' && s.crouchToggle) this.toggles.crouch = !this.toggles.crouch;
    if (a === 'run' && s.runToggle) this.toggles.run = !this.toggles.run;
  }
  up(a: Action): void {
    if (this.held.has(a)) this.released.add(a);
    this.held.delete(a);
  }
  press(a: Action): void { this.pressed.add(a); this.released.add(a); }
  /** Descarta os toques deste quadro (a tecla que fechou um painel não pode agir também no jogo). */
  clearPressed(): void { this.pressed.clear(); this.released.clear(); }

  /** Respiração: segurar (teclado/gamepad) ou alternar (toque, se configurado). */
  setBreathToggle(on: boolean): void { this.toggles.breath = on; }
  get breathHeld(): boolean { return this.held.has('breath') || this.toggles.breath; }
  get crouching(): boolean { return settings().crouchToggle ? this.toggles.crouch : this.held.has('crouch'); }
  set crouching(v: boolean) { this.toggles.crouch = v; }
  get running(): boolean { return settings().runToggle ? this.toggles.run : this.held.has('run'); }
  set running(v: boolean) { this.toggles.run = v; }
  isHeld(a: Action): boolean { return this.held.has(a); }
  wasPressed(a: Action): boolean { return this.pressed.has(a); }
  wasReleased(a: Action): boolean { return this.released.has(a); }
  get lean(): number { return (this.held.has('leanR') ? 1 : 0) - (this.held.has('leanL') ? 1 : 0); }

  /** Chamar uma vez por quadro, antes da lógica. */
  poll(): void {
    this.pollPad();
    const m = this.touchMove.x || this.touchMove.y ? this.touchMove : this.padMove.x || this.padMove.y ? this.padMove : this.kbMove;
    this.move.x = this.enabled ? m.x : 0;
    this.move.y = this.enabled ? m.y : 0;
  }
  /** Chamar ao fim do quadro. */
  endFrame(): void {
    this.pressed.clear();
    this.released.clear();
    this.look.x = 0; this.look.y = 0;
  }
  resetToggles(): void { this.toggles.breath = false; this.toggles.crouch = false; this.toggles.run = false; this.touch?.sync(); }

  private padMove = { x: 0, y: 0 };
  private pollPad(): void {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && Array.from(pads).find((g) => g && g.connected);
    if (!p) { this.padMove.x = this.padMove.y = 0; return; }
    const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
    const lx = dz(p.axes[0] ?? 0), ly = dz(p.axes[1] ?? 0);
    const rx = dz(p.axes[2] ?? 0), ry = dz(p.axes[3] ?? 0);
    this.padMove.x = lx; this.padMove.y = -ly;
    if (rx || ry) {
      const s = settings().sensitivity * 0.045;
      this.look.x += Math.sign(rx) * rx * rx * s;
      this.look.y += Math.sign(ry) * ry * ry * s * (settings().invertY ? -1 : 1);
    }
    const b = p.buttons.map((x) => x.pressed);
    if (b.some(Boolean) || lx || ly || rx || ry) this.lastDevice = 'pad';
    const edge = (i: number, a: Action) => {
      if (b[i] && !this.padPrev[i]) this.down(a);
      if (!b[i] && this.padPrev[i]) this.up(a);
    };
    edge(0, 'interact'); // A
    edge(1, 'crouch'); // B
    edge(2, 'flashlight'); // X
    edge(3, 'focus'); // Y
    edge(4, 'leanL'); // LB
    edge(5, 'leanR'); // RB
    edge(6, 'breath'); // LT
    edge(7, 'run'); // RT
    edge(8, 'notebook'); // Back
    edge(9, 'pause'); // Start
    edge(10, 'run'); // L3
    this.padPrev = b;
  }

  vibrate(ms: number | number[], strength = 0.5): void {
    if (!settings().vibration) return;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && Array.from(pads).find((g) => g && g.connected);
    const act = p && (p as unknown as { vibrationActuator?: { playEffect(t: string, o: unknown): void } }).vibrationActuator;
    if (act) {
      const dur = Array.isArray(ms) ? ms.reduce((a, c) => a + c, 0) : ms;
      try { act.playEffect('dual-rumble', { duration: dur, strongMagnitude: strength, weakMagnitude: strength * 0.6 }); } catch { /* ok */ }
    } else if (navigator.vibrate && this.lastDevice === 'touch') {
      try { navigator.vibrate(ms); } catch { /* iOS não tem */ }
    }
  }
}

/** Controles de toque: joystick flutuante à esquerda, arrasto para olhar à direita, botões no polegar direito. */
export class TouchControls {
  root: HTMLDivElement;
  private input: Input;
  private stick: HTMLDivElement;
  private knob: HTMLElement;
  private moveId: number | null = null;
  private lookId: number | null = null;
  private origin = { x: 0, y: 0 };
  private lastLook = { x: 0, y: 0 };
  btn: Record<string, HTMLButtonElement> = {};

  constructor(input: Input, ui: HTMLElement) {
    this.input = input;
    const r = document.createElement('div');
    r.id = 'touch';
    r.className = 'hidden';
    r.innerHTML = `
      <div class="zone left"></div><div class="zone right"></div>
      <div class="stick"><i></i></div>
      <div class="lean"><button class="tb" data-a="leanL" aria-label="Inclinar à esquerda">◀</button><button class="tb" data-a="leanR" aria-label="Inclinar à direita">▶</button></div>
      <div class="top"><button class="tb" data-a="notebook" aria-label="Caderno">CAD</button><button class="tb" data-a="pause" aria-label="Pausa">II</button></div>
      <div class="btns">
        <span></span><button class="tb" data-a="flashlight" aria-label="Lanterna (segure para foco)">LUZ</button><button class="tb big ctx" data-a="interact" aria-label="Interagir">USAR</button>
        <button class="tb" data-a="crouch" aria-label="Agachar">AGA</button><button class="tb big" data-a="breath" aria-label="Prender a respiração">FÔLEGO</button><button class="tb" data-a="run" aria-label="Correr">CORRE</button>
      </div>`;
    ui.appendChild(r);
    this.root = r;
    this.stick = r.querySelector('.stick') as HTMLDivElement;
    this.knob = this.stick.querySelector('i') as HTMLElement;
    const left = r.querySelector('.zone.left') as HTMLElement;
    const right = r.querySelector('.zone.right') as HTMLElement;

    left.addEventListener('pointerdown', (e) => {
      if (this.moveId !== null) return;
      this.moveId = e.pointerId; left.setPointerCapture(e.pointerId);
      this.origin = { x: e.clientX, y: e.clientY };
      this.stick.style.left = e.clientX + 'px'; this.stick.style.top = e.clientY + 'px';
      this.stick.classList.add('on');
      input.lastDevice = 'touch';
    });
    left.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.moveId) return;
      const dx = e.clientX - this.origin.x, dy = e.clientY - this.origin.y;
      const R = 50, l = Math.hypot(dx, dy), k = l > R ? R / l : 1;
      this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      const mag = Math.min(1, l / R);
      const ang = Math.atan2(dy, dx);
      const m = mag < 0.12 ? 0 : (mag - 0.12) / 0.88;
      input.touchMove.x = Math.cos(ang) * m;
      input.touchMove.y = -Math.sin(ang) * m;
    });
    const endMove = (e: PointerEvent) => {
      if (e.pointerId !== this.moveId) return;
      this.moveId = null; this.stick.classList.remove('on'); this.knob.style.transform = '';
      input.touchMove.x = input.touchMove.y = 0;
    };
    left.addEventListener('pointerup', endMove); left.addEventListener('pointercancel', endMove);

    right.addEventListener('pointerdown', (e) => {
      if (this.lookId !== null) return;
      this.lookId = e.pointerId; right.setPointerCapture(e.pointerId);
      this.lastLook = { x: e.clientX, y: e.clientY };
      input.lastDevice = 'touch';
    });
    right.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookId) return;
      const s = settings().sensitivity * 0.0058;
      input.look.x += (e.clientX - this.lastLook.x) * s;
      input.look.y += (e.clientY - this.lastLook.y) * s * (settings().invertY ? -1 : 1);
      this.lastLook = { x: e.clientX, y: e.clientY };
    });
    const endLook = (e: PointerEvent) => { if (e.pointerId === this.lookId) this.lookId = null; };
    right.addEventListener('pointerup', endLook); right.addEventListener('pointercancel', endLook);

    r.querySelectorAll<HTMLButtonElement>('.tb').forEach((b) => {
      const a = b.dataset.a as Action;
      this.btn[a] = b;
      let downAt = 0;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        b.setPointerCapture(e.pointerId);
        downAt = performance.now();
        input.lastDevice = 'touch';
        if (a === 'breath' && settings().breathToggle) {
          // só o estado alternado: se 'breath' também ficasse em `held`, o arquejo (fim do ar) não soltaria o fôlego
          // e ela voltaria a prender sozinha depois do intervalo
          input.setBreathToggle(!input.breathHeld);
          this.sync();
          return;
        }
        if (a === 'flashlight') { input.down('focus'); return; }
        input.down(a);
        this.sync();
      });
      const up = (e: PointerEvent) => {
        e.preventDefault();
        if (a === 'breath' && settings().breathToggle) return;
        if (a === 'flashlight') {
          input.up('focus');
          if (performance.now() - downAt < 300) input.press('flashlight');
          return;
        }
        input.up(a);
        this.sync();
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
    });
  }

  show(on: boolean): void { this.root.classList.toggle('hidden', !on); }
  private readyOn = false;
  private readyLabel = 'USAR';
  /** Chamado a cada quadro: só toca no DOM quando muda. */
  setInteractReady(on: boolean, label?: string): void {
    const b = this.btn.interact;
    if (!b) return;
    const l = label ?? 'USAR';
    if (on !== this.readyOn) { this.readyOn = on; b.classList.toggle('ready', on); }
    if (l !== this.readyLabel) { this.readyLabel = l; b.textContent = l; }
  }
  sync(): void {
    const i = this.input;
    this.btn.breath?.classList.toggle('active', i.breathHeld);
    this.btn.crouch?.classList.toggle('active', i.crouching);
    this.btn.run?.classList.toggle('active', i.running);
  }
  setBreathLabel(t: string): void { if (this.btn.breath) this.btn.breath.textContent = t; }
}
