// Roteiro de VAZANTE — Prólogo, Atos 1–3, Aurora e Epílogo (docs/STORY.md §6–§10; docs/SCARE_DESIGN.md §3–§6).
//
// Estrutura: cada checkpoint é uma função assíncrona (tabela CHECKPOINTS, em ORDER). run(nome) aplica o estado do
// mundo implícito nas flags (portas, velas, objetos pegos, clima, personagens), põe a jogadora no começo do
// checkpoint (ou diante do último oratório aceso) e segue em sequência até o fim. Toda espera passa pelo Game
// (wait/until/waitUse/line) e morre com Cancelled quando o checkpoint reinicia. Cada execução de run() tem o seu
// próprio contexto (classe Run, com o epoch daquela execução), para que nada de uma execução antiga vaze na nova.
//
// IA (SCARE_DESIGN §6.1): roteirizada até o Susto 3 (sem captura); sistêmica do Susto 3 até entrar na casa de
// Zilá; roteirizada no Ato 3 (captura só na fuga com Lúcia). Oratório aceso = salvar (checkpoint no lugar).
import * as THREE from 'three/webgpu';
import type { Game } from './Game';
import { Cancelled } from './types';
import { isTouch } from '../core/settings';
import { loadActor, mountCorpse, type Actor } from './actors';
import type { CreatureState } from './creature';
import type { Handle } from '../core/audio';
import type { NotebookEntry } from '../ui/hud';
import { WORLD } from '../world/terrain';

type V3 = THREE.Vector3;
const V = (x = 0, y = 0, z = 0): V3 => new THREE.Vector3(x, y, z);
/** yaw de câmera (Player.lookYaw) para olhar de a para b */
const yawTo = (a: V3, b: V3): number => Math.atan2(-(b.x - a.x), -(b.z - a.z));
const wrap = (a: number): number => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const hdist = (a: V3, b: V3): number => Math.hypot(a.x - b.x, a.z - b.z);
const CAVEAT = 'font-family:Caveat,\'Segoe Print\',cursive;letter-spacing:0;text-transform:none';

// ===================================================================================== caderno (STORY §10)
const NOTES: Record<string, Omit<NotebookEntry, 'id'>> = {
  n2251: { time: '22h51', text: 'Três dias. Eu deixei passar três dias.' },
  n2253: { time: '22h53', text: 'Os bombeiros pararam às seis. Três piscadas na torre. Só a Lu sabe esse sinal.' },
  n2320: { time: '23h20', text: 'As fitas laranja são dela. A Lu marca tudo. Seguir as fitas.' },
  s1: { time: '23h36', text: 'Três fotos da Lu, do dia 16. A rua, de quem chega pela estrada. A escola, da praça. A casa dela, das tábuas. Achar de onde ela tirou.' },
  n2340: { time: '23h40', text: 'Pegadas no teto.' },
  n2341: { time: '23h41', text: 'Não respira.' },
  n0005: { time: '00h05', text: 'Ela rezava. Ainda reza.' },
  n0040: { time: '00h40', text: 'Ela matou o Davi. Eu vi.' },
  n0130: { time: '01h30', text: 'O Miro parou de responder. A luz dele tá na venda.' },
  n0255: { time: '02h55', text: 'Eu sabia.' },
  n0310: { time: '03h10', text: 'A Lu tá viva. Tirar a Lu de debaixo do telhado.' },
  n0531: { time: '05h31', text: 'A gente vai subir.' },
  fala: { time: '', text: 'Fala.' },
  epi: { time: '', text: 'Dormi.' },
};
/** linha rasurada de 00h52: ilegível até a reviravolta; depois, legível (riscada) — STORY §8/§10 */
const N0052_SCRIBBLE: NotebookEntry = { id: 'n0052', time: '00h52', text: '▒▒▒▒▒▒▒▒▒ ▒▒ ▒▒▒▒. ▒▒▒ ▒ ▒▒▒▒ ▒▒▒▒▒ ▒▒▒▒▒▒ ▒▒▒▒.', struck: true };
const N0052_CLEAR: NotebookEntry = { id: 'n0052', time: '00h52', text: 'Paralisia do sono. Sei o nome disso desde 2006.', struck: true };
const N0055: NotebookEntry = { id: 'n0055', time: '00h55', text: 'Ele não chorou aquela noite. Ele já não chorava.', late: true };

// ===================================================================================== documentos
const dim = (s: string): string => `<span style="opacity:.62">${s}</span>`;
const DOC = {
  phonePrologue:
    `<div style="border:1px solid #2a2f36;padding:.55em .8em;margin-bottom:1.1em;font-size:.86em">${dim('G1 Minas · agora')}
<b>Bombeiros suspendem buscas por jornalista desaparecida na represa do Paraúna</b></div><b>Lu</b>
${dim('qua 16/10 · 23:12')}
▶ ▂▃▅▂▇▃▂▅▃▂▆▃▂ 0:21  ${dim('mensagem de voz')}

${dim('qui 17/10 · 07:58')}
${dim('Você:')} ▶ ▂▅▃▂▆▂▃▅▂ 0:18 ✓✓

${dim('qui 17/10 – sáb 19/10')}
<b>31 chamadas efetuadas</b> — Lu
${dim('sáb 19/10 · 19:06 — chamada recebida: (37) 9 9812-…')}`,
  vendaNote: `Base.
Volto pra dormir.
— L.`,
  valNote: `Ma, se você vier:
escuta aqui.
— Lu`,
  camera:
    `<b>Câmera da Lu</b> ${dim('· 3 fotos · qua 16/10')}

<b>1 · 17:02</b> — A Rua Direita, de quem chega pela estrada. No telhado da venda, uma mancha escura. Na legenda, ela digitou: ${dim('“gato?”')}

<b>2 · 17:31</b> — A escola, vista da praça. Uma coisa comprida deitada na cumeeira. ${dim('“dois gatos?”')}

<b>3 · 18:05</b> — A casa da Dona Zilá, vista da trilha de tábuas. Na cumeeira, uma forma de quatro, com a cabeça pra trás. O alçapão do telhado está fechado.`,
  s1: [
    `<b>Foto 1</b> ${dim('· 17:02 — o mesmo lugar, agora')}

O mesmo poste, a mesma bandeirinha rasgada. O telhado da venda está vazio.
Na foto, a mancha estava bem em cima de onde a Lu dormia.`,
    `<b>Foto 2</b> ${dim('· 17:31 — o mesmo lugar, agora')}

A escola, a praça, a mesma telha quebrada.
A coisa comprida não está mais na cumeeira. Na foto, ela estava virada pra câmera.`,
    `<b>Foto 3</b> ${dim('· 18:05 — o mesmo lugar, agora')}

A casa dela, as tábuas, a mangueira morta.
Na foto, o alçapão do telhado estava fechado.
<b>Agora ele está aberto.</b>`,
  ],
  sign: `ÁREA DE RISCO
LAMA PROFUNDA

PROIBIDA A ENTRADA

${dim('Paraúna Energia S.A. · Defesa Civil de Nova Desterro')}`,
  photo:
    `${dim('[foto de família, cor desbotada — no verso: “Natal de 93”]')}

O pai de camisa social. A mãe com o Davi no colo, de touca. A Lu de vestido de bolinha, no chão.
A menina de nove anos ao lado do pai está com o rosto riscado de caneta — riscado até furar o papel.`,
  mural:
    `<b>MURAL DA LU</b> ${dim('— cópias presas com fita crepe, ligadas por barbante vermelho')}

<b>① Cartório do Registro Civil — Desterro do Paraúna</b>
Certidão de óbito (2ª via). Nome: DAVI VALADARES. Idade: 7 (sete) meses.
Data do óbito: 23 de junho de 1994. Local: residência.
Causa: <b>indeterminada — morte súbita</b>.
${dim('(a lápis, na margem, letra da Lu: “ninguém pediu autópsia”)')}

<b>② Hospital Regional do Paraúna — prontuário, folha 2</b>
“Lactente, 7m, encontrado sem vida no berço pela manhã. Sem sinais de violência. Família refere visita de benzedeira na terça, durante o dia, por cólica. Na noite do óbito, quarto trancado por dentro. Família insiste em culpar terceiros. Hip. diag.: morte súbita.”

<b>③ Gazeta do Paraúna — 14 de julho de 1994</b>
BENZEDEIRA SE RECUSA A DEIXAR A ÁREA DA REPRESA
${dim('[foto: uma senhora alta e magra na janela de uma casa baixa, lenço escuro na cabeça, olhando direto para a câmera]')}
A empresa informa que a remoção dos últimos moradores de Desterro termina neste sábado, dia 16.

<b>④ Paraúna Energia S.A. — Relação de traslados — Cemitério Velho — jun/1994</b>
…
FERREIRA DA CRUZ, João Batista (1962–1971) ……… <b>NÃO RECLAMADO</b> ${dim('← circulado de laranja')}
…
${dim('(outra folha)')} Ferreira da Cruz, Zilá — reassentada c/ parentes (GO). ${dim('← “MENTIRA”, a caneta')}

${dim('(num post-it, letra da Lu:)')} Cemitério velho. Marquei a cova do lado. Ela vai ficar com ele.`,
  miroNotebook:
    `Dez noite que ela anda nos telhado. Do barro não desce. Vi da guarita com o binóculo.

O Zé morreu em 2009, dormindo. O doutor falou coração. Ela tava debaixo d'água, eu sei. Mas eu não durmo de barriga pra cima desde 94.

A moça desceu quarta. Deixou o número da irmã.

Vou descer. Vou falar com ela. Pedir perd`,
  priest:
    `${dim('Paróquia de Nossa Senhora do Desterro — 18 de julho de 1994')}

A quem achar este vidro.

A Paraúna Energia me pediu uma assinatura e eu dei. No papel está que Zilá Ferreira da Cruz foi para Goiás com parentes. A Zilá não tinha parente em Goiás nem em lugar nenhum. Tinha o menino, aqui embaixo, e não quis largar.

Na sexta eu vi as tábuas na porta dela e passei pela rua do outro lado. No domingo a água já estava na janela.

Guardo isto na caixa das esmolas porque é o único lugar desta capela que ninguém abre.

Deus me perdoe, assinei.

${dim('Pe. Aurélio')}`,
  jb: `JOÃO BATISTA
FERREIRA DA CRUZ
✝ 1962 — 1971

${dim('Sem plaquinha de lata. Nos túmulos dos lados, todas iguais: “TRASLADADO — PARAÚNA ENERGIA — 06/94”.')}`,
  plank: `<div style="font-size:3.2em;text-align:center;line-height:1.1">ZILÁ</div>
${dim('A pincel, na letra da Lu, numa tábua enfiada no barro. Do lado do túmulo do menino, uma cova vazia de traslado, marcada com fita laranja.')}`,
  notice: `DEFESA CIVIL — MUNICÍPIO DE NOVA DESTERRO
AUTO DE INTERDIÇÃO Nº 041/2024

<b>IMÓVEL INTERDITADO
RISCO DE DESABAMENTO</b>

É proibida a entrada de pessoas não autorizadas.
${dim('10/10/2024')}

${dim('Por baixo do papel, as tábuas pregadas por fora. Pregos de seis polegadas, enferrujados. Dá pra ver a marca do martelo.')}`,
  phoneLucia:
    `${dim('2% · sem sinal')}
<b>Ma</b>

${dim('qui 17/10 · 07:58')}
Ma: ▶ ▂▅▃▂▆▂▃▅▂ 0:18  ${dim('ouvida')}

${dim('qui 17/10 · 08:21')}
${dim('Rascunho:')} ▶ ▂▂▃▂ 0:09  ${dim('não enviada')}`,
};

// ===================================================================================== ordem dos checkpoints
const ORDER = [
  'prologue', 'a1_road', 'a1_rua', 'a1_church',
  'a2_praca', 'a2_valadares', 'a2_wake', 'a2_miro', 'a2_chase', 'a2_barro', 'a2_cemetery', 'a2_zila',
  'a3_attic', 'a3_flee', 'climax', 'aurora', 'epilogue',
] as const;
type CP = typeof ORDER[number];

// ===================================================================================== Story (persistente)
export class Story {
  g: Game;
  /** callbacks por quadro (limpos a cada run) — devolvem true para sair */
  ticks = new Set<(dt: number) => boolean | void>();
  lucia: Actor | null = null;
  miro: Actor | null = null;
  deadMiro: THREE.Group | null = null;
  /** olho fora do corpo (deitada na cama em 1994, na cova) */
  eye: V3 | null = null;
  eyeShake = 0;
  /** paralisia: a câmera só gira ±r em volta de (yaw, pitch) */
  clamp: { yaw: number; pitch: number; r: number } | null = null;
  hemiI: number | null = null;
  /** página de captura a mostrar no retorno ao checkpoint */
  cause = '';
  lastProgress = 0;
  busy = 0;
  glassHome: V3 | null = null;
  photoRot: number | null = null;
  private lastHiddenT = -99;
  private roofRain: Handle | null = null;
  private loops = new Map<string, Handle>();
  private luciaHome: { pos: V3; rot: number } | null = null;
  private luFollowing = false;
  private luTick: ((dt: number) => boolean | void) | null = null;
  private luBreath: Handle | null = null;
  private atticBreath: Handle | null = null;
  private base: { bg: THREE.Color; fog: THREE.Color; dens: number; moon: THREE.Color; moonI: number; waterY: number; waterZ: number; waterS: number };
  private invM = new THREE.Matrix4();
  private tv = V();

  constructor(g: Game) {
    this.g = g;
    const fog = g.scene.fog as THREE.FogExp2;
    this.base = {
      bg: (g.scene.background as THREE.Color).clone(), fog: fog.color.clone(), dens: fog.density,
      moon: g.moon.color.clone(), moonI: g.moonSkyI,
      waterY: g.water.position.y, waterZ: g.water.position.z, waterS: g.water.scale.y,
    };
    // gancho por quadro: roda depois do mundo (o Game não tem update do roteiro)
    const lv = g.level;
    this.derivePoints();
    const orig = lv.update;
    lv.update = (dt, t, p) => { orig(dt, t, p); this.tick(dt); };
    const slot = lv.props.lucia;
    if (slot) this.luciaHome = { pos: slot.position.clone(), rot: slot.rotation.y };
    const body = lv.points.miro_body;
    if (body) {
      this.deadMiro = makeDeadMiro();
      this.deadMiro.position.copy(body);
      this.deadMiro.visible = false;
      g.scene.add(this.deadMiro);
    }
    void this.loadActors();
  }

  /** Pontos que o roteiro usa e que o mapa pode não declarar: derivados das cumeeiras/beirais do mundo. */
  private derivePoints(): void {
    const P = this.g.level.points, wp = this.g.level.world.points;
    const get = (k: string): V3 | undefined => wp.get(k)?.clone();
    const slope = (house: string, k: number): V3 | undefined => {
      const r = get(house + ':ridge'), e = get(house + ':eave_n'); // água de trás (norte, longe da rua)
      return r && e ? r.lerp(e, k) : r;
    };
    const def = (k: string, v: V3 | undefined): void => { if (!P[k] && v) P[k] = v; };
    def('susto1_ridge', get('venda:ridge'));
    def('susto1_ridge_w', get('casa_n1:ridge'));
    def('susto1_back', slope('casa_n2', 0.55));
    // rotas extras (só do roteiro): cumeeira do meio e a água de trás da casa_n1, onde ela some
    def('st_ridge_mid', get('casa_n2:ridge'));
    def('st_n1_back', slope('casa_n1', 0.6));
  }

  private async loadActors(): Promise<void> {
    const base = this.g.opts.base;
    const [lu, mi, md] = await Promise.all([loadActor('lucia', base), loadActor('miro', base), loadActor('miro_dead', base)]);
    this.lucia = lu; this.miro = mi;
    this.g.level.props.lucia?.add(lu.root);
    this.g.level.props.miro?.add(mi.root);
    // o corpo do Miro (GLB) substitui o boneco procedural no catre do quartinho
    const P = this.g.level.points;
    if (!md.isFallback && this.deadMiro && P.miro_body) mountCorpse(md, this.deadMiro, P.miro_body, P.miro_body_head);
    this.applyActors();
  }

  // ------------------------------------------------------------------ execução
  async run(checkpoint: string, resumed = false): Promise<void> {
    const g = this.g;
    const r = new Run(this, g.epoch);
    this.ticks.clear();
    this.resetTransient();
    let i = ORDER.indexOf(checkpoint as CP);
    if (i < 0) i = 0;
    try {
      r.applyWorld();
      if (resumed && this.cause) {
        const t = this.cause;
        this.cause = '';
        r.bg(async () => { await r.wait(1.4); void g.hud.showCard(`<div style="${CAVEAT};font-size:2.4em">${t}</div>`, 2.6); });
      }
      // no retorno, repete o objetivo ATUAL depois do fade (lido na hora: o salvo no checkpoint é o do trecho anterior
      // e, mostrado 2,5 s depois, sobrescrevia o que o segmento acabou de pôr — ex.: "a janela dos fundos" já do lado de fora)
      if (resumed) r.bg(async () => {
        await r.wait(2.5);
        const ot = g.flags.objT, og = g.flags.objG;
        if (typeof ot === 'string' && ot && typeof og === 'string') g.objective(ot, og);
      });
      r.hintLoop();
      for (; i < ORDER.length; i++) {
        const name = ORDER[i];
        const res = resumed && name === checkpoint;
        if (!res) { g.flags.spawnAt = ''; g.checkpoint(name); } else g.checkpointName = name;
        g.markCheckpointState();
        r.seg = name;
        this.lastProgress = g.t;
        r.setupOratorios();
        r.optionals();
        await r.segment(name, res);
        r.alive();
      }
    } catch (e) {
      if (!(e instanceof Cancelled)) console.error('[story]', e);
    }
  }

  /** Estado que nunca sobrevive a um reinício de checkpoint. */
  private resetTransient(): void {
    const g = this.g, p = g.player;
    this.setEye(null);
    this.clamp = null;
    this.eyeShake = 0;
    this.busy = 0;
    p.hands.visible = true;
    p.hasFlashlight = true;
    p.forceLightOk = false;
    p.moveScale = 1; p.canRun = true;
    p.lookLocked = false;
    g.inputBlocked = false;
    const post = g.rc.post;
    post.tint.value.setRGB(1, 1, 1);
    post.blur.value = 0;
    post.black.value = 0;
    g.hud.bars(false);
    g.audio.duck(1, 0.5);
    for (const h of this.loops.values()) h.stop(0.5);
    this.loops.clear();
    // a captura para todos os laços: sem zerar a referência, a chuva no telhado nunca mais voltava (Ato 3)
    this.roofRain?.stop(0.5);
    this.roofRain = null;
    this.luFollow(false);
    this.atticBreathOn(false);
    g.fearTarget = 0;
  }

  // ------------------------------------------------------------------ quadro
  private tick(dt: number): void {
    const g = this.g, p = g.player;
    this.lucia?.update(dt);
    this.miro?.update(dt);
    for (const f of [...this.ticks]) {
      let done: boolean | void = false;
      try { done = f(dt); } catch (e) { if (!(e instanceof Cancelled)) console.error('[story]', e); done = true; }
      if (done) this.ticks.delete(f);
    }
    if (g.hidden) this.lastHiddenT = g.t;
    if (this.clamp) {
      const c = this.clamp;
      const dy = wrap(p.lookYaw - c.yaw);
      if (Math.abs(dy) > c.r) p.lookYaw = c.yaw + Math.sign(dy) * c.r;
      p.lookPitch = clamp(p.lookPitch, c.pitch - c.r, Math.min(1.45, c.pitch + c.r));
    }
    if (this.eye) {
      const v = this.tv.copy(this.eye);
      if (this.eyeShake > 0) {
        this.eyeShake = Math.max(0, this.eyeShake - dt);
        const k = 0.03 * this.eyeShake;
        v.x += rand(-k, k); v.y += rand(-k, k); v.z += rand(-k, k);
      }
      p.roll.updateMatrixWorld(true);
      this.invM.copy(p.roll.matrixWorld).invert();
      p.camera.position.copy(v.applyMatrix4(this.invM));
      p.camera.updateMatrixWorld(true);
    }
    // (a intensidade do hemisfério é aplicada pelo Game a cada quadro, a partir de hemiI)
    // chuva no telhado quando há chuva e telhado
    const want = g.rain > 0 && g.indoor;
    if (want && !this.roofRain) this.roofRain = g.audio.play('amb_rain_roof', { bus: 'amb', loop: true, fadeIn: 1.5, gain: 0.55 });
    else if (!want && this.roofRain) { this.roofRain.stop(1.5); this.roofRain = null; }
  }

  setEye(v: V3 | null): void {
    this.eye = v ? v.clone() : null;
    if (!v) { this.g.player.camera.position.set(0, 0, 0); this.g.player.camera.updateMatrixWorld(true); }
  }

  /** som em laço preso a um id (não duplica; parado no reinício) */
  loop(id: string, sound: string, pos: V3 | null, gain: number, extra: Record<string, unknown> = {}): void {
    if (this.loops.has(id)) return;
    this.loops.set(id, this.g.sfx(sound, pos, gain, { loop: true, fadeIn: 1.5, ...extra }));
  }
  stopLoop(id: string, fade = 1): void { this.loops.get(id)?.stop(fade); this.loops.delete(id); }

  /** palpite da regra que a jogadora quebrou (página de captura, STORY §10) */
  guessCause(): string {
    const g = this.g, p = g.player;
    if (p.lightOn && !p.dead) return 'Ela vê a luz.';
    if (g.t - this.lastHiddenT < 2.5 || p.breathState === 'panic' || p.fatigue > 0.5) return 'Não respira, Marta.';
    if (g.indoor) return 'Fica no barro.';
    const pp = p.pos;
    for (const o of g.level.oratorios) if (!o.lit && hdist(o.candle, pp) < 30) return 'Acende o santo.';
    return 'Embaixo ela não enxerga.';
  }

  // ------------------------------------------------------------------ céu
  setSky(kind: 'night' | 'storm' | 'dawn' | 'day'): void {
    const g = this.g, b = this.base;
    const fog = g.scene.fog as THREE.FogExp2;
    const bg = g.scene.background as THREE.Color;
    // a cúpula (estrelas e o disco da lua) cobre todo o fundo: só a noite limpa a mostra. Na tempestade ("nuvens fecham a
    // lua", STORY §6 Ato 3) e na aurora de chuva fina vale a cor de fundo abaixo — antes as estrelas e a lua cheia
    // continuavam no céu durante a chuva toda
    g.sky.visible = kind === 'night';
    if (kind === 'night') {
      bg.copy(b.bg); fog.color.copy(b.fog); fog.density = b.dens;
      g.moon.color.copy(b.moon); g.moonSkyI = b.moonI;
      this.hemiI = null;
    } else if (kind === 'storm') {
      bg.setHex(0x04060a); fog.color.setHex(0x070a0f); fog.density = b.dens * 1.3;
      g.moon.color.copy(b.moon); g.moonSkyI = b.moonI * 0.28;
      this.hemiI = g.hemiBase * 0.5;
    } else if (kind === 'dawn') {
      bg.setHex(0x2a303d); fog.color.setHex(0x363e4c); fog.density = b.dens * 0.8;
      g.moon.color.setHex(0xd8b49a); g.moonSkyI = 0.55;
      this.hemiI = 0.78;
    } else {
      bg.setHex(0x8b949c); fog.color.setHex(0x8c959d); fog.density = 0.011;
      g.moon.color.setHex(0xe9edf2); g.moonSkyI = 1.1;
      this.hemiI = 1.35;
    }
  }

  /** Epílogo: a represa cheia de novo — só a metade de cima da torre aparece. */
  flood(on: boolean): void {
    const g = this.g, b = this.base, w = g.water;
    if (!on) { w.position.y = b.waterY; w.position.z = b.waterZ; w.scale.y = b.waterS; return; }
    const tower = g.level.points.tower_stair_base;
    w.position.y = (tower ? tower.y : 0) + 6.4;
    w.position.z = (WORLD.minZ + WORLD.maxZ) / 2;
    w.scale.y = 2.4;
  }

  // ------------------------------------------------------------------ personagens
  applyActors(): void {
    const g = this.g, f = g.flags;
    const ms = g.level.props.miro;
    if (ms) ms.visible = !f.miro_gone;
    if (this.deadMiro) this.deadMiro.visible = !!f.miro_gone;
    // a partir do oratório de pedra Marta deu o moletom à Lu: antebraços nus (CHARACTERS.md §1)
    g.player.handsModel?.setBare(!!f.lu_rest);
    // Lúcia: deitada (paralisia) no sótão; sentada abraçando os joelhos no oratório
    this.lucia?.play(f.lu_rest && !f.up ? 'sit_ground' : 'lie_back', 0.4);
    const ls = g.level.props.lucia;
    if (ls && this.luciaHome) {
      if (f.lu_rest && !f.up) {
        const o = g.level.points.ora_pedra, c = g.level.points.ora_pedra_candle;
        if (o && c) {
          const d = o.clone().sub(c).setY(0).normalize();
          const side = V(-d.z, 0, d.x);
          ls.position.copy(o).addScaledVector(side, 1.05).addScaledVector(d, -0.35);
          ls.rotation.y = Math.atan2(d.x, d.z) + Math.PI / 2;
        }
        ls.visible = true;
      } else if (f.rescued) ls.visible = false;
      else {
        // no sótão de Zilá; só aparece quando a história chega lá (quem entrar antes acha o sótão vazio e escuro)
        ls.visible = !!f.zila_in;
        ls.position.copy(this.luciaHome.pos); ls.rotation.y = this.luciaHome.rot;
      }
    }
  }

  /** onde a voz/respiração da Lúcia está agora */
  luPos(): V3 {
    const g = this.g, p = g.player;
    if (this.luFollowing) {
      const f = p.forward.setY(0);
      if (f.lengthSq() < 1e-4) f.set(0, 0, -1);
      f.normalize();
      return p.pos.addScaledVector(f, -0.95).add(V(-f.z * 0.35, 1.35, f.x * 0.35));
    }
    const ls = g.level.props.lucia;
    if (ls) { const v = V(); ls.getWorldPosition(v); return v.add(V(0, 0.3, 0)); }
    return p.headPos;
  }

  /** Lúcia agarrada no braço: passos e respiração atrás da jogadora (ela nunca é mostrada andando). */
  luFollow(on: boolean): void {
    if (on === this.luFollowing) return;
    this.luFollowing = on;
    const g = this.g;
    if (this.luTick) { this.ticks.delete(this.luTick); this.luTick = null; }
    this.luBreath?.stop(1.2); this.luBreath = null;
    if (!on) return;
    this.luBreath = g.audio.play('breath_fast', { loop: true, gain: 0.2, rate: 1.12, fadeIn: 1, pos: () => this.luPos(), refDistance: 1.2 });
    let last = g.player.pos, acc = 0;
    this.luTick = () => {
      const p = g.player, now = p.pos;
      acc += hdist(now, last);
      last = now;
      if (acc > 0.82) {
        acc = 0;
        const s = p.surface;
        const id = s === 'wood' ? 'step_wood' : s === 'tile' || s === 'stone' || s === 'metal' ? 'step_tile' : s === 'gravel' ? 'step_gravel' : s === 'water' ? 'step_water' : 'step_mud';
        const at = this.luPos().add(V(0, -1.3, 0));
        g.audio.playVar(id, { pos: at, gain: 0.42, rate: 1.06 + Math.random() * 0.1, reverb: 0.4, refDistance: 1.2 });
      }
    };
    this.ticks.add(this.luTick);
  }

  atticBreathOn(on: boolean): void {
    if (!on) { this.atticBreath?.stop(1.5); this.atticBreath = null; return; }
    if (this.atticBreath) return;
    const at = this.g.level.points.lucia_attic;
    if (!at) return;
    this.atticBreath = this.g.audio.play('breath_fast', { loop: true, gain: 0.38, rate: 1.14, fadeIn: 2, pos: at.clone().add(V(0, 0.3, 0)), refDistance: 1.6, reverb: 0.5 });
  }
}

// ===================================================================================== Run (uma execução de run())
class Run {
  s: Story;
  g: Game;
  ep: number;
  seg: CP = 'prologue';
  hintLines: string[] = [];
  private watchers = new Set<string>();

  constructor(s: Story, ep: number) { this.s = s; this.g = s.g; this.ep = ep; }

  // ------------------------------------------------------------------ básicos
  alive(): void { this.g.alive(this.ep); }
  f(k: string): boolean { return !!this.g.flags[k]; }
  set(k: string, v: number | string | boolean = 1): void { this.g.flags[k] = v; }
  P(k: string): V3 {
    const v = this.g.level.points[k];
    if (!v) { console.warn('[story] ponto ausente:', k); return this.g.player.pos; }
    return v.clone();
  }
  prop(k: string): THREE.Object3D | null { return this.g.level.props[k] ?? null; }
  propPos(k: string, fallback: string, dy = 0): V3 {
    const o = this.prop(k);
    const v = V();
    if (o) o.getWorldPosition(v); else v.copy(this.P(fallback));
    v.y += dy;
    return v;
  }
  show(k: string, on: boolean): void { const o = this.prop(k); if (o) o.visible = on; }
  async wait(s: number): Promise<void> { await this.g.wait(s); }
  async until(pred: () => boolean, timeout = Infinity): Promise<void> { await this.g.until(pred, timeout); }
  async line(id: string, o: Parameters<Game['line']>[1] = {}): Promise<void> { await this.g.line(id, o); this.alive(); }
  async radio(id: string): Promise<void> {
    this.g.sfx('radio_squelch', null, 0.45);
    await this.wait(0.3);
    await this.line(id);
    this.g.sfx('radio_click', null, 0.5);
  }
  think(t: string, secs = 4): void { this.g.say(t, secs, '', true); }
  progress(): void { this.s.lastProgress = this.g.t; }
  note(id: string, show = true): void {
    const n = NOTES[id];
    if (!n) return;
    this.g.note({ id, ...n }, show);
    this.progress();
  }
  obj(title: string, goal: string): void {
    this.set('objT', title); this.set('objG', goal);
    this.g.objective(title, goal);
    this.progress();
  }
  bg(fn: () => Promise<void>): void {
    fn().catch((e) => { if (!(e instanceof Cancelled)) console.error('[story]', e); });
  }
  onTick(fn: (dt: number) => boolean | void): void { this.s.ticks.add(fn); }
  /** inicia um vigia de fundo uma vez por execução */
  watch(id: string, fn: () => Promise<void>): void {
    if (this.watchers.has(id)) return;
    this.watchers.add(id);
    this.bg(fn);
  }
  dist(k: string | V3): number { return hdist(typeof k === 'string' ? this.P(k) : k, this.g.player.pos); }
  near(k: string | V3, r: number, dy = 3): boolean {
    const q = typeof k === 'string' ? this.P(k) : k;
    const p = this.g.player.pos;
    return hdist(q, p) < r && Math.abs(q.y - p.y) < dy;
  }
  looking(q: V3, dot = 0.9, maxD = 60): boolean {
    const h = this.g.player.headPos;
    const d = q.clone().sub(h);
    const l = d.length();
    if (l > maxD) return false;
    return d.dot(this.g.player.forward) / Math.max(l, 1e-3) > dot;
  }
  spawn(k: string | V3, look?: string | V3): void {
    const p = typeof k === 'string' ? this.P(k) : k;
    let yaw = this.g.player.lookYaw;
    if (look) yaw = yawTo(p, typeof look === 'string' ? this.P(look) : look);
    this.g.player.teleport(p.x, p.y + 0.05, p.z, yaw, 0);
  }
  /** no retorno: diante do último oratório aceso (se houver) ou no começo do checkpoint */
  startPose(res: boolean, k: string, look: string): void {
    if (!res) return;
    const ora = this.g.flags.spawnAt;
    if (typeof ora === 'string' && ora && this.g.level.points[ora]) { this.spawn(ora, ora + '_candle'); return; }
    this.spawn(k, look);
  }
  /** interação de um uso só; resolve quando usada */
  use(id: string, pos: V3, label: string, o: { reach?: number; hold?: number } = {}): Promise<void> {
    return this.g.waitUse({ id: 'st:' + id, pos, label, reach: o.reach ?? 2.0, hold: o.hold }).then(() => { this.alive(); this.progress(); });
  }
  /** interação opcional (não espera) — idempotente */
  act(id: string, pos: V3, label: string | (() => string | null), fn: () => void | Promise<void>, o: { reach?: number; hold?: number; once?: boolean } = {}): void {
    const key = 'st:' + id;
    if (this.g.interactables.has(key)) return;
    this.g.addInteract({
      id: key, pos, label, reach: o.reach ?? 2.0, hold: o.hold,
      onUse: () => {
        if (o.once !== false) this.g.removeInteract(key);
        this.progress();
        const r = fn();
        if (r) this.bg(() => r);
      },
    });
  }
  async read(html: string, style: 'paper' | 'hand' | 'screen' = 'paper'): Promise<void> {
    if (style !== 'screen') this.g.sfx('paper', null, 0.5);
    // solta o mouse (como o caderno): com o ponteiro travado o clique ia para o canvas e "clique para fechar" não fechava
    this.g.input.exitLock();
    await new Promise<void>((res) => this.g.hud.read(html, style, () => { if (!isTouch()) this.g.input.requestLock(); res(); }));
    this.alive();
  }
  /** pilha: some do mundo, entra no bolso */
  cell(flag: string, propKey: string, pos: V3, label = 'Pegar pilha', then?: () => void): void {
    if (this.f(flag)) return;
    this.act(flag, pos, label, () => {
      this.set(flag);
      this.show(propKey, false);
      this.g.sfx('item_pickup', null, 0.6);
      this.g.player.addCell();
      this.g.hud.showBattery(this.g.player.battery, this.g.player.spareCells);
      then?.();
    }, { reach: 2.1 });
  }
  tween(set: (v: number) => void, from: number, to: number, secs: number): void {
    let t = 0;
    this.onTick((dt) => { t += dt; const k = Math.min(1, t / secs); set(from + (to - from) * k); return k >= 1; });
  }
  async fadeBlack(to: number, secs: number): Promise<void> {
    const post = this.g.rc.post;
    this.tween((v) => { post.black.value = v; }, post.black.value, to, secs);
    await this.wait(secs + 0.03);
  }
  ambs(): Record<string, Handle | undefined> { return (this.g as unknown as { ambs: Record<string, Handle | undefined> }).ambs; }
  stopVoice(): void {
    const g = this.g as unknown as { voice: Handle | null };
    g.voice?.stop(0.2);
    this.g.hud.clearSub();
  }
  /** passos mancos (som apenas) */
  async limp(from: V3, to: V3, n: number, id: string, gain: number): Promise<void> {
    for (let i = 0; i <= n; i++) {
      const q = from.clone().lerp(to, i / n);
      this.g.sfx(id, q, gain * (i % 2 ? 0.7 : 1), { refDistance: 2.5 });
      await this.wait(i % 2 ? 0.8 : 0.42);
    }
  }
  async towerFlashes(k = 1): Promise<void> {
    const lv = this.g.level;
    for (let i = 0; i < 3; i++) {
      lv.setLight('tower_window', true, k);
      await this.wait(0.3);
      lv.setLight('tower_window', false);
      await this.wait(0.48);
    }
  }
  /** a criatura anda (roteiro); false se sumiu no facho no caminho */
  async cMove(path: V3[], speed: number, pose: 'crouch' | 'stand' | 'ceiling' = 'crouch'): Promise<boolean> {
    const c = this.g.creature;
    if (c.state === 'hidden') return false;
    await c.moveTo(path, speed, pose);
    this.alive();
    // o estado muda durante o await (o facho pode apagá-la no caminho)
    return (c.state as CreatureState) !== 'hidden';
  }
  /** tira de cena as interações do roteiro (oratórios, documentos) durante uma cena sem saída (clímax) */
  clearActs(): void {
    for (const id of [...this.g.interactables.keys()]) if (id.startsWith('st:') || id.startsWith('ora:')) this.g.removeInteract(id);
  }
  /** captura pela IA: guarda a regra para a página do caderno */
  armCatch(): void {
    const g = this.g;
    g.creature.onCatch = () => { this.s.cause = this.s.guessCause(); void g.capture('creature'); };
  }
  /** captura roteirizada (fuga): sempre volta ao checkpoint */
  scriptedCatch(cause: string): never {
    this.g.creature.playSound('cr_breath_hitch', 1);
    this.s.cause = cause;
    void this.g.capture('creature');
    throw new Cancelled();
  }

  // ------------------------------------------------------------------ dicas (jogadora perdida > 90 s)
  hints(lines: string[]): void { this.hintLines = lines; this.progress(); }
  hintLoop(): void {
    this.bg(async () => {
      let i = 0;
      for (;;) {
        await this.until(() => this.s.busy === 0 && !this.g.hud.overlayOpen && this.hintLines.length > 0 && this.g.t - this.s.lastProgress > 90);
        this.think(this.hintLines[i++ % this.hintLines.length], 5);
        this.progress();
      }
    });
  }

  // ------------------------------------------------------------------ oratórios (acender = salvar)
  setupOratorios(): void {
    const g = this.g;
    for (const o of g.level.oratorios) {
      const id = 'ora:' + o.id;
      if (o.lit) { g.removeInteract(id); continue; }
      if (g.interactables.has(id)) continue;
      g.addInteract({
        id, pos: o.candle.clone(), reach: 2.3, hold: 1.0, owner: 'story',
        label: () => (g.inventory.has('fosforos') ? 'Acender a vela' : null),
        onUse: () => this.lightOra(o.id),
      });
    }
  }
  lightOra(id: string): void {
    const g = this.g;
    const o = g.level.oratorios.find((x) => x.id === id);
    if (!o || o.lit) return;
    g.removeInteract('ora:' + id);
    g.sfx('match_strike', o.candle, 0.8);
    this.progress();
    this.bg(async () => {
      await this.wait(0.75);
      g.level.setCandle(id, true);
      g.sfx('candle_light', o.candle, 0.7);
      this.set('ora_' + id);
      this.set('spawnAt', id);
      g.checkpoint(g.checkpointName);
      g.markCheckpointState();
      if (!this.f('ora_first')) {
        this.set('ora_first');
        await this.wait(1.4);
        this.think('Uma vela acesa. Perto do santo ela não vem.', 4);
      }
    });
  }

  // ------------------------------------------------------------------ estado do mundo implícito nas flags
  applyWorld(): void {
    const g = this.g, lv = g.level, s = this.s;
    for (const o of lv.oratorios) lv.setCandle(o.id, this.f('ora_' + o.id));
    if (this.f('e3')) g.setDoor('n5_front', false, false, true);
    if (this.f('back_jam')) g.setDoor('venda_back', false, true, true);
    if (this.f('trinco')) g.setDoor('venda_front', false, true, true);
    if (this.f('posto_slam')) g.setDoor('posto_inner', false, false, true);
    const items = this.f('items');
    this.show('radio', !items); this.show('candles_pack', !items); this.show('miro_cells', !items);
    this.show('s3_tape', !g.inventory.has('s3_tape'));
    this.show('recorder', !this.f('backpack')); this.show('lucia_camera', !this.f('backpack'));
    this.show('lucia_flashlight', !this.f('lu_flash'));
    this.show('miro_notebook', this.f('miro_gone') && !this.f('s4_nb'));
    this.show('miro_thermos', true);
    this.show('pickup_posto', !this.f('c_posto'));
    this.show('pickup_s1', this.f('s1_done') && !this.f('c_s1'));
    this.show('s2_jar', !this.f('s2_jar'));
    this.show('pickup_s2', this.f('s2_jar') && !this.f('c_s2'));
    this.show('pickup_s4', !this.f('c_s4'));
    this.show('rattle', !this.f('memory'));
    this.show('lucia_phone', !this.f('phone'));
    this.show('e4_prints', this.f('e4'));
    for (const k of ['walkman', 'tapes', 'valadares_note']) this.show(k, true);
    const glass = this.prop('e14_glass');
    if (glass) {
      if (!s.glassHome) s.glassHome = glass.position.clone();
      glass.position.copy(this.f('e14') ? this.P('e14_glass_floor') : s.glassHome);
    }
    const ph = this.prop('family_photo');
    if (ph) {
      if (s.photoRot === null) s.photoRot = ph.rotation.y;
      ph.rotation.y = s.photoRot + (this.f('memory') ? Math.PI : 0);
    }
    this.show('e8_coat', !this.f('e8b'));
    this.show('e8_coat_floor', this.f('e8b'));
    this.show('miro_headlamp', !this.f('headlamp'));
    lv.setLight('miro_headlamp', this.f('miro_light') && !this.f('headlamp'));
    lv.setLight('tower_window', false);
    lv.setLight('abajur', false);
    lv.setLight('zila_lamparina', false);
    lv.setLight('guarita_lamp', true);
    // o alçapão do telhado de Zilá está aberto (na foto de quarta, fechado — S1)
    const hatch = this.prop('zila_roof_hatch')?.getObjectByName('open');
    if (hatch) hatch.visible = true;
    s.applyActors();
    // clima e luz
    s.flood(false);
    if (this.f('dawn')) { s.setSky('dawn'); g.setRain(0.22); g.lightningAuto = false; }
    else if (this.f('act3')) { s.setSky('storm'); g.setRain(0.85); g.lightningAuto = !this.f('fled'); }
    else { s.setSky('night'); g.setRain(0); g.lightningAuto = false; }
    if (this.f('act3') && !this.f('rescued') && !this.f('dawn')) s.atticBreathOn(true);
  }

  // ------------------------------------------------------------------ conteúdo opcional (lore, pilhas, eventos soltos)
  optionals(): void {
    const g = this.g, inv = g.inventory;
    // S3: fita no porta-luvas do carro da Lúcia
    if (!inv.has('s3_tape')) this.act('s3_tape', this.P('lucia_car_glovebox'), 'Abrir o porta-luvas', () => {
      inv.add('s3_tape');
      this.show('s3_tape', false);
      g.sfx('item_pickup', null, 0.6);
      this.think('Uma fita cassete. Na etiqueta, a letra da Lu: “Rádio Paraúna — arquivo — jul/94 — ZILÁ”.', 5);
    }, { reach: 2.2 });
    // binóculo do Miro
    if (!this.f('miro_gone')) this.act('bino', this.propPos('binoculars', 'binoculars', 0.03), 'Olhar pelo binóculo', async () => {
      this.s.busy++;
      await g.lookAt(this.P('rua_mid').add(V(0, 4, 0)), 1.0);
      this.think('Os telhados da Rua Direita. Uma telha fora do lugar na venda. Nada se mexe.', 4.5);
      this.s.busy--;
    }, { reach: 2.2 });
    // placa de risco
    this.act('sign', this.P('sign_risco').add(V(0, 1.3, 0)), 'Ler a placa', () => this.read(DOC.sign), { reach: 2.6 });
    // copa
    this.watch('copa', async () => {
      if (this.f('copa')) return;
      const w = this.P('copa_wall').add(V(0, 1.55, -1.5));
      await this.until(() => this.near('copa_wall', 6) && this.looking(w, 0.9, 7));
      this.set('copa');
      this.think('A tabela da Copa, pintada a cal. Preencheram até a semifinal. A final ficou em branco.', 5);
    });
    // pilhas opcionais (4) — posto, S1, S2, S4
    this.cell('c_posto', 'pickup_posto', this.propPos('pickup_posto', 'pickup_posto', 0.03));
    this.cell('c_s4', 'pickup_s4', this.propPos('pickup_s4', 'pickup_s4', 0.03), 'Pegar pilha', () => this.s4Check());
    if (this.f('s1_done')) this.cell('c_s1', 'pickup_s1', this.propPos('pickup_s1', 'pickup_s1', 0.03));
    if (this.f('s2_jar')) this.cell('c_s2', 'pickup_s2', this.propPos('pickup_s2', 'pickup_s2', 0.03));
    // S2: caixa de esmolas da capela
    if (!this.f('s2_jar')) this.act('s2', this.P('capela_almsbox'), 'Abrir a caixa de esmolas', async () => {
      this.set('s2_jar');
      this.show('s2_jar', false);
      g.sfx('metal_clank_far', this.P('capela_almsbox'), 0.5);
      await this.wait(0.5);
      await this.read(DOC.priest, 'hand');
      this.show('pickup_s2', true);
      this.cell('c_s2', 'pickup_s2', this.propPos('pickup_s2', 'pickup_s2', 0.03));
      this.think('Um vidro de conserva lacrado com cera. E uma pilha no fundo da caixa.', 4);
    }, { reach: 2.2 });
    // S4: a Brasília do Zé
    this.act('brasilia', this.P('brasilia').add(V(0, 1.1, 0)), 'Olhar a Brasília', () => {
      this.set('s4_car');
      this.think(this.f('s4_nb') ? '“ZÉ DO BREJO — FRETES.” O Zé pregou. O Miro segurou. O pai cortou as tábuas.' : '“ZÉ DO BREJO — FRETES.” Afundada até o eixo.', 5);
      this.s4Check();
    }, { reach: 3.2 });
    // S4: caderninho do Miro (depois que ele desce)
    if (this.f('miro_gone') && !this.f('s4_nb')) this.act('s4_nb', this.propPos('miro_notebook', 'miro_notebook', 0.03), 'Pegar o caderninho do Miro', async () => {
      this.set('s4_nb');
      this.show('miro_notebook', false);
      g.inventory.add('miro_notebook');
      await this.read(DOC.miroNotebook, 'hand');
      this.s4Check();
    }, { reach: 2.2 });
    // S1: as fotos da Lúcia (reenquadrar)
    if (this.f('s1_on') && !this.f('s1_done')) for (const i of [1, 2, 3]) {
      if (this.f('s1_' + i)) continue;
      this.watch('s1_' + i, async () => {
        const at = this.P('s1_photo' + i), look = this.P(`s1_photo${i}_look`);
        await this.until(() => this.near(at, 2.8) && this.looking(look, 0.982, 90) && !g.hud.overlayOpen);
        this.set('s1_' + i);
        g.sfx('camera_shutter', null, 0.55);
        await this.read(DOC.s1[i - 1], 'screen');
        if (this.f('s1_1') && this.f('s1_2') && this.f('s1_3')) {
          this.set('s1_done');
          this.show('pickup_s1', true);
          this.cell('c_s1', 'pickup_s1', this.propPos('pickup_s1', 'pickup_s1', 0.03));
          await this.wait(0.6);
          this.think('Uma pilha em cima da tábua. A Lu deixou de reserva.', 4);
        }
      });
    }
    // casa dos Valadares: mural, foto (E9), fitas extras no walkman
    if (!this.f('mural')) this.act('mural', this.P('valadares_mural').add(V(-0.75, 1.5, 0)), 'Ver o mural da Lu', async () => {
      this.set('mural');
      await this.read(DOC.mural);
      this.struckEarly();
    }, { reach: 2.3 });
    this.act('photo', this.propPos('family_photo', 'valadares_photo', 0), () => 'Olhar a foto', async () => {
      if (this.f('memory')) this.think('A foto está virada pra parede. Não fui eu.', 4);
      else await this.read(DOC.photo);
    }, { reach: 2.1, once: false });
    // walkman: depois da fita 1, a fita 2 do pai e (S3) a fita da Rádio Paraúna — um só ponto de uso, na ordem
    if (this.f('tape1') && !(this.f('tape2') && this.f('s3'))) {
      const wp = this.propPos('walkman', 'valadares_walkman', 0.05);
      let playing = false;
      const next = (): 'tape2' | 's3' | null => (!this.f('tape2') ? 'tape2' : inv.has('s3_tape') && !this.f('s3') ? 's3' : null);
      this.act('walkman', wp, () => {
        if (playing || this.s.busy > 0) return null;
        const n = next();
        return n === 'tape2' ? 'Ouvir a fita 2 do pai' : n === 's3' ? 'Ouvir a fita da Rádio Paraúna' : null;
      }, async () => {
        const n = next();
        if (!n || playing) return;
        playing = true; this.s.busy++;
        try {
          this.set(n);
          await this.tape(n === 'tape2' ? ['tape2'] : ['s3_reporter_1', 's3_zila_1', 's3_reporter_2', 's3_zila_2']);
          if (n === 's3') { await this.wait(0.8); this.think('“Eu fico com ele.” O João Batista. No cemitério velho.', 4.5); }
        } finally { playing = false; this.s.busy--; }
      }, { reach: 2.2, once: false });
    }
    // casa de Zilá, por fora
    this.act('notice', this.P('zila_door').add(V(0, 1.4, 0)), 'Ler o aviso', () => this.read(DOC.notice), { reach: 2.6 });
    this.act('crowbar', this.propPos('crowbar', 'zila_crowbar', 0.05), 'Olhar o pé de cabra', () => {
      this.think('Um pé de cabra no barro. As tábuas da janela não foram arrancadas de dentro pra fora. Foi de fora pra dentro. A Lu.', 5);
    }, { reach: 2.0 });
    this.act('jb', this.P('joao_batista').add(V(0, 0.8, 0)), 'Ler a lápide', () => this.read(DOC.jb), { reach: 2.4 });
    this.act('lu_flash', this.propPos('lucia_flashlight', 'tower_flashlight', 0.08), () => (this.f('lu_flash') ? null : 'Pegar a lanterna da Lu'), () => this.luciaFlashlight(), { reach: 2.0 });
    // eventos soltos que atravessam checkpoints
    this.e3watch();
    this.postoFalse();
    if (this.f('act2') && !this.f('e14')) { this.set('e14'); const gl = this.prop('e14_glass'); if (gl) gl.position.copy(this.P('e14_glass_floor')); }
  }

  s4Check(): void {
    if (this.f('s4') || !this.f('s4_nb') || !this.f('s4_car')) return;
    this.set('s4');
  }

  struckEarly(): void {
    if (!this.f('mural') || !this.f('tape1') || this.f('twist')) return;
    if (this.g.hud.notebook.some((e) => e.id === 'n0052')) return;
    this.g.note({ ...N0052_SCRIBBLE }, true);
  }

  async tape(ids: string[]): Promise<void> {
    const g = this.g;
    g.sfx('walkman_btn', null, 0.6);
    await this.wait(0.35);
    const hiss = g.sfx('tape_hiss', null, 0.22, { loop: true, fadeIn: 0.3 });
    try {
      for (const id of ids) { await this.line(id); await this.wait(0.35); }
    } finally { hiss.stop(0.4); }
    g.sfx('walkman_btn', null, 0.6);
  }

  luciaFlashlight(): void {
    if (this.f('lu_flash')) return;
    const g = this.g, lv = g.level;
    this.set('lu_flash');
    this.show('lucia_flashlight', false);
    g.sfx('item_pickup', null, 0.6);
    this.bg(async () => {
      this.s.busy++;
      await this.wait(0.7);
      g.sfx('flash_tap', null, 0.8);
      await this.wait(0.15);
      lv.setLight('tower_window', true, 0.3);
      await this.wait(0.22);
      lv.setLight('tower_window', false);
      await this.wait(0.8);
      this.think('Um clarão fraco. Quase sem pilha. Alguém ligou e desligou isso três vezes.', 4.6);
      await this.wait(4.8);
      this.think('A Lu não largaria a lanterna aqui.', 3.4);
      this.s.busy--;
    });
  }

  e3watch(): void {
    if (!this.f('e3a') || this.f('e3')) return;
    this.watch('e3', async () => {
      const d = this.P('e3_door');
      const t0 = Number(this.g.flags.e3t ?? 0);
      await this.until(() => this.g.playTime - t0 > 120 && this.dist(d) > 12 && !this.looking(d, 0.4, 90));
      this.set('e3');
      this.g.setDoor('n5_front', false, false, true);
    });
  }

  /** falso preparo 2 (posto, Ato 2): uma porta bate atrás. Vento. Nada. */
  postoFalse(): void {
    if (!this.f('act2') || this.f('posto_slam')) return;
    this.watch('posto', async () => {
      await this.until(() => this.near('pickup_posto', 2.6, 2) && this.g.zoneId === 'posto');
      await this.wait(1.6);
      this.set('posto_slam');
      const d = this.P('posto_inner_door');
      this.g.sfx('amb_wind_gust', d, 0.6);
      await this.wait(0.35);
      this.g.setDoor('posto_inner', false);
      this.g.sfx('door_slam', d.clone().add(V(0, 1.1, 0)), 0.9);
      this.g.fearTarget = 0.4;
      await this.wait(3);
      this.g.fearTarget = 0;
    });
  }

  drip(k: string): void { this.s.loop('drip:' + k, 'amb_drips', this.P(k).add(V(0, 2.2, 0)), 0.45, { refDistance: 1.4, bus: 'amb' }); }

  // ================================================================== segmentos
  async segment(name: CP, res: boolean): Promise<void> {
    const S: Record<CP, (res: boolean) => Promise<void>> = {
      prologue: (r) => this.prologue(r), a1_road: (r) => this.a1Road(r), a1_rua: (r) => this.a1Rua(r), a1_church: (r) => this.a1Church(r),
      a2_praca: (r) => this.a2Praca(r), a2_valadares: (r) => this.a2Valadares(r), a2_wake: (r) => this.a2Wake(r), a2_miro: (r) => this.a2Miro(r),
      a2_chase: (r) => this.a2Chase(r), a2_barro: (r) => this.a2Barro(r), a2_cemetery: (r) => this.a2Cemetery(r), a2_zila: (r) => this.a2Zila(r),
      a3_attic: (r) => this.a3Attic(r), a3_flee: (r) => this.a3Flee(r), climax: (r) => this.climax(r), aurora: (r) => this.aurora(r), epilogue: (r) => this.epilogue(r),
    };
    await S[name](res);
  }

  // ------------------------------------------------------------------ PRÓLOGO + guarita (P1)
  private async prologue(res: boolean): Promise<void> {
    const g = this.g;
    if (!this.f('pro_car')) { await this.carScene(); this.set('pro_car'); }
    else if (res) this.spawn('spawn', 'tower_window');
    g.setMusic(null);
    if (!this.f('n2251')) { this.set('n2251'); await this.wait(1.2); this.note('n2251'); }
    if (!this.f('talk')) {
      this.obj('A luz na torre', 'Falar com o vigia, na guarita.');
      this.hints(['O vigia. Na cadeira, do lado da guarita.', 'O Miro. Foi ele que ligou.']);
      await this.until(() => this.near('miro_chair', 4.2));
      this.s.busy++;
      await this.miroLine('g_miro_1'); await this.line('g_marta_1');
      await this.miroLine('g_miro_2'); await this.line('g_marta_2');
      await this.miroLine('g_miro_3');
      await this.wait(0.9);
      // incidente incitante: três piscadas na torre (soft-lock curto para a torre)
      const tw = this.P('tower_window');
      if (!this.looking(tw, 0.95, 400)) await g.lookAt(tw, 0.6);
      await this.wait(0.3);
      await this.towerFlashes(1);
      this.note('n2253');
      await this.wait(0.8);
      await this.line('g_marta_4');
      await this.miroLine('g_miro_5');
      await this.wait(0.5);
      await this.line('g_marta_3');
      await this.miroLine('g_miro_4');
      this.s.busy--;
      this.set('talk');
    }
    if (!this.f('items')) {
      this.obj('A luz na torre', 'Pegar o rádio, as velas e as pilhas na mesinha do Miro.');
      this.hints(['As coisas que o Miro separou. Na mesinha.', 'O rádio. Canal três.']);
      await this.use('items', this.P('guarita_table').add(V(0, 0.06, 0)), 'Pegar o rádio, as velas e as pilhas', { reach: 2.3 });
      this.giveItems();
    }
    if (!this.f('g6')) { this.set('g6'); await this.wait(0.8); await this.miroLine('g_miro_6'); }
    this.obj('A luz na torre', 'Descer pela estrada velha até a igreja.');
    this.hints(['A estrada velha desce da plataforma até o leito.', 'A torre. Lá embaixo.']);
    await this.until(() => this.near('road_top', 7));
  }

  private miroHead(): V3 {
    const s = this.prop('miro');
    const v = V();
    if (s) s.getWorldPosition(v); else v.copy(this.P('miro_chair'));
    return v.add(V(0, 1.15, 0));
  }
  private async miroLine(id: string): Promise<void> {
    if (this.dist('miro_chair') > 8) await this.until(() => this.dist('miro_chair') < 7.5);
    await this.line(id, { pos: () => this.miroHead() });
  }

  private giveItems(): void {
    const g = this.g, p = g.player;
    this.set('items');
    for (const k of ['radio', 'velas', 'fosforos']) g.inventory.add(k);
    for (const k of ['radio', 'candles_pack', 'miro_cells']) this.show(k, false);
    g.sfx('item_pickup', null, 0.7);
    p.addCell(); p.addCell();
    g.hud.showBattery(p.battery, p.spareCells);
    g.hud.toast('rádio · 8 velas · fósforos · 2 pilhas', 3.5);
  }

  /** carro à noite (≈ 75 s, pulável com Enter / interagir depois do 1º segundo) */
  private async carScene(): Promise<void> {
    const g = this.g, p = g.player;
    g.inputBlocked = true;
    p.setFrozen(true);
    g.rc.post.black.value = 1;
    const car = g.sfx('amb_car_interior', null, 0.75, { loop: true, fadeIn: 2.5, bus: 'amb' });
    let skip = false;
    const t0 = g.t;
    this.onTick(() => {
      if (g.t - t0 > 1 && (g.input.wasPressed('skip') || (g.input.wasPressed('interact') && !g.hud.overlayOpen))) skip = true;
      return skip;
    });
    const until = async (pred: () => boolean, secs = Infinity): Promise<void> => { await this.until(() => skip || pred(), secs); };
    if (!isTouch()) g.hud.toast('Enter — pular', 3);
    await until(() => false, 2.2);
    let lineDone = false, readDone = false;
    if (!skip) {
      g.sfx('phone_vibrate', null, 0.5);
      await until(() => false, 1.0);
    }
    if (!skip) {
      this.bg(async () => { await this.read(DOC.phonePrologue, 'screen'); readDone = true; });
      await until(() => false, 0.8);
      void this.g.line('pro_lucia_msg', { fx: 'phone' }).then(() => { lineDone = true; });
      await until(() => lineDone && readDone);
    }
    if (skip) {
      this.stopVoice();
      // fecha a tela do celular, se ainda aberta (Enter é a tecla de fechar do leitor e não faz nada no jogo)
      if (!readDone && g.hud.overlayOpen) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter' }));
      }
    }
    // ela vira o celular pra baixo
    g.sfx('cloth', null, 0.5);
    if (!skip) await until(() => false, 2.2);
    if (!skip) await Promise.race([g.hud.showCard('<div class="big">VAZANTE</div><div class="mono">Marta Valadares — Represa do Paraúna, MG<br>sábado, 19 de outubro de 2024 — 22h47</div>', 4.2), this.until(() => skip)]);
    this.alive();
    // o carro para; ela desce
    car.stop(2);
    g.sfx('door_open', null, 0.5);
    await this.wait(0.8);
    g.sfx('door_close', null, 0.5);
    this.spawn('spawn', 'tower_window');
    p.setFrozen(false);
    g.inputBlocked = false;
    await this.fadeBlack(0, 2.6);
  }

  // ------------------------------------------------------------------ ATO 1 — a descida (P1)
  private async a1Road(res: boolean): Promise<void> {
    const g = this.g;
    this.startPose(res, 'road_top', 'road_mid');
    g.setMusic('mus_explore', 6, 0.32);
    this.obj('A luz na torre', 'Descer pela estrada velha até a igreja.');
    this.hints(['A estrada desce até a Rua Direita. A torre fica no fim da rua.', 'No barro dá pra andar sem lanterna. A lua basta.']);
    if (!this.f('tut_ctrl')) {
      this.set('tut_ctrl');
      this.bg(async () => {
        await this.wait(3);
        this.think('Dá pra ver sem a lanterna. Melhor economizar.', 4);
        if (!isTouch()) g.hud.toast('F — lanterna   ·   Shift — correr   ·   C — agachar   ·   J — caderno', 6);
      });
    }
    // tutorial diegético de fôlego (seguro)
    if (!this.f('tut_breath')) this.watch('tut_breath', async () => {
      await this.until(() => this.near('ora_estrada', 10) || this.near('road_mid', 7));
      this.set('tut_breath');
      await this.line('bark_breath');
      g.hud.toast(isTouch() ? 'Fôlego: toque no botão para prender; toque de novo para soltar devagar' : 'Espaço (segurar) — prender o fôlego', 5);
    });
    if (!this.f('ora_ora_estrada')) this.watch('ora1', async () => {
      await this.until(() => this.near('ora_estrada', 6));
      if (!this.f('ora_ora_estrada')) this.think('Um santo de louça. “Pra santo, se achar algum.”', 4);
    });
    // rádio do Miro, Ato 1
    if (!this.f('r1')) this.watch('r1', async () => {
      await this.until(() => this.near('road_mid', 10) || this.dist('road_top') > 48);
      this.s.busy++;
      await this.radio('r1_miro_1'); await this.line('r1_marta_1');
      await this.radio('r1_miro_2'); await this.line('r1_marta_2');
      g.sfx('radio_static', null, 0.3);
      this.set('r1');
      this.s.busy--;
    });
    // falso preparo 1: os sapos param por 3 s. Nada.
    if (!this.f('frogs')) this.watch('frogs', async () => {
      await this.until(() => this.near('frogs_stop', 7));
      this.set('frogs');
      this.ambs().frogs?.setGain(0, 0.25);
      g.fearTarget = 0.18;
      await this.wait(3.2);
      this.ambs().frogs?.setGain(0.3, 2.5);
      g.fearTarget = 0;
    });
    // E6: o sino toca uma vez, de leve, com a jogadora longe
    if (!this.f('e6')) this.watch('e6', async () => {
      await this.until(() => this.near('road_bottom', 9) || this.near('paliteiro', 15));
      await this.wait(2.5);
      this.set('e6');
      const bell = this.prop('bell');
      if (bell) bell.userData.swing = 0.3;
      g.sfx('bell_toll_far', this.P('bell'), 0.7, { refDistance: 30 });
    });
    // as fitas laranja (P2)
    await this.until(() => this.near('tape_1', 6) || this.near('tape_2', 6) || this.near('road_bottom', 7) || this.near('rua_east', 9));
    if (!this.f('n2320')) { this.set('n2320'); this.note('n2320'); }
    this.obj('As fitas laranja', 'Seguir as fitas da Lu, poste por poste, até a base dela.');
    await this.until(() => this.near('rua_east', 8) || this.near('tape_3', 5) || this.near('rua_mid', 12));
  }

  // ------------------------------------------------------------------ ATO 1 — Rua Direita e a venda (P2)
  private async a1Rua(res: boolean): Promise<void> {
    const g = this.g;
    this.startPose(res, 'rua_east', 'rua_mid');
    // quem volta (oratório da praça/da rua aceso) já com a mochila não precisa voltar à venda: antes o roteiro esperava
    // a jogadora entrar na venda de novo enquanto o objetivo mandava ir à torre — nada acontecia na igreja
    const had = this.f('backpack');
    g.setMusic(had ? null : 'mus_explore', 5, 0.28);
    if (!had) {
      this.obj('As fitas laranja', 'Seguir as fitas da Lu, poste por poste, até a base dela.');
      this.hints(['As fitas laranja nos postes. A Lu marca tudo.', 'A última fita é na venda do Seu Tonho. A da tabela da Copa.']);
    }
    // E1: passos mancos em cima de uma casa da rua
    if (!this.f('e1')) this.watch('e1', async () => {
      await this.until(() => this.near('e1_trigger', 5));
      this.set('e1');
      const r = this.P('e1_roof');
      g.fearTarget = 0.25;
      await this.limp(r.clone().add(V(-4.5, 0, 0.3)), r.clone().add(V(3.5, 0, -0.2)), 9, 'cr_step_roof', 0.85);
      g.sfx('tile_slide', r.clone().add(V(3.5, 0, 0)), 0.55);
      g.fearTarget = 0;
    });
    // E2: o poste range e a fiação balança sem vento
    if (!this.f('e2a')) this.watch('e2', async () => {
      await this.until(() => this.near('e2_pole', 6));
      this.set('e2a');
      g.sfx('pole_creak', this.P('e2_pole').add(V(0, 6, 0)), 0.8, { refDistance: 4 });
      const w = this.prop('e2_wire');
      if (w) w.userData.sway = 1;
      await this.wait(1.2);
      g.sfx('pole_creak', this.P('e2_wire_mid'), 0.5, { refDistance: 4 });
    });
    // E3: a porta da casa_n5 (aberta agora) — fecha sozinha uns minutos depois
    if (!this.f('e3a')) this.watch('e3a', async () => {
      await this.until(() => this.near('e3_door', 4));
      this.set('e3a'); this.set('e3t', g.playTime);
      this.e3watch();
    });
    // a venda
    if (!had) {
      await this.until(() => this.near('venda_inside', 2.4) || this.near('venda_backpack', 3) || (g.zoneId === 'venda'));
      g.setMusic(null, 4);
      if (!this.f('venda_in')) {
        this.set('venda_in');
        this.s.busy++;
        await this.wait(0.6);
        await this.line('bark_lucia_call');
        await this.wait(1.6);
        this.s.busy--;
      }
      this.obj('As fitas laranja', 'A base da Lu. Procurar as coisas dela.');
      this.hints(['A mochila dela. No canto do colchonete.', 'O canto da Lu, perto da janela da frente.']);
    }
    this.drip('e7_drip_venda');
    if (!this.f('n2340')) this.watch('n2340', async () => {
      const pr = this.P('venda_prints');
      await this.until(() => g.zoneId === 'venda' && this.looking(pr, 0.86, 7), 30);
      if (this.f('n2340')) return;
      this.set('n2340');
      g.sfx('beam_creak', pr, 0.3);
      this.note('n2340');
    });
    if (!this.f('vnote')) this.act('vnote', this.propPos('venda_note', 'venda_note', 0.02), 'Ler o bilhete', async () => { this.set('vnote'); await this.read(DOC.vendaNote, 'hand'); }, { reach: 2.1 });
    if (!this.f('backpack')) {
      await this.use('backpack', this.propPos('lucia_backpack', 'venda_backpack', 0.28), 'Abrir a mochila da Lu', { reach: 2.3 });
      this.set('backpack');
      g.sfx('cloth', null, 0.6);
      g.inventory.add('gravador'); g.inventory.add('camera');
      this.show('recorder', false); this.show('lucia_camera', false);
      g.player.addCell();
      g.hud.showBattery(g.player.battery, g.player.spareCells);
      g.hud.toast('gravador · câmera · 1 pilha', 3);
      if (!this.f('n2340')) { this.set('n2340'); this.note('n2340', false); }
      await this.breathTutorial();
      // primeira nota de voz
      await this.wait(1.0);
      g.sfx('walkman_btn', null, 0.5);
      await this.wait(0.35);
      this.s.busy++;
      await this.line('rec_1632');
      this.s.busy--;
      await this.wait(0.8);
      await this.read(DOC.camera, 'screen');
      this.note('s1');
      this.set('s1_on');
      this.optionals();
    }
    // E4: as pegadas continuam no depósito
    if (!this.f('e4')) this.watch('e4', async () => {
      const q = this.P('e4_prints');
      await this.until(() => !this.looking(q, 0.3, 40) && this.dist('venda_deposito') > 3);
      this.set('e4');
      this.show('e4_prints', true);
    });
    this.obj('Três piscadas', 'A torre da igreja. No fim da rua, depois da praça.');
    this.hints(['A torre. No fim da Rua Direita, na praça.', 'A igreja fica a oeste. Seguir a rua.']);
    await this.until(() => !g.indoor && this.dist('venda') > 4);
    if (!this.f('rec2')) {
      this.set('rec2');
      this.bg(async () => {
        await this.wait(2.5);
        this.s.busy++;
        g.sfx('walkman_btn', null, 0.5);
        await this.wait(0.3);
        await this.line('rec_1750');
        this.s.busy--;
      });
    }
    if (!this.f('flash2')) {
      this.set('flash2');
      this.bg(async () => { await this.wait(12); await this.towerFlashes(0.7); });
    }
    await this.until(() => this.near('igreja_door', 4) || g.zoneId === 'church' || g.zoneId === 'tower');
  }

  /** SCARE §3.0 — tutorial seguro de fôlego (Ato 1, IA roteirizada: nada pode pegar a jogadora) */
  private async breathTutorial(): Promise<void> {
    const g = this.g, p = g.player;
    this.s.busy++;
    const ceilY = this.P('venda_prints').y + 0.12;
    const above = (): V3 => { const q = p.pos; return V(q.x, ceilY, q.z); };
    await this.wait(1.1);
    g.fearTarget = 0.35;
    const a = above().add(V(-4.0, 0, -2.6));
    await this.limp(a, above(), 7, 'cr_step_ceiling', 0.8);
    const br = g.sfx('cr_breath', above(), 0.5, { loop: true, fadeIn: 0.8, refDistance: 1.6 });
    this.note('n2341');
    g.hud.toast(isTouch() ? 'botão de fôlego — prender' : 'segure Espaço — prender o fôlego', 4);
    await this.until(() => p.holding, 2.6);
    if (p.holding) {
      const t0 = g.t;
      await this.until(() => !p.holding || g.t - t0 > 4);
    } else {
      await this.wait(1.4);
      br.setGain(0, 0.06); // a respiração dela para por 1 s: poderia ter dado errado
      await this.wait(1.1);
      br.setGain(0.5, 0.3);
      await this.wait(0.5);
    }
    br.stop(0.9);
    const h = above();
    await this.limp(h, h.clone().add(V(3.4, 0, -3.0)), 6, 'cr_step_ceiling', 0.65);
    g.fearTarget = 0;
    this.s.busy--;
  }

  // ------------------------------------------------------------------ ATO 1 — igreja, torre, Susto 1 (P3)
  private async a1Church(res: boolean): Promise<void> {
    const g = this.g, p = g.player;
    this.startPose(res, 'igreja_door', 'igreja_nave');
    g.setMusic(null, 4);
    this.obj('Três piscadas', 'Subir a torre da igreja.');
    this.hints(['A escada da torre. No fundo da nave, do lado da porta.', 'Lá em cima. A janela que dá pra rua.']);
    if (!this.f('saint')) this.watch('saint', async () => {
      await this.until(() => this.near('church_altar', 6) && this.looking(this.P('church_saint'), 0.9, 8));
      this.set('saint');
      this.think('Nossa Senhora. Sem rosto. O esmalte saiu todo.', 4);
    });
    if (this.f('susto1')) return;
    // preparo: os sinos rangem… e param; o vento cai; a lanterna dá uma piscada
    await this.until(() => this.near('tower_stair_base', 2.6) || g.zoneId === 'tower');
    let creak = true;
    this.bg(async () => {
      while (creak) { g.sfx('bell_creak', this.P('bell'), 0.45, { refDistance: 3 }); await this.wait(rand(2.6, 4.2)); }
    });
    await this.until(() => this.near('tower_mid', 2.2, 2.6) || this.near('tower_top', 3, 2.2));
    creak = false;
    this.ambs().wind?.setGain(0.03, 2);
    await this.wait(1.2);
    if (p.lightOn && !p.dead) { g.sfx('flash_flicker', null, 0.5); p.lightOn = false; await this.wait(0.3); p.lightOn = true; }
    this.obj('Três piscadas', 'A janela leste, lá em cima.');
    await this.until(() => this.near('tower_window', 1.5, 3.2));
    await this.susto1();
    this.set('susto1');
  }

  /** Susto 1 — "A silhueta" (revelação à distância; ela não alcança a torre) */
  private async susto1(): Promise<void> {
    const g = this.g, c = g.creature, p = g.player;
    this.s.busy++;
    const ridge = this.P('susto1_ridge'), w = this.P('susto1_ridge_w'), back = this.P('susto1_back'), win = this.P('tower_window');
    c.vanishOnLight = false;
    c.place(ridge, 'crouch', w);
    g.audio.duck(0.04, 0.25); // silêncio total
    await g.lookAt(ridge.clone().add(V(0, 0.3, 0)), 0.6);
    await this.wait(0.8);
    g.sfx('tile_slide', ridge, 0.9, { refDistance: 12 });
    const lit = p.lightOn && !p.dead;
    if (lit) {
      await this.wait(0.5);
      // vira de costas para a torre e arqueia: está olhando
      const away = ridge.clone().multiplyScalar(2).sub(win);
      away.y = ridge.y;
      c.place(ridge, 'crouch', away);
      c.playSound('cr_bones', 0.9);
      g.fearTarget = 0.6;
      await this.wait(1.0);
      g.sfx('sting', null, 0.85);
      g.audio.duck(1, 0.4);
      g.setMusic('mus_tension', 0.5, 0.55);
      this.bg(async () => { await this.wait(0.7); await this.radio('s1_miro_lit'); });
      // pela cumeeira, depressa e manca, na direção da igreja — e some atrás dos telhados
      const mid = this.P('st_ridge_mid'), gone = this.P('st_n1_back');
      if (await this.cMove([mid, w], 2.9, 'crouch')) await this.cMove([gone], 1.6, 'crouch');
      c.hide();
      await this.wait(4.5);
    } else {
      await this.wait(1.5);
      c.playSound('cr_breath_hitch', 0.5);
      await this.cMove([back], 1.0, 'crouch');
      c.hide();
      g.audio.duck(1, 1.2);
      g.setMusic('mus_tension', 3, 0.42);
      g.fearTarget = 0.4;
      await this.radio('s1_miro_dark');
    }
    c.vanishOnLight = true;
    g.audio.duck(1, 1);
    g.fearTarget = 0.15;
    this.s.busy--;
  }

  // ------------------------------------------------------------------ ATO 2 — respiro: o oratório da praça (regra 5)
  private async a2Praca(res: boolean): Promise<void> {
    const g = this.g;
    this.startPose(res, 'tower_top', 'tower_mid');
    this.set('act2');
    this.postoFalse();
    g.creature.vanishOnLight = true;
    if (!this.f('r_ora')) {
      this.obj('Três piscadas', 'Descer da torre.');
      await this.until(() => this.near('tower_stair_base', 3, 2) || this.dist('tower_top') > 7 || this.P('tower_top').y - g.player.pos.y > 6);
      this.ambs().wind?.setGain(g.indoor ? 0.18 : 0.45, 3);
      await this.radio('a2_miro_oratorio');
      this.set('r_ora');
    }
    g.setMusic(null, 8);
    if (!this.f('rule5')) {
      this.obj('Três piscadas', 'Acender a vela no oratório da praça.');
      this.hints(['O oratório da praça. Na frente da igreja.', 'Acender a vela. O Miro deu os fósforos.']);
      if (!this.f('ora_ora_praca')) await this.until(() => this.f('ora_ora_praca'));
      else await this.until(() => this.near('ora_praca', 7));
      await this.wait(2.5);
      await this.rule5();
      this.set('rule5');
      this.note('n0005');
      await this.wait(7);
      this.s.busy++;
      await this.radio('a2_miro_shame');
      this.s.busy--;
    }
    this.obj('A casa da rua de cima', 'Ir à casa onde a gente morava. A rua de cima sai da praça, morro acima.');
    this.hints(['A rua de cima sai da praça e sobe o morro.', 'A nossa casa. A última, lá no alto.']);
    await this.until(() => this.near('valadares_door', 3.2) || g.zoneId === 'valadares');
  }

  /** Regra 5: ela chega à beira de um telhado, vê a vela acesa e recua. */
  private async rule5(): Promise<void> {
    const g = this.g, c = g.creature;
    this.s.busy++;
    const edge = this.P('praca_roof_edge'), pr = this.P('praca');
    const dir = edge.clone().sub(pr).setY(0).normalize();
    const back = edge.clone().addScaledVector(dir, 3.5);
    c.place(back, 'crouch', edge);
    g.sfx('tile_slide', back, 0.7, { refDistance: 8 });
    await this.until(() => this.looking(edge, 0.78, 60), 7);
    if (await this.cMove([edge], 1.1, 'crouch')) {
      c.playSound('cr_breath_hitch', 0.8);
      g.fearTarget = 0.45;
      await this.wait(2.2);
      c.playSound('cr_terco', 0.6);
      await this.cMove([back], 1.3, 'crouch');
    }
    c.hide();
    g.fearTarget = 0;
    this.s.busy--;
  }

  // ------------------------------------------------------------------ ATO 2 — casa dos Valadares (P4) e a memória (Susto 2)
  private async a2Valadares(res: boolean): Promise<void> {
    const g = this.g;
    this.startPose(res, 'valadares_door', 'valadares_hall');
    g.setMusic(null, 4);
    this.obj('A casa da rua de cima', 'Ver o que a Lu deixou aqui.');
    this.hints(['O quarto. O meu e do Davi.', 'A Lu deixou alguma coisa em cima da minha cama.']);
    this.drip('e7_drip_valadares');
    if (!this.f('tape1')) {
      await this.use('tape1', this.propPos('walkman', 'valadares_walkman', 0.05), 'Ler o bilhete e ouvir a fita', { reach: 2.2 });
      this.show('valadares_note', false);
      await this.read(DOC.valNote, 'hand');
      this.show('valadares_note', true);
      this.s.busy++;
      await this.tape(['tape1']);
      this.s.busy--;
      this.set('tape1');
      await this.wait(0.8);
      this.note('n0040');
      this.struckEarly();
      this.optionals();
    }
    // E10: o berço range e balança 1 cm, uma vez
    if (!this.f('e10')) this.watch('e10', async () => {
      await this.until(() => this.near('valadares_crib', 2.6, 2));
      this.set('e10');
      const cr = this.prop('crib');
      if (cr) cr.userData.rock = 1;
      g.sfx('crib_creak', this.P('valadares_crib').add(V(0, 0.6, 0)), 0.55);
    });
    if (this.f('memory')) return;
    this.obj('A casa da rua de cima', 'O quarto. Debaixo da cama.');
    this.hints(['Tem alguma coisa debaixo da cama.', 'O chocalho do Davi. Debaixo da minha cama.']);
    this.bg(async () => { await this.wait(16); if (!this.f('memory') && this.s.busy === 0) this.think('Tem alguma coisa debaixo da cama.', 3.5); });
    const rattle = this.P('valadares_rattle'), edge = this.P('valadares_bed');
    const rp = rattle.clone().lerp(edge, 0.7);
    rp.y = rattle.y + 0.12;
    await this.use('rattle', rp, 'Pegar o chocalho', { reach: 2.4 });
    await this.memory();
    this.set('memory');
  }

  /** Susto 2 — "Paralisia, 1994" (impotência; não há falha possível) */
  private async memory(): Promise<void> {
    const g = this.g, p = g.player, c = g.creature, post = g.rc.post, s = this.s;
    s.busy++;
    this.show('rattle', false);
    g.sfx('cloth', null, 0.5);
    g.setMusic(null, 1.5);
    g.hud.toast('00:00', 2.6);
    await this.wait(1.5);
    g.sfx('sting_memory', null, 0.8);
    await this.fadeBlack(1, 1.4);
    // ---- 1994: o mesmo quarto, seco, abajur aceso, deitada de barriga pra cima
    const pillow = this.P('valadares_bed_pillow');
    const dir = this.P('valadares_walkman').sub(pillow).setY(0).normalize();
    for (const k of ['walkman', 'tapes', 'valadares_note']) this.show(k, false);
    p.setLight(false); p.hasFlashlight = false; p.hands.visible = false;
    p.moveScale = 0; p.canRun = false;
    const eye = pillow.clone().add(V(0, 0.16, 0));
    const yaw0 = yawTo(eye, eye.clone().add(dir));
    p.lookYaw = yaw0; p.lookPitch = 1.2;
    s.setEye(eye);
    s.clamp = { yaw: yaw0, pitch: 1.05, r: 0.44 }; // só a câmera, ±25°
    post.tint.value.setRGB(1.2, 0.98, 0.76);
    g.level.setLight('abajur', true, 1.1);
    post.blur.value = 0.22;
    g.fearTarget = 0.35;
    const am = g.sfx('radio_static', this.P('valadares_kitchen').add(V(0, 1, 0)), 0.07, { loop: true, lowpass: 1600, fadeIn: 2 });
    g.setMusic('mus_memory', 4, 0.45);
    await this.fadeBlack(0, 2.4);
    await this.wait(5.5); // o berço em silêncio: nenhum som de bebê
    // ---- o peso desce
    g.fearTarget = 0.95;
    this.tween((v) => { post.blur.value = v; }, 0.22, 0.55, 3);
    const hb = g.sfx('heartbeat', null, 0.55, { loop: true, fadeIn: 1.5 });
    g.vibrate([30, 60, 30], 0.4);
    await this.wait(3.2);
    const kneel = pillow.clone().addScaledVector(dir, 0.62);
    kneel.y = pillow.y - 0.06;
    c.vanishOnLight = false;
    c.place(kneel, 'crouch', pillow);
    c.playSound('cr_hair', 0.6);
    await this.wait(4.2);
    // ---- a câmera desce devagar até os ombros… corte antes da cabeça
    s.clamp = null;
    void g.lookAt(kneel.clone().add(V(0, 0.5, 0)), 3.2).catch(() => { /* reinício */ });
    await this.wait(2.1);
    post.black.value = 1;
    hb.stop(0.05); am.stop(0.05);
    g.setMusic(null, 0.1);
    c.hide();
    c.vanishOnLight = true;
    await this.wait(2.4);
    // ---- presente: o quarto molhado
    s.setEye(null);
    post.tint.value.setRGB(1, 1, 1);
    post.blur.value = 0;
    g.level.setLight('abajur', false);
    for (const k of ['walkman', 'tapes', 'valadares_note']) this.show(k, true);
    p.hands.visible = true; p.hasFlashlight = true;
    p.moveScale = 1; p.canRun = true;
    this.spawn('valadares_room', 'valadares_hall');
    this.set('memory');
    const ph = this.prop('family_photo');
    if (ph && s.photoRot !== null) ph.rotation.y = s.photoRot + Math.PI; // E9: virada pra parede
    g.fearTarget = 0.3;
    await this.fadeBlack(0, 2.6);
    g.fearTarget = 0.1;
    s.busy--;
  }

  // ------------------------------------------------------------------ ATO 2 — acordar; o rádio; o caminho (P5)
  private async a2Wake(res: boolean): Promise<void> {
    const g = this.g;
    this.startPose(res, 'valadares_room', 'valadares_hall');
    this.postoFalse();
    if (!this.f('e14')) { this.set('e14'); const gl = this.prop('e14_glass'); if (gl) gl.position.copy(this.P('e14_glass_floor')); }
    this.obj('A casa da rua de cima', 'Sair dali.');
    this.hints(['A porta da frente. Pelo corredor.', 'Sair da casa.']);
    // E11b: de dentro do forro, acima
    if (!this.f('e11b')) {
      this.set('e11b');
      await this.wait(2.6);
      this.s.busy++;
      await this.line('whisper_1', { pos: this.P('e11b_ceiling') });
      g.fearTarget = 0.35;
      this.s.busy--;
      await this.wait(3);
      g.fearTarget = 0.1;
    }
    // E8: o casaco no cabide parece alguém
    if (!this.f('e8a')) this.watch('e8a', async () => {
      await this.until(() => this.near('e8_coat', 3.4, 2) && this.looking(this.P('e8_coat').add(V(0, 1.4, -0.4)), 0.75, 5));
      this.set('e8a');
      g.fearTarget = 0.3;
      g.sfx('floor_creak', this.P('valadares_hall'), 0.35);
      await this.wait(2.5);
      g.fearTarget = 0.05;
    });
    // "Tô descendo, moça." → estática → E11a, de cima
    if (!this.f('descendo')) {
      await this.until(() => !g.indoor || g.zoneId !== 'valadares', 45);
      this.s.busy++;
      await this.radio('a2_miro_descendo');
      this.set('descendo'); this.set('miro_gone');
      this.s.applyActors();
      this.optionals();
      const st = g.sfx('radio_static', null, 0.3, { loop: true, fadeIn: 0.2 });
      await this.wait(2.2);
      await this.line('whisper_1', { pos: () => g.player.headPos.add(V(0, 2.4, 0.3)) });
      await this.wait(0.7);
      st.stop(0.3);
      g.sfx('radio_click', null, 0.5);
      await this.wait(2.0);
      await this.line('a2_marta_miro');
      await this.wait(1.2);
      g.sfx('radio_squelch', null, 0.3);
      this.s.busy--;
    }
    // E8, 2ª passagem: o cabide vazio, o casaco no chão, molhado
    if (this.f('e8a') && !this.f('e8b')) this.watch('e8b', async () => {
      await this.until(() => !this.looking(this.P('e8_coat'), 0.2, 40));
      this.set('e8b');
      this.show('e8_coat', false); this.show('e8_coat_floor', true);
    });
    if (!this.f('miro_light')) {
      await this.wait(12);
      this.set('miro_light');
      g.level.setLight('miro_headlamp', true);
      this.note('n0130');
    }
    // E2 (Ato 2): de relance, alguma coisa pendurada na fiação, atravessando a rua
    if (!this.f('e2b')) this.watch('e2b', async () => {
      const mid = this.P('e2_wire_mid'), pole = this.P('e2_pole');
      await this.until(() => this.f('trinco') || (!g.indoor && this.s.busy === 0 && !g.hud.overlayOpen && this.dist(mid) > 9 && this.dist(mid) < 38 && this.looking(mid, 0.94, 40)));
      if (this.f('trinco')) return;
      this.set('e2b');
      const c = g.creature;
      const dir = mid.clone().sub(pole).setY(0);
      if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0);
      dir.normalize();
      c.place(mid.clone().addScaledVector(dir, -1.4), 'hang', mid.clone().addScaledVector(dir, 5));
      const w = this.prop('e2_wire');
      if (w) w.userData.sway = 1;
      c.playSound('cr_wire', 0.8);
      g.sfx('pole_creak', pole.clone().add(V(0, 6, 0)), 0.6, { refDistance: 5 });
      g.fearTarget = 0.3;
      await Promise.race([c.moveTo([mid.clone().addScaledVector(dir, 2.4)], 1.7, 'hang'), this.wait(2.2)]);
      this.alive();
      c.hide();
      await this.wait(2.5);
      g.fearTarget = 0.1;
    });
    this.obj('Miro', 'Seguir a luz do Miro. Nos fundos da venda, lá embaixo.');
    this.hints(['A luz do Miro. Atrás da venda.', 'O trilho dos fundos desce da rua de cima até a venda.']);
    g.setMusic('mus_tension', 8, 0.28);
    // E5: o rádio liga sozinho — a última transmissão do Miro
    if (!this.f('e5')) this.watch('e5', async () => {
      await this.until(() => this.near('e5_trigger', 5) || (this.dist('miro_headlamp') < 20 && this.dist('valadares_door') > 15));
      this.set('e5');
      this.s.busy++;
      g.sfx('radio_click', null, 0.6);
      await this.wait(0.4);
      const st = g.sfx('radio_static', null, 0.2, { loop: true, fadeIn: 0.2 });
      g.fearTarget = 0.35;
      await this.line('a2_miro_last');
      st.stop(0.04);
      g.sfx('radio_click', null, 0.6);
      this.s.busy--;
      await this.wait(4);
      g.fearTarget = 0.12;
    });
    // E13: um cachorro da margem uiva — e para no meio
    if (!this.f('e13')) this.watch('e13', async () => {
      await this.until(() => this.f('e5'));
      await this.wait(22);
      this.set('e13');
      const d = g.sfx('dog_far', this.P('e13_dog'), 0.75, { refDistance: 30 });
      await this.wait(1.7);
      d.stop(0.06);
    });
    // 18h40: passando pelo posto
    if (!this.f('rec3')) this.watch('rec3', async () => {
      await this.until(() => this.near('posto', 11) && this.s.busy === 0);
      this.set('rec3');
      this.s.busy++;
      g.sfx('walkman_btn', null, 0.5);
      await this.wait(0.3);
      await this.line('rec_1840');
      this.s.busy--;
    });
    await this.until(() => this.near('miro_headlamp', 3.6) || this.near('venda_back_door', 2.2));
  }

  // ------------------------------------------------------------------ ATO 2 — o quartinho (falso preparo 3) e o Susto 3
  private async a2Miro(res: boolean): Promise<void> {
    const g = this.g;
    this.startPose(res, 'venda_back_out', 'venda_back_door');
    if (!this.f('trinco')) {
      g.setDoor('venda_front', true, false, res);
      if (!this.f('back_jam')) g.setDoor('venda_back', true, false, res);
    }
    g.setMusic('mus_tension', 4, 0.3);
    this.obj('Miro', 'Entrar na venda pelos fundos.');
    this.hints(['A porta dos fundos da venda.', 'O quartinho dos fundos. O Miro.']);
    this.drip('e7_drip_venda');
    if (!this.f('headlamp')) this.act('headlamp', this.propPos('miro_headlamp', 'miro_headlamp', 0.08), 'Pegar a lanterna de cabeça do Miro', () => {
      this.set('headlamp');
      this.show('miro_headlamp', false);
      g.level.setLight('miro_headlamp', false);
      g.sfx('item_pickup', null, 0.5);
      this.think('Ainda acesa. Ele deixou cair e não voltou pra pegar.', 4);
    }, { reach: 2.0 });
    // a porta dos fundos emperra atrás dela
    if (!this.f('back_jam')) this.watch('back_jam', async () => {
      await this.until(() => g.zoneId === 'venda' && this.dist('venda_back_door') > 1.7 && this.dist('venda_back_door') < 6);
      await this.wait(0.6);
      this.set('back_jam');
      const d = this.P('venda_back_door').add(V(0, 1.1, 0));
      g.setDoor('venda_back', false, true);
      g.sfx('door_close', d, 0.55);
      await this.wait(0.6);
      g.sfx('latch', d, 0.5);
    });
    if (!this.f('fp3')) {
      this.obj('Miro', 'O quartinho dos fundos.');
      await this.until(() => this.near('miro_body', 2.8, 2));
      await this.falsePrep3();
      this.set('fp3');
    }
    this.obj('Miro', 'Sair dali.');
    this.hints(['A porta da frente dá pra rua.', 'Sair da venda.']);
    if (!this.f('trinco')) {
      await this.until(() => {
        const d = this.dist('venda_front_door');
        // a porta da rua à vista — ou a jogadora indo direto para a janela quebrada (não pode escapar do susto)
        return g.zoneId === 'venda' && this.dist('miro_body') > 3.0 && ((d < 6.6 && d > 2.0) || this.near('venda_window', 2.6, 2));
      });
      await this.susto3();
    }
  }

  /** falso preparo 3: tudo prepara um susto. Nada acontece. A música cai. */
  private async falsePrep3(): Promise<void> {
    const g = this.g;
    this.s.busy++;
    const body = this.P('miro_body');
    g.setMusic('mus_tension', 2, 0.75);
    g.fearTarget = 0.45;
    const hb = g.sfx('heartbeat', null, 0.3, { loop: true, fadeIn: 3 });
    await this.wait(2.0);
    this.think('Seu Miro. Olhos abertos. A mão no peito.', 4);
    await this.wait(2.5);
    g.sfx('beam_creak', body.clone().add(V(0, 2.6, 0)), 0.55);
    await this.wait(2.6);
    g.sfx('floor_creak', this.P('venda_quartinho'), 0.45);
    g.fearTarget = 0.62;
    await this.wait(3.2);
    g.sfx('beam_creak', body.clone().add(V(-1.2, 2.6, 0.6)), 0.7);
    await this.wait(2.6);
    g.setMusic(null, 2.5);
    hb.stop(3);
    g.fearTarget = 0.12;
    await this.wait(2.5);
    this.think('A garrafa derramada. O remédio de pressão aberto no chão. Passou mal e deitou.', 5);
    this.s.busy--;
  }

  /** Susto 3 — "O trinco" (o susto que vem depois) */
  private async susto3(): Promise<void> {
    const g = this.g, c = g.creature;
    this.s.busy++;
    const door = this.P('venda_front_door'), hatch = this.P('venda_hatch');
    g.fearTarget = 0.4;
    c.vanishOnLight = false;
    c.place(hatch.clone().add(V(0, 0.1, 0)), 'ceiling', door);
    // dedos compridos empurram a folha até fechar e baixam o trinco
    g.setDoor('venda_front', false, true);
    g.sfx('door_close', door.clone().add(V(0, 1.1, 0)), 0.7);
    this.set('trinco');
    await this.wait(0.9);
    g.sfx('latch', door.clone().add(V(0, 1.2, 0)), 0.9);
    await this.wait(0.55);
    c.playSound('cr_terco', 0.8);
    await this.wait(0.6);
    c.playSound('cr_breath', 0.9);
    g.fearTarget = 0.75;
    // se olhar pra cima: o cabelo pendendo do forro, a boca aberta atrás
    await this.until(() => this.looking(hatch, 0.8, 9), 3.6);
    g.sfx('sting', null, 0.9);
    c.playSound('cr_hair', 0.9);
    await this.wait(0.8);
    c.playSound('cr_bones', 0.9);
    c.vanishOnLight = true;
    this.s.busy--;
  }

  // ------------------------------------------------------------------ ATO 2 — 1ª perseguição (IA sistêmica ligada)
  private async a2Chase(res: boolean): Promise<void> {
    const g = this.g, c = g.creature;
    if (this.f('chase_done')) { this.startPose(res, 'venda_window_out', 'ora_barro'); return; }
    const ora = g.flags.spawnAt;
    if (res && !(typeof ora === 'string' && ora)) this.spawn('venda_counter', 'venda_front_door');
    else this.startPose(res, 'venda_counter', 'venda_front_door');
    this.armCatch();
    this.obj('Corre', 'O armário. Ou a janela quebrada, pro barro.');
    this.hints(['A janela quebrada, do lado leste. Dá pro barro.', 'No barro ela não vem.']);
    if (res) await this.wait(1.5); // 1,5 s de vantagem
    c.huntFrom(this.P('venda_hatch'), true);
    this.watch('hide_tut', async () => {
      await this.until(() => !!g.hidden);
      this.think('Não respira.', 3);
      this.note('n2341');
      g.hud.toast(isTouch() ? 'botão de fôlego' : 'segure Espaço', 3);
    });
    this.watch('window_hint', async () => {
      await this.until(() => g.zoneId === 'venda' && !g.hidden && c.state !== 'perseguicao' && c.state !== 'espreita', 120);
      await this.wait(20);
      if (g.zoneId === 'venda' && !this.f('chase_done')) this.think('A janela. Sai pela janela.', 3.5);
    });
    await this.until(() => !g.indoor && g.zoneId !== 'venda' && c.state !== 'perseguicao' && c.state !== 'espreita' && this.dist('venda_window') > 4.5);
    this.set('chase_done');
    await this.wait(1.8);
    this.s.busy++;
    await this.line('bark_breath');
    this.s.busy--;
  }

  // ------------------------------------------------------------------ ATO 2 — respiro no barro (P6)
  private async a2Barro(res: boolean): Promise<void> {
    const g = this.g, c = g.creature;
    this.startPose(res, 'venda_window_out', 'ora_barro');
    this.armCatch();
    c.setSystemic(true, { aggression: 0.45 });
    this.bg(async () => { await this.wait(8); g.setMusic('mus_explore', 8, 0.24); });
    this.obj('A cova marcada', 'Achar a cova que a Lu marcou, no cemitério velho.');
    this.hints(['O cemitério velho. Descendo da praça, pro sul.', 'No mural: “Marquei a cova do lado.”', 'Pelo barro. No barro ela não vem.']);
    if (!this.f('ora_ora_barro')) this.watch('ora_barro', async () => {
      await this.until(() => this.near('ora_barro', 7));
      if (!this.f('ora_ora_barro')) this.think('Outro santo. Acende o santo.', 3.5);
    });
    await this.until(() => this.near('cemiterio_gate', 6) || this.near('cemiterio', 12) || this.near('joao_batista', 8));
  }

  // ------------------------------------------------------------------ ATO 2 — cemitério velho; a casa de Zilá por fora (P6)
  private async a2Cemetery(res: boolean): Promise<void> {
    const g = this.g, c = g.creature;
    this.startPose(res, 'cemiterio_gate', 'cemiterio');
    this.armCatch();
    c.setSystemic(true, { aggression: 0.4 });
    g.setMusic('mus_memory', 6, 0.32);
    if (!this.f('plank')) {
      this.obj('A cova marcada', 'Do lado do túmulo do menino. Fita laranja.');
      this.hints(['O túmulo do filho dela. João Batista.', 'A fita laranja. A Lu marcou.']);
      await this.use('plank', this.P('zila_plank').add(V(0, 0.8, 0)), 'Olhar a tábua', { reach: 2.5 });
      await this.read(DOC.plank, 'hand');
      this.set('plank');
      await this.wait(0.5);
      this.think('Ela marcou uma cova pra Dona Zilá. Do lado do filho.', 4.5);
    }
    this.obj('A cova marcada', 'A casa da Dona Zilá. A mais baixa, na beira da água.');
    this.hints(['A casa mais baixa. Na beira da água que sobrou.', 'As tábuas da Lu atravessam a lama funda até a casa.', 'Os fundos. Uma janela sem tábuas.']);
    // E16: mãos de barro na janela — pelo lado de dentro
    if (!this.f('e16')) this.watch('e16', async () => {
      const w = this.P('e16_window');
      await this.until(() => this.looking(w, 0.975, 34) && !g.indoor);
      this.set('e16');
      g.sfx('heartbeat', null, 0.35);
      g.fearTarget = 0.3;
      await this.wait(0.8);
      this.think('Mãos de barro no vidro. Por dentro.', 3.5);
      await this.wait(3);
      g.fearTarget = 0;
    });
    await this.until(() => this.near('zila_back_inside', 1.7, 1.6) || (g.zoneId === 'zila'));
  }

  // ------------------------------------------------------------------ ATO 2 → 3 — dentro da casa de Zilá; a reviravolta; a chuva
  private async a2Zila(res: boolean): Promise<void> {
    const g = this.g, c = g.creature, p = g.player;
    this.startPose(res, 'zila_back_inside', 'zila_hall');
    c.setSystemic(false);
    c.hide();
    if (!this.f('zila_in')) { this.set('zila_in'); this.s.applyActors(); }
    g.setMusic(null, 4);
    this.drip('e7_drip_zila');
    if (!this.f('phone')) {
      this.obj('A cova marcada', 'Procurar a Lu.');
      this.hints(['O pé da escada do alçapão. Tem alguma coisa brilhando no chão.', 'O corredor. A escada.']);
      // E15: a lanterna falha e, no escuro de 1 s, o terço
      if (!this.f('e15')) this.watch('e15', async () => {
        await this.until(() => this.near('zila_hall', 1.8, 1.6));
        this.set('e15');
        const was = p.lightOn;
        if (was) { g.sfx('flash_flicker', null, 0.5); p.lightOn = false; }
        await this.wait(0.4);
        g.sfx('cr_terco', this.P('e11c_hatch'), 0.55, { refDistance: 2 });
        await this.wait(0.7);
        if (was && !p.lightOn) p.lightOn = true;
      });
      await this.use('phone', this.propPos('lucia_phone', 'zila_phone', 0.06), 'Pegar o celular da Lu', { reach: 2.2 });
      this.set('phone');
      this.show('lucia_phone', false);
      this.s.busy++;
      await this.read(DOC.phoneLucia, 'screen');
      await this.wait(0.4);
      await this.line('ph_marta_audio');
      await this.wait(1.3);
      await this.line('ph_lucia_unsent');
      await this.wait(2.2);
      // E11c: do alçapão, acima
      await this.line('whisper_1', { pos: this.P('e11c_hatch') });
      g.setMusic('mus_memory', 3, 0.6);
      this.set('twist');
      await this.wait(2.5);
      this.note('n0255');
      g.note({ ...N0052_CLEAR }, false);
      g.note({ ...N0055 }, false);
      this.s.busy--;
    }
    // Ato 3: trovões a oeste; nuvens fecham a lua; a primeira chuva em cinco meses
    if (!this.f('act3')) {
      await this.wait(7);
      this.set('act3');
      g.sfx('thunder', p.pos.add(V(-140, 30, 10)), 0.7, { refDistance: 80 });
      await this.wait(5);
      g.lightning(0.3);
      await this.wait(2.5);
      g.setRain(0.35);
      this.s.setSky('storm');
      g.setMusic('mus_tension', 8, 0.3);
      await this.wait(9);
      g.setRain(0.9);
      g.lightningAuto = true;
    }
    this.s.atticBreathOn(true);
    // falso preparo 4: o "terço" é um galho
    if (!this.f('fp4')) {
      await this.wait(3);
      this.s.busy++;
      const br = this.P('zila_roof_branch');
      g.fearTarget = 0.5;
      for (let i = 0; i < 3; i++) { g.sfx('cr_terco', br, 0.75, { refDistance: 2.5 }); await this.wait(rand(0.35, 0.8)); }
      await this.wait(2.6);
      g.sfx('amb_wind_gust', null, 0.6);
      await this.wait(0.6);
      g.sfx('beam_creak', br, 0.55, { refDistance: 2.5 });
      g.sfx('cr_terco', br, 0.5, { refDistance: 2.5 });
      await this.wait(1.6);
      this.think('Um galho. O galho da mangueira batendo na telha.', 4);
      g.fearTarget = 0.2;
      this.set('fp4');
      this.s.busy--;
      await this.wait(4.5);
      this.think('Tem alguém respirando lá em cima.', 3.5);
    }
    this.obj('O sótão', 'Subir pelo alçapão.');
    this.hints(['A escada do alçapão. No corredor.', 'Tem alguém respirando lá em cima.']);
    await this.until(() => this.near('zila_stair_base', 1.6, 1.4) || g.zoneId === 'zila:attic');
  }

  // ------------------------------------------------------------------ ATO 3 — o sótão (Susto 4) e a fuga (P7)
  private async a3Attic(res: boolean): Promise<void> {
    const g = this.g, c = g.creature, p = g.player;
    this.startPose(res, 'zila_stair_base', 'zila_hall');
    if (res) { g.setMusic('mus_tension', 3, 0.3); p.lookPitch = 0.5; }
    p.forceLightOk = true;
    if (!this.f('rescued')) {
      this.s.atticBreathOn(true);
      this.obj('O sótão', 'Subir. Achar a Lu.');
      this.hints(['Lá em cima. A respiração.', 'Subir a escada do alçapão.']);
      await this.until(() => g.zoneId === 'zila:attic' || this.near('zila_attic', 1.9, 1.0));
      // ela estava ali o tempo todo
      c.vanishOnLight = false;
      c.place(this.P('zila_rafters'), 'ceiling', this.P('lucia_attic'));
      const lu = this.s.luPos();
      await this.use('kneel', lu, 'Ajoelhar ao lado da Lu', { reach: 2.6 });
      this.s.busy++;
      p.moveScale = 0.0;
      this.bg(() => this.line('bark_lucia_name'));
      await g.lookAt(lu.clone().add(V(0, 0.05, 0)), 0.9);
      await this.wait(2.0); // ela move só os olhos — para cima
      g.sfx('breath_release_soft', lu, 0.5, { rate: 1.15 });
      await this.wait(0.8);
      const raf = this.P('zila_rafters');
      if (!this.looking(raf, 0.85, 6)) await g.lookAt(raf, 1.4);
      g.lightning(1); // relâmpago entre as telhas: o corpo inteiro, colado nas telhas
      g.sfx('sting', null, 1);
      g.vibrate([40, 30, 90], 0.7);
      g.fearTarget = 1;
      c.playSound('cr_breath', 1);
      await this.wait(1.6);
      p.moveScale = 1;
      this.note('n0310');
      this.obj('O sótão', 'Tirar a Lu de debaixo do telhado.');
      await this.use('wake', lu, 'Acordar a Lu', { reach: 2.6, hold: 0.5 });
      await this.line('a3_marta_levanta');
      g.sfx('breath_release_gasp', lu, 0.8, { rate: 1.15 });
      this.set('rescued');
      this.s.atticBreathOn(false);
      this.s.applyActors();
      // checkpoint gravado depois do gatilho (SCARE §6.8): quem for pega na fuga volta ao pé da escada, com a Lu
      // (esquece o oratório aceso antes de subir: senão o retorno punha a jogadora lá fora, longe do trilho da fuga,
      // e a regra "parar = ser pega" a alcançava em 3,6 s)
      this.set('spawnAt', '');
      g.checkpoint('a3_attic');
      g.markCheckpointState();
      this.s.busy--;
    }
    // fuga roteirizada (SCARE §6.7): sem esconderijo, só correr
    g.setMusic('mus_chase', 0.4, 0.8);
    this.s.luFollow(true);
    this.obj('O sótão', 'Correr. A escada, o corredor, a janela dos fundos.');
    if (res && this.f('rescued')) {
      c.vanishOnLight = false;
      c.place(this.P('zila_rafters'), 'ceiling', this.P('lucia_attic'));
    }
    await this.flight('in');
  }

  /** ponto da beira do telhado acima da janela dos fundos */
  private eave(): V3 {
    const w = this.P('zila_back_window'), i = this.P('zila_back_inside');
    const e = w.clone().lerp(i, 0.7);
    e.y = this.P('zila_hatch').y + 0.35;
    return e;
  }

  /** a criatura segue num trilho, 2–4 m atrás; só pega quem para (> 3 s) ou volta */
  private async flight(stage: 'in' | 'out'): Promise<void> {
    const g = this.g, c = g.creature, p = g.player;
    const atticY = this.P('zila_attic').y;
    const at = (k: string, y?: number): V3 => { const v = this.P(k); if (y !== undefined) v.y = y; return v; };
    const route = [at('lucia_attic'), at('zila_attic'), at('zila_stair_base'), at('zila_hall'), at('zila_back_inside'), at('zila_back_window'), at('flee_mud')];
    const eave = this.eave();
    const rail = [at('zila_rafters'), at('zila_attic', atticY + 0.05), at('zila_stair_base', atticY), at('zila_hall', atticY), at('zila_back_inside', atticY), eave, eave];
    const L = [0];
    for (let i = 1; i < route.length; i++) L.push(L[i - 1] + route[i].distanceTo(route[i - 1]));
    const OUT = 5;
    const railAt = (s: number): V3 => {
      s = clamp(s, 0, L[OUT]);
      let i = 0;
      while (i < OUT - 1 && s > L[i + 1]) i++;
      const k = (s - L[i]) / Math.max(1e-3, L[i + 1] - L[i]);
      return rail[i].clone().lerp(rail[i + 1], clamp(k, 0, 1));
    };
    const tmp = V(), ab = V();
    let seg = stage === 'in' ? 0 : OUT;
    const project = (q: V3): number => {
      let best = Infinity, bs = L[seg];
      for (let i = Math.max(0, seg - 1); i < route.length - 1; i++) {
        const a = route[i], b = route[i + 1];
        ab.subVectors(b, a);
        const len2 = Math.max(1e-4, ab.lengthSq());
        const t = clamp(tmp.subVectors(q, a).dot(ab) / len2, 0, 1);
        const pt = a.clone().addScaledVector(ab, t);
        const d = Math.hypot(q.x - pt.x, (q.y - pt.y) * 0.6, q.z - pt.z);
        if (d < best) { best = d; bs = L[i] + t * Math.sqrt(len2); if (i > seg && d < 2.5) seg = i; }
      }
      return bs;
    };
    let sMax = stage === 'in' ? 0 : L[OUT];
    let still = 0, linger = 0, issued = -1, nextFlash = g.t + 1.2, last = g.t;
    const t0 = g.t;
    let warned = this.f('warn_run');
    if (stage === 'in') {
      c.playSound('cr_drop', 0.8);
      g.lightning(0.8);
    }
    for (;;) {
      await this.wait(0);
      const dt = g.t - last; last = g.t;
      const pp = p.pos;
      const s = project(pp);
      sMax = Math.max(sMax, s);
      if (stage === 'in' && !g.indoor && this.near('zila_back_window', 2.6, 2)) return;
      if (stage === 'out' && (this.near('flee_mud', 4.5) || (hdist(pp, eave) > 8 && c.isPlayerSafe()))) break;
      // alvo no trilho: 3 m atrás (nunca passa da beira do telhado)
      const tgt = railAt(s - 3.0);
      if (g.t - issued > 0.25) {
        issued = g.t;
        const d = c.pos.distanceTo(tgt);
        if (d > 0.3) void c.moveTo([tgt], clamp(d * 1.6 + 0.8, 1.2, 5.2), s - 3.0 < L[1] * 0.6 ? 'ceiling' : 'crouch').catch(() => { /* reinício */ });
      }
      if (g.t > nextFlash) { g.lightning(rand(0.55, 1)); nextFlash = g.t + rand(3.5, 6.5); }
      // parar = ser pega (com aviso)
      // (1 s de tolerância no começo: o tempo de levantar com a Lu)
      if (g.t - t0 > 1.0 && p.speed < 0.35 && !g.hud.overlayOpen) still += dt; else still = Math.max(0, still - dt * 2);
      const indoorStage = stage === 'in';
      if (still > 1.4 && !warned) { warned = true; this.set('warn_run'); this.bg(() => this.line('a3_marta_corre')); }
      if (indoorStage && still > 3.6) this.scriptedCatch('Fica no barro.');
      if (s < sMax - 2.0 && c.pos.distanceTo(p.headPos) < 2.6) this.scriptedCatch('Fica no barro.');
      if (!indoorStage) {
        // (no retorno ao checkpoint da janela ela nasce a 1,5 m da beira, com a tela ainda saindo do preto: sem a
        // carência, ficar 2,5 s ali já era captura — antes de a jogadora conseguir ver onde está)
        if (hdist(pp, eave) < 2.3 && g.t - t0 > 1.8) linger += dt; else linger = 0;
        if (linger > 2.5 || (still > 5 && hdist(pp, eave) < 6)) this.scriptedCatch('Fica no barro.');
      }
    }
    // no barro: ela para na beira do telhado, observa, respira e volta
    g.setMusic(null, 5);
    c.playSound('cr_breath', 0.8);
    await this.wait(2.6);
    const up = eave.clone().lerp(this.P('zila_hatch'), 0.8);
    up.y = eave.y + 1.2;
    await this.cMove([up], 1.0, 'crouch');
    c.hide();
    c.vanishOnLight = true;
    g.fearTarget = 0.2;
  }

  private async a3Flee(res: boolean): Promise<void> {
    const g = this.g, c = g.creature, p = g.player;
    p.forceLightOk = true;
    if (!this.f('fled')) {
      if (res) {
        // a fuga recomeça sempre na janela dos fundos (checkpoint da janela), com ela na beira do telhado
        this.spawn('zila_back_window', 'flee_mud');
        c.vanishOnLight = false;
        c.place(this.eave(), 'crouch', p.pos);
        g.setMusic('mus_chase', 0.4, 0.8);
      }
      this.s.luFollow(true);
      this.obj('O sótão', 'Correr pro barro, longe do telhado.');
      await this.flight('out');
      this.set('fled');
      g.lightningAuto = false;
      await this.wait(1.5);
      this.s.busy++;
      await this.line('bark_breath');
      this.s.busy--;
    } else this.startPose(res, 'flee_mud', 'ora_pedra');
    g.lightningAuto = false;
    // respiro real: o oratório de pedra
    if (!this.f('lu_rest')) {
      this.s.luFollow(true);
      this.obj('O sótão', 'Levar a Lu até o oratório de pedra, junto do cemitério.');
      this.hints(['O oratório de pedra. Perto do portão do cemitério.', 'Acender a vela. Perto do santo ela não vem.']);
      if (!this.f('ora_ora_pedra')) await this.until(() => this.f('ora_ora_pedra'));
      else await this.until(() => this.near('ora_pedra', 4));
      await this.wait(1.4);
      this.s.luFollow(false);
      this.set('lu_rest');
      this.s.applyActors();
      g.setRain(0.6);
    }
    if (!this.f('talk3')) {
      this.s.busy++;
      await this.wait(2.5);
      const lu = (): V3 => this.s.luPos();
      await this.line('a3_lucia_1', { pos: lu }); await this.wait(0.6);
      await this.line('a3_marta_1'); await this.wait(0.8);
      await this.line('a3_lucia_2', { pos: lu }); await this.wait(0.5);
      await this.line('a3_marta_2'); await this.wait(1.0);
      await this.line('a3_lucia_3', { pos: lu });
      this.set('talk3');
      this.s.busy--;
      await this.wait(1.5);
    }
  }

  // ------------------------------------------------------------------ ATO 3 — clímax: a cova (P8)
  private async climax(res: boolean): Promise<void> {
    const g = this.g;
    this.startPose(res, 'ora_pedra', 'cemiterio');
    g.setRain(0.6);
    g.lightningAuto = false;
    g.player.forceLightOk = true;
    this.obj('A terra', 'A cova do lado do menino.');
    this.hints(['A cova com a fita laranja. Do lado do João Batista.', '“Ela só desce pra quem deita.”']);
    await this.until(() => this.near('open_grave_edge', 4.5) || this.near('open_grave', 4.5));
    const edge = this.P('open_grave_edge'), grave = this.P('open_grave');
    const lie = edge.clone().lerp(grave, 0.55);
    lie.y = edge.y + 0.15;
    await this.use('lie', lie, 'Deitar', { reach: 2.8, hold: 1.2 });
    await this.climaxScene();
    this.set('climax_done');
  }

  private async climaxScene(): Promise<void> {
    const g = this.g, p = g.player, c = g.creature, post = g.rc.post, s = this.s;
    s.busy++;
    this.clearActs();
    const grave = this.P('open_grave'), head = this.P('open_grave_head');
    const eye = head.clone().add(V(0, 0.22, 0));
    const feetDir = grave.clone().sub(head).setY(0);
    if (feetDir.lengthSq() < 1e-4) feetDir.set(0, 0, 1);
    feetDir.normalize();
    await this.fadeBlack(1, 0.9);
    g.setMusic(null, 1);
    p.setLight(false);
    p.hands.visible = false;
    p.moveScale = 0; p.canRun = false;
    const yaw0 = yawTo(eye, eye.clone().add(feetDir));
    p.lookYaw = yaw0; p.lookPitch = 1.3;
    s.setEye(eye);
    s.clamp = { yaw: yaw0, pitch: 1.2, r: 0.44 };
    g.sfx('cloth', null, 0.5);
    await this.wait(0.6);
    await this.fadeBlack(0, 2.2);
    g.setRain(0.9);
    g.setMusic('mus_climax', 6, 0.5);
    // ~25 s: ela vem por cima — telhado da capela, cerca, galho da mangueira morta
    c.vanishOnLight = false;
    const r0 = this.P('climax_capela_roof'), r1 = this.P('climax_fence'), r2 = this.P('climax_branch'), down = this.P('climax_descent');
    c.place(r0, 'crouch', r1);
    c.playSound('tile_slide', 0.8);
    await this.wait(2.5);
    await c.moveTo([r1], 1.3, 'crouch');
    this.alive();
    c.playSound('pole_creak', 0.6);
    await c.moveTo([r2], 1.2, 'crouch');
    this.alive();
    g.sfx('beam_creak', r2, 0.7, { refDistance: 4 });
    await c.moveTo([down.clone().add(V(0, 0.02, 0))], 1.0, 'crouch');
    this.alive();
    // para na beira da terra. Hesita. Pisa.
    c.playSound('cr_breath_hitch', 0.9);
    await this.wait(2.6);
    g.sfx('step_mud', down, 1.0, { refDistance: 3 });
    c.playSound('cr_bones', 1);
    g.lightning(0.8);
    g.vibrate([60, 40, 60], 0.6);
    await this.wait(0.8);
    g.sfx('cr_nails', down, 0.8, { refDistance: 3 }); // a terra começa a puxar; ela crava as unhas
    const chest = head.clone().lerp(grave, 0.45);
    chest.y = grave.y + 0.28;
    await c.moveTo([chest], 0.9, 'crouch');
    this.alive();
    // ~35 s: o peso no peito; paralisia; o rosto inteiro, pela primeira vez
    g.fearTarget = 1;
    this.tween((v) => { post.blur.value = v; }, 0, 0.5, 2.5);
    const hb = g.sfx('heartbeat', null, 0.5, { loop: true, fadeIn: 1.5 });
    g.vibrate([60, 40, 120], 1);
    c.playSound('cr_breath', 1);
    s.clamp = null;
    await g.lookAt(c.headPos.clone(), 1.6);
    s.clamp = { yaw: p.lookYaw, pitch: p.lookPitch, r: 0.44 };
    g.lightning(0.7);
    await this.confess();
    // ela para de resistir. O barro cede sob ela, devagar, como água.
    g.fearTarget = 0.4;
    await this.wait(1.6);
    g.sfx('cr_nails', chest, 0.35);
    void c.moveTo([chest.clone().add(V(0, -1.8, 0))], 0.28, 'crouch').catch(() => { /* reinício */ });
    this.tween((v) => { post.blur.value = v; }, 0.5, 0, 5);
    g.setRain(0.45);
    hb.stop(4);
    await this.wait(5.5);
    c.hide();
    c.vanishOnLight = true;
    g.setMusic(null, 5);
    await this.fadeBlack(1, 3);
    s.clamp = null;
    s.setEye(null);
    p.hands.visible = true;
    p.moveScale = 1; p.canRun = true;
    g.fearTarget = 0;
    s.busy--;
  }

  /** Respirar (botão de fôlego) e segurar Interagir para dizer a próxima frase. Sem falha possível. */
  private async confess(): Promise<void> {
    const g = this.g, p = g.player;
    const lines = ['cl_1', 'cl_2', 'cl_3', 'cl_4', 'cl_5', 'cl_6', 'cl_7'];
    if (this.f('s3')) lines.push('cl_s3');
    let i = 0, canSpeak = false, speaking = false, idle = 0, thought = false, wrote = false;
    let prevBreath = g.input.breathHeld, last = g.t, nextFlash = g.t + 6;
    const pt = V();
    g.hud.toast(isTouch() ? 'Respirar: botão de fôlego   ·   Falar: segure o botão de interação' : 'Respirar: Espaço   ·   Falar: segure E', 7);
    g.addInteract({
      id: 'st:speak', pos: pt, reach: 3, hold: 0.9,
      label: () => (canSpeak && !speaking ? 'Falar' : null),
      onUse: () => { if (canSpeak && !speaking) { speaking = true; canSpeak = false; } },
    });
    try {
      while (i < lines.length) {
        await this.wait(0);
        const dt = g.t - last; last = g.t;
        pt.copy(p.headPos).addScaledVector(p.forward, 0.6);
        const b = g.input.breathHeld;
        const edge = isTouch() ? b !== prevBreath : b && !prevBreath;
        prevBreath = b;
        if (edge) { idle = 0; if (!speaking) canSpeak = true; }
        if (Math.hypot(g.input.move.x, g.input.move.y) > 0.5) { s_shake(this.s); idle = 0; }
        if (g.input.isHeld('interact')) idle = 0;
        if (g.t > nextFlash) { g.lightning(rand(0.45, 0.8)); nextFlash = g.t + rand(6, 10); }
        if (speaking) {
          await this.line(lines[i]);
          i++;
          speaking = false;
          idle = 0;
          continue;
        }
        idle += dt;
        if (idle > 10 && !thought) { thought = true; this.bg(() => this.line('cl_think')); }
        if (idle > 20 && !wrote) { wrote = true; this.note('fala'); }
        if (idle > 45) { idle = 10.5; thought = false; }
      }
    } finally {
      g.removeInteract('st:speak');
    }
    function s_shake(st: Story): void { st.eyeShake = 0.55; g.vibrate(30, 0.3); }
  }

  // ------------------------------------------------------------------ AURORA
  private async aurora(res: boolean): Promise<void> {
    const g = this.g, p = g.player;
    this.set('dawn');
    // o objetivo salvo é o do clímax ("A cova do lado do menino"): sem limpar, o retorno o mostrava sobre o fade da aurora
    this.set('objT', ''); this.set('objG', '');
    this.s.setSky('dawn');
    g.setRain(0.22);
    g.lightningAuto = false;
    p.forceLightOk = false;
    this.s.applyActors();
    if (!this.f('up')) {
      g.rc.post.black.value = 1;
      this.spawn('aurora_ora', 'ora_pedra_candle');
      g.setMusic('mus_aurora', 4, 0.5);
      await this.wait(1.2);
      await this.fadeBlack(0, 3.2);
      this.obj('A gente vai subir', 'Voltar pra Lu.');
      this.hints(['A Lu. Do lado do santo.']);
      await this.use('lift', this.s.luPos(), 'Levantar a Lu', { reach: 2.8, hold: 0.8 });
      await this.fadeBlack(1, 1.2);
      this.set('up');
      this.s.applyActors();
      this.spawn('aurora_road', 'road_top');
      await this.wait(0.6);
      await this.fadeBlack(0, 2.2);
    } else {
      if (res) this.spawn('aurora_road', 'road_top');
      g.setMusic('mus_aurora', 4, 0.5);
    }
    this.s.luFollow(true);
    p.moveScale = 0.62; p.canRun = false;
    this.obj('A gente vai subir', 'Subir a estrada velha. Devagar.');
    this.hints(['A estrada velha. Até a guarita.']);
    if (!this.f('au_talk')) this.bg(async () => {
      await this.until(() => this.dist('aurora_road') > 12, 40);
      this.s.busy++;
      await this.line('au_lucia', { pos: () => this.s.luPos() });
      await this.wait(0.9);
      await this.line('au_marta');
      this.set('au_talk');
      this.s.busy--;
    });
    await this.until(() => this.near('road_top', 7) || this.near('tower_view', 6));
    await this.until(() => this.f('au_talk'), 12);
    await this.wait(0.6);
    await g.lookAt(this.P('tower_window'), 2.6); // lá embaixo, a torre
    this.note('n0531');
    await this.wait(3.6);
    await this.fadeBlack(1, 3);
    this.s.luFollow(false);
    p.moveScale = 1; p.canRun = true;
  }

  // ------------------------------------------------------------------ EPÍLOGO
  private async epilogue(_res: boolean): Promise<void> {
    const g = this.g, p = g.player, s = this.s;
    // sem objetivo no epílogo (o retorno mostrava "Subir a estrada velha" sobre os cartões de fevereiro de 2025)
    this.set('objT', ''); this.set('objG', '');
    g.rc.post.black.value = 1;
    g.setRain(0);
    g.lightningAuto = false;
    s.luFollow(false);
    for (const k of ['insects', 'frogs', 'wind']) this.ambs()[k]?.setGain(k === 'wind' ? 0.25 : 0.05, 2);
    // fevereiro de 2025: a chuva de verão encheu a represa; só a metade de cima da torre aparece
    s.setSky('day');
    s.flood(true);
    p.setLight(false);
    p.hands.visible = false;
    p.moveScale = 0; p.canRun = false;
    this.spawn('tower_view', 'tower_window');
    const tw = this.P('tower_window');
    const h = p.headPos;
    p.lookPitch = Math.atan2(tw.y - h.y, hdist(tw, h)) + 0.02;
    p.lookLocked = true;
    g.hud.bars(true);
    g.setMusic('mus_epilogue', 3, 0.45);
    await this.wait(0.8);
    await this.fadeBlack(0, 3.2);
    await g.hud.showCard('<div class="big">FEVEREIRO DE 2025</div><div class="mono">A chuva de verão encheu a represa de novo.</div>', 5);
    this.alive();
    await this.fadeBlack(1, 2.6);
    g.setMusic(null, 4);
    s.flood(false);
    // Belo Horizonte, depois de um plantão. Ela se deita. Silêncio. Nada pisa.
    const room = g.audio.play('amb_room', { bus: 'amb', loop: true, fadeIn: 2, gain: 0.3 });
    try {
      await g.hud.showCard('<div class="mono">Belo Horizonte. Depois do plantão.</div>', 3.2);
      this.alive();
      g.sfx('door_close', null, 0.35);
      await this.wait(1.8);
      g.sfx('floor_creak', null, 0.3);
      await this.wait(1.8);
      g.sfx('cloth', null, 0.5);
      await this.wait(4.5);
      this.note('epi', false);
      await g.hud.showCard(`<div style="${CAVEAT};font-size:2.8em">Dormi.</div>`, 3.5);
      this.alive();
      await this.wait(2.5);
      await this.line('whisper_end', { pos: () => g.player.headPos.add(V(0, 1.4, 0)), gain: 0.55 });
      await this.wait(3);
    } finally { room.stop(3); }
    g.hud.bars(false);
    p.lookLocked = false;
    await g.finish();
  }
}

// ===================================================================================== Miro morto no catre
/** De barriga para cima, olhos abertos, a mão no peito (procedural; deitado ao longo de Z, cabeça em -Z). */
function makeDeadMiro(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'miro_dead';
  const M = (c: number, r = 0.85): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });
  const SKIN = M(0x4f3628, 0.7), SHIRT = M(0x4a5562), PANTS = M(0x37352f), BOOT = M(0x1c1712, 0.6), CAP = M(0x5e2a20);
  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, p: V3): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(p);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const limb = (a: V3, b: V3, r: number, mat: THREE.Material): void => {
    const d = b.clone().sub(a);
    const m = mesh(new THREE.CylinderGeometry(r, r * 0.88, d.length(), 8), mat, a.clone().addScaledVector(d, 0.5));
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    mesh(new THREE.SphereGeometry(r, 8, 6), mat, b);
  };
  // tronco e barriga
  const torso = mesh(new THREE.CapsuleGeometry(0.17, 0.4, 4, 10), SHIRT, V(0, 0.14, -0.24));
  torso.rotation.x = Math.PI / 2;
  mesh(new THREE.SphereGeometry(0.15, 12, 8), SHIRT, V(0, 0.2, -0.08)).scale.set(1.1, 0.85, 1);
  // pescoço e cabeça (virada um pouco, boca entreaberta no escuro)
  limb(V(0, 0.14, -0.5), V(0, 0.13, -0.6), 0.05, SKIN);
  const head = mesh(new THREE.SphereGeometry(0.105, 12, 10), SKIN, V(0.01, 0.13, -0.7));
  head.scale.set(0.92, 1.0, 1.08);
  // pernas e botas (bico para cima)
  for (const sx of [-1, 1]) {
    limb(V(0.1 * sx, 0.09, 0.05), V(0.11 * sx, 0.08, 0.48), 0.072, PANTS);
    limb(V(0.11 * sx, 0.08, 0.48), V(0.12 * sx, 0.07, 0.86), 0.058, PANTS);
    const bt = mesh(new THREE.BoxGeometry(0.1, 0.22, 0.1), BOOT, V(0.12 * sx, 0.14, 0.92));
    bt.rotation.x = -0.15;
  }
  // braço direito: a mão no peito; esquerdo largado ao lado
  limb(V(0.22, 0.13, -0.42), V(0.25, 0.1, -0.16), 0.05, SHIRT);
  limb(V(0.25, 0.1, -0.16), V(0.07, 0.27, -0.3), 0.042, SHIRT);
  mesh(new THREE.BoxGeometry(0.09, 0.035, 0.11), SKIN, V(0.04, 0.3, -0.32)).rotation.y = 0.6;
  limb(V(-0.22, 0.13, -0.42), V(-0.26, 0.07, -0.1), 0.05, SHIRT);
  limb(V(-0.26, 0.07, -0.1), V(-0.27, 0.05, 0.18), 0.042, SHIRT);
  mesh(new THREE.BoxGeometry(0.08, 0.035, 0.11), SKIN, V(-0.27, 0.04, 0.25));
  // o boné no chão, do lado do catre
  const cap = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), CAP);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.1), CAP);
  brim.position.set(0, 0.005, 0.11);
  cap.add(dome, brim);
  cap.position.set(0.55, -0.45, -0.45);
  cap.rotation.set(0.15, 2.2, 0.4);
  g.add(cap);
  return g;
}
