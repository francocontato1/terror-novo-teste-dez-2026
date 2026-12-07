// Desterro — o mapa completo do leito seco da represa do Paraúna (docs/STORY.md §2, §6–§7; docs/SCARE_DESIGN.md).
//
// Convenção: x = leste, z = sul (o norte é -Z; a margem alta fica ao norte). Escala 1 = 1 m.
// Toda geometria estática passa por um único Builder (fundida por material); props do roteiro são Object3D soltos.
// As luzes pontuais saem de um "pool" fixo (3 na Baixa, 4 nas demais): as fontes nomeadas e as velas acesas
// mais próximas da jogadora ganham uma luz; as outras ficam só com brilho emissivo (sem recompilar shaders).
//
// ===================================================================================== PONTOS (LevelData.points)
// Todos em metros, no nível dos pés (chão/piso), salvo quando dito "(alto)". Ato entre colchetes.
//
// --- Margem alta / prólogo [Prólogo, Ato 1]
//  car                    porta do motorista do carro de Marta, na plataforma da guarita (spawn) [P]
//  spawn                  = car_front (um passo à frente do carro, que não tapa a vista); olhando para a torre da igreja
//  lucia_car              porta do passageiro do carro da Lúcia (destrancado) [1]
//  lucia_car_glovebox     porta-luvas do carro da Lúcia — fita S3 (alto, painel) [1]
//  guarita                porta da guarita do vigia [1]
//  guarita_table          mesinha na frente da guarita (rádio, velas, fósforos, 2 pilhas, garrafa, binóculo) [1]
//  miro_chair             cadeira do Miro na frente da guarita, virada para os telhados [1]
//  miro_stand             onde o Miro fica de pé para entregar as coisas [1]
//  binoculars             binóculo na mesinha [1]
//  pickup_miro_cells      as 2 pilhas que o Miro dá [1]
//  tower_view             beira da plataforma de onde se vê a torre (as três piscadas) [1]
//  road_top / road_mid / road_bottom   estrada velha: topo, meio da descida, chegada à Rua Direita [1]
//  sign_risco             placa "ÁREA DE RISCO — LAMA PROFUNDA" no topo da estrada [1]
//  frogs_stop             leito seco ao pé da estrada (falso preparo 1: os sapos param) [1]
//  paliteiro              meio do paliteiro (árvores mortas, zona segura, > 25 m de construções) [1]
//  boats                  barcos encalhados [1]
//  paupique_1 / paupique_2   portas das casas de pau a pique (chão de terra = seguras) [1–2]
//
// --- Rua Direita [Ato 1–2]
//  rua_east / rua_mid / rua_west   rua: ponta leste (chegada da estrada), meio, ponta oeste (praça)
//  tape_1 … tape_6        fitas laranja da Lúcia nos postes, da estrada até a venda [1]
//  copa_wall              tabela da Copa 94 pintada no muro da venda [1]
//  e1_trigger / e1_roof   E1: passos em cima — onde a jogadora está / cumeeira (alto) [1]
//  e2_pole / e2_wire_mid  E2: poste que range / meio da fiação que balança (alto) [1–2]
//  e3_door                E3: porta da casa_n5 (começa aberta; o roteiro a fecha) [1–2]
//  venda                  porta da frente da venda do Seu Tonho (do lado de fora) [1–2]
//  venda_inside           logo dentro da porta da venda [1–2]
//  venda_counter          balcão (recomeço do Susto 3: "no balcão, ela a 6 m") [2]
//  venda_backpack         mochila da Lúcia (gravador, câmera, 1 pilha, bilhete) [1]
//  venda_note             bilhete "Base. Volto pra dormir." [1]
//  venda_mat              colchonete da Lúcia [1]
//  venda_prints           centro das pegadas de lama no forro (alto) [1]
//  e4_prints              E4: pegadas que continuam no depósito (alto) [1]
//  venda_hatch            fresta/alçapão do forro acima da porta da frente (alto) — Susto 3 [2]
//  venda_front_door       vão da porta da frente (pelo lado de dentro) — Susto 3, o trinco [2]
//  venda_window           janela quebrada (leste, baixa: passa-se de pé; caixote do lado de fora) — 2ª rota da fuga [2]
//  venda_window_out       lado de fora da janela quebrada [2]
//  venda_quartinho        porta do quartinho dos fundos [2]
//  venda_deposito         depósito dos fundos [1–2]
//  venda_back_door        porta dos fundos (por dentro) [2]
//  venda_back_out         lado de fora da porta dos fundos [2]
//  miro_headlamp          lanterna de cabeça do Miro, caída na porta dos fundos [2]
//  miro_body              catre do quartinho, onde o Miro está deitado (alto: colchão) [2]
//  miro_body_head         cabeceira do catre (para onde vai a cabeça do corpo) [2]
//  miro_notebook          caderninho do Miro (S4), no bolso do casaco [2]
//  e14_glass / e14_glass_floor   E14: copo na beirada da prateleira / onde ele aparece no chão [2]
//  e7_drip_venda          E7: goteira em cima da lanterna (venda) [1–3]
//  posto                  porta do posto de saúde (opcional) [2]
//  posto_inner_door       porta interna que bate (falso preparo 2) [2]
//  pickup_posto           pilha opcional do posto [2]
//  escola                 porta da escola [2]
//  casa_s3                porta da casa_s3 (sul da rua) [2]
//  brasilia               Brasília afundada "ZÉ DO BREJO — FRETES" (S4) [1–2]
//  pickup_s4              pilha da S4 (cabine da Brasília) [2]
//
// --- Igreja / praça [Ato 1–2]
//  praca                  meio da praça em frente à igreja [1–2]
//  igreja_door            porta principal da igreja (por fora) [1]
//  igreja_nave            meio da nave [1]
//  church_saint           Nossa Senhora de louça sem rosto, no altar (alto) [1]
//  church_altar           diante do altar (pés), perto do esconderijo igreja_altar [1–2]
//  tower_door             vão da nave para a torre [1]
//  tower_stair_base       pé da escada da torre [1]
//  tower_mid              patamar no meio da subida [1]
//  tower_top              patamar do topo (NE), junto da janela leste [1]
//  tower_window           janela leste da torre (alto: altura dos olhos) [1]
//  tower_flashlight       lanterna da Lúcia no chão do topo [1]
//  bell                   sino (alto) — E6 [1–2]
//  susto1_ridge           cumeeira da venda, 35 m da janela (alto) — Susto 1 [1]
//  susto1_ridge_w         cumeeira da casa_n1, onde ela some atrás dos telhados (alto) [1]
//  susto1_back            água de trás da casa_n2, para onde ela escorrega se a luz estiver apagada (alto) [1]
//  praca_roof_edge        ponta da cumeeira da igreja sobre a fachada: ela chega, vê a vela, recua (alto) [2]
//
// --- Rua de cima / Casa dos Valadares [Ato 2]
//  rua_de_cima            meio da subida [2]
//  valadares_door         porta da frente (por fora) [2]
//  valadares_hall         corredor [2]
//  valadares_room         quarto de infância de Marta e Davi [2]
//  valadares_bed          beira da cama de Marta criança (pés) [2]
//  valadares_bed_pillow   travesseiro (alto: onde a cabeça fica deitada) — memória/Susto 2 [2]
//  valadares_crib         berço de ferro (E10) [2]
//  valadares_rattle       chocalho do Davi, debaixo da cama [2]
//  valadares_walkman      walkman, fitas do pai e bilhete, sobre a cama [2]
//  valadares_mural        mural da Lúcia na sala [2]
//  valadares_photo        foto de família (E9) [2]
//  valadares_abajur       abajur (memória de 1994) (alto) [2]
//  valadares_kitchen      cozinha [2]
//  valadares_back_door    porta dos fundos [2]
//  e8_coat                E8: casaco no cabide no fim do corredor [2]
//  e11b_ceiling           E11b: forro do quarto, de onde vem o sussurro (alto) [2]
//  e5_trigger             E5: caminho para a venda onde o rádio liga sozinho [2]
//  e13_dog                E13: cachorro do sítio da margem (som) [2]
//
// --- Barro / cemitério / capela [Ato 2–3]
//  cemiterio_gate         portão do cemitério velho [2–3]
//  cemiterio              meio do cemitério [2–3]
//  joao_batista           túmulo de João Batista Ferreira da Cruz (1962–1971) [2–3]
//  open_grave             cova vazia de traslado marcada com fita laranja e a tábua "ZILÁ" (fundo) [2–3]
//  open_grave_head        cabeceira da cova (onde fica a cabeça de Marta deitada) [3]
//  open_grave_edge        beira da cova, onde se interage "Deitar" [3]
//  zila_plank             tábua "ZILÁ" [2]
//  capela                 porta da capela [2]
//  capela_almsbox         caixa de esmolas de ferro (S2: vidro lacrado) [2]
//  pickup_s2              pilha da S2 [2]
//  mangueira_cemiterio    pé da mangueira morta do cemitério [3]
//  climax_capela_roof / climax_fence / climax_branch / climax_descent   rota dela no clímax (alto, exceto descent) [3]
//  e16_view               de onde se vê a janela com mãos de lama (a caminho, vindo do cemitério) [2]
//
// --- Casa de Dona Zilá [Ato 2–3]
//  zila_door              porta da frente pregada (Defesa Civil) [2]
//  zila_back_window       janela dos fundos com as tábuas arrancadas (por fora; caixote de degrau; passa-se de pé) [2–3]
//  zila_back_inside       logo dentro da janela dos fundos [2–3]
//  zila_crowbar           pé de cabra caído na lama [2]
//  zila_hall              corredor [2–3]
//  zila_stair_base        pé da escada do alçapão — checkpoint da fuga [2–3]
//  zila_phone             celular da Lúcia (2%) [2]
//  zila_hatch             alçapão (alto: no forro) — E11c [2–3]
//  e11c_hatch             E11c: 0,3 m acima do alçapão, de onde vem o som no sótão (alto) [2–3]
//  zila_attic             sótão, logo acima do alçapão [3]
//  lucia_attic            onde Lúcia está deitada no sótão [3]
//  zila_attic_kneel       onde Marta se ajoelha ao lado dela [3]
//  zila_rafters           vigas acima de Lúcia, de onde desce o braço (alto) — Susto 4 [3]
//  zila_kitchen / zila_bedroom   cômodos do térreo [2]
//  zila_roof_branch       galho da mangueira batendo na telha (alto) — falso preparo 4 [3]
//  e16_window             janela com mãos de lama pelo lado de dentro [2]
//  e7_drip_zila / e7_drip_valadares   E7 [2–3]
//  mangueira              pé da mangueira morta encostada na casa de Zilá [2–3]
//  planks_start / planks_mid / planks_end   trilha de tábuas da Lúcia sobre a lama funda [2–3]
//  flee_mud               barro aberto depois das tábuas (fim da fuga) [3]
//  aurora_road            onde as irmãs sobem a estrada velha na aurora [3]
//  aurora_ora             = ora_pedra: a vela que fica acesa na aurora [3]
//
// --- Missões secundárias
//  s1_photo1/2/3 + s1_photo1_look/2_look/3_look   S1: onde reenquadrar cada foto da Lúcia e para onde olhar
//  pickup_s1              pilha da S1 (na 3ª foto, sobre a tábua)
//  (S2 capela_almsbox / pickup_s2 · S3 lucia_car_glovebox · S4 miro_notebook, brasilia, pickup_s4)
//
// --- Oratórios: cada id em `oratorios` também é ponto (pés diante do oratório) e `<id>_candle` (alto, a vela).
//  ora_estrada (1º, Ato 1) · ora_rua (fim da estrada) · ora_praca (regra 5, Ato 2) · ora_valadares (rua de cima)
//  ora_barro (respiro depois do Susto 3) · ora_pedra (de pedra, junto ao cemitério: Ato 3 e aurora)
//
// --- Esconderijos: cada HideSpot também é ponto `hide_<id>`.
//
// ===================================================================================== PROPS (LevelData.props)
//  lucia, miro (lugares vazios onde entram os modelos) · lucia_backpack · recorder · lucia_camera · venda_note
//  radio · candles_pack · miro_cells · thermos · binoculars · miro_thermos (caída no quartinho) · miro_notebook
//  miro_headlamp (lente acende com setLight('miro_headlamp')) · lucia_flashlight · tower_light · bell
//  walkman · tapes · valadares_note · rattle · family_photo (girar y em π = virada para a parede) · crib
//  abajur · e8_coat · e8_coat_floor (oculto) · e14_glass · e4_prints (oculto) · e2_wire (userData.sway 0..1)
//  lucia_phone · crowbar · e16_handprints · zila_lamparina · zila_roof_hatch (filho 'open' oculto)
//  s3_tape · s2_jar · pickup_posto · pickup_s1 · pickup_s2 · pickup_s4 · candle_<oratorio>
//  bell.userData.swing (0..1) faz o sino balançar; crib.userData.rock = 1 dá um balanço de 1 cm (E10).
//
// ===================================================================================== LUZES (setLight)
//  tower_window (as três piscadas) · guarita_lamp (acesa no início) · miro_headlamp · abajur · zila_lamparina
//  intensity = multiplicador do valor-base (1 = normal).
// =====================================================================================

import * as THREE from 'three/webgpu';
import { Builder } from './builder';
import { World, buildHouse, type HouseSpec, type Opening, type Side, type CNode } from './buildings';
import { addFlat, addPath, buildTerrain, heightAt, rawHeightAt, WATER_Y } from './terrain';
import { table, chair, bed, shelf, counter, catre, pew, saint, oratorio, wire, bunting, deadTree, crookedLimb, boat, brasilia, cross, crate, barrel, debris, loc, crib as cribStatic } from './props';
import {
  mulberry32, pmat, glowMat, glowSprite, decal, copaTex, signTex, plaqueTex, handTextTex, zilaPlankTex, ceilingPrintsTex,
  scratchesTex, handprintsTex, familyPhotoTex, muralTex, headstoneTex, phoneScreenTex, limb, bar, woodPole, orangeTape,
  fence, hideWardrobe, car, tomb, emptyVault, candleGroup, bellGroup, backpackGroup, recorderGroup, cameraGroup, walkmanGroup,
  tapesGroup, paperGroup, radioGroup, thermosGroup, cellsGroup, phoneGroup, flashlightGroup, crowbarGroup, coatGroup,
  coatFloorGroup, rattleGroup, glassCup, jarGroup, abajurGroup, binocularsGroup, headlampGroup, cassette, candlesPack, charSlot,
} from './levelKit';
import type { LevelCtx, LevelData, HideSpot, Oratorio } from '../game/types';
import type { MatKey } from './materials';

type V3 = THREE.Vector3;
const V = (x: number, y: number, z: number): V3 => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
/** rotação que leva o +Z local para a direção (dx, dz) do mundo */
const faceDir = (dx: number, dz: number): number => Math.atan2(dx, dz);
/** yaw de câmera (Player.lookYaw) para olhar de `a` para `b` */
export const yawTo = (a: V3, b: V3): number => Math.atan2(-(b.x - a.x), -(b.z - a.z));

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

// ------------------------------------------------------------------ helpers de casa (coordenadas locais)
interface HX { s: HouseSpec; p(lx: number, lz: number, dy?: number): V3; r(lr?: number): number; y: number; ceil: number }
function hx(s: HouseSpec): HX {
  const c = Math.cos(s.rot), sn = Math.sin(s.rot);
  return {
    s,
    p: (lx, lz, dy = 0) => V(s.x + lx * c + lz * sn, s.y + dy, s.z - lx * sn + lz * c),
    r: (lr = 0) => s.rot + lr,
    y: s.y,
    ceil: s.y + s.h,
  };
}
// direções locais de "frente" de um móvel (o +Z do móvel aponta para…)
const F = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 } as const;

const door = (side: Side, at: number, id: string, o: { open?: number; locked?: boolean; boarded?: boolean; w?: number; h?: number; hingeLeft?: boolean } = {}): Opening =>
  ({ side, at, w: o.w ?? 1.0, h: o.h ?? 2.15, kind: 'door', door: { id, open: o.open ?? 0, locked: o.locked, boarded: o.boarded, hingeLeft: o.hingeLeft } });
const win = (side: Side, at: number, o: { w?: number; h?: number; sill?: number; shutter?: Opening['shutter']; bars?: boolean } = {}): Opening =>
  ({ side, at, w: o.w ?? 1.1, h: o.h ?? 1.2, sill: o.sill ?? 0.95, kind: 'window', shutter: o.shutter ?? 'none', bars: o.bars });
const gap = (side: Side, at: number, w = 1.0, h = 2.2): Opening => ({ side, at, w, h, kind: 'gap' });

/** altura média do terreno bruto sob uma planta */
function groundOf(x: number, z: number, w: number, d: number, rot: number): number {
  let a = 0, n = 0;
  for (const [u, v] of [[0, 0], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0, 0.5], [0, -0.5]]) {
    const p = loc(x, z, rot, u * w, v * d);
    a += rawHeightAt(p.x, p.z); n++;
  }
  return a / n;
}

// ------------------------------------------------------------------ fontes de luz (pool)
interface LSrc { id: string; pos: V3; color: THREE.Color; base: number; dist: number; on: boolean; k: number; flicker: number; glow: THREE.Object3D[] }

export async function buildLevel(ctx: LevelCtx): Promise<LevelData> {
  const { ph, mats, quality } = ctx;
  const low = quality === 'low';
  const prog = (k: number) => ctx.onProgress?.(k);
  const root = new THREE.Group();
  root.name = 'level';
  ctx.scene.add(root);
  const world = new World();
  const b = new Builder(ph);
  const rng = mulberry32(1994);
  const rngT = mulberry32(4991); // só a forma dos galhos (não mexe na sequência de `rng`)
  const get = (k: MatKey) => mats.get(k);

  const P: Record<string, V3> = {};
  const props: Record<string, THREE.Object3D> = {};
  const hides: HideSpot[] = [];
  const oratorios: Oratorio[] = [];
  const pt = (k: string, v: V3): V3 => { P[k] = v.clone(); return P[k]; };

  // =====================================================================================================
  // 1. PLANTAS (antes do terreno): casas, platôs e caminhos
  // =====================================================================================================
  const specs: HouseSpec[] = [];
  const base = (id: string, x: number, z: number, rot: number, w: number, d: number, h: number, ground: number, o: Partial<HouseSpec>): HouseSpec => {
    const s: HouseSpec = {
      id, x, z, rot, w, d, h, y: ground + (o.plinth ?? 0.25), floor: 'wood', ceiling: true, roof: 'gable', ridge: 'x', tint: 0xc9c0aa, openings: [], ...o,
    };
    specs.push(s);
    return s;
  };
  const flat = (s: HouseSpec, ground: number, feather = 2.6, pad = 0.9) =>
    addFlat({ x: s.x, z: s.z, w: s.w + pad * 2, d: s.d + pad * 2, rot: s.rot, y: ground, feather });

  // --- Rua Direita: fileira norte (frentes para +Z em z = -6), fileira sul (frentes para -Z em z = +6)
  const gN = (groundOf(-30, -10, 50, 8, 0) + groundOf(4, -10, 24, 8, 0)) / 2;
  const gS = (groundOf(-25, 10, 34, 8, 0) + groundOf(0, 10, 20, 8, 0)) / 2;

  const casaN1 = base('casa_n1', -40, -10, 0, 7, 8, 3.0, gN, {
    tint: 0xaab5ba, shared: ['e'],
    openings: [door('s', -1.2, 'n1_front', { locked: true }), win('s', 1.8, { shutter: 'closed' }), win('n', 0, { shutter: 'boarded' })],
  });
  const casaN2 = base('casa_n2', -32.5, -10, 0, 8, 8, 3.15, gN, {
    tint: 0xc8bc9f, shared: ['w', 'e'],
    openings: [door('s', 0.8, 'n2_front', { locked: true }), win('s', -2.2, { shutter: 'torn' }), win('n', 1, { shutter: 'boarded' })],
  });
  const venda = base('venda', -23.5, -10.5, 0, 10, 9, 3.3, gN, {
    tint: 0xd9d3c1, shared: ['w'],
    hatch: { x: -1.5, z: 3.75, w: 0.9, d: 0.6 },
    openings: [
      door('s', -1.5, 'venda_front', { w: 1.1 }),
      win('s', -3.9, { shutter: 'torn', sill: 0.9 }),
      win('s', 3.4, { shutter: 'closed', sill: 0.9 }),
      { side: 'e', at: 2.0, w: 1.0, h: 2.3, sill: 0.22, kind: 'window', shutter: 'broken' }, // janela baixa arrombada: dá para passar de pé
      door('n', -2.5, 'venda_back', { open: 0.55 }),
      win('n', 3.0, { shutter: 'boarded', sill: 1.1, w: 0.8, h: 0.8 }),
    ],
    partitions: [
      { axis: 'x', at: -1.0, from: -5, to: 0.5, door: { at: -2.5, w: 0.9, id: 'venda_deposito', open: 0.7 } },
      { axis: 'x', at: -1.0, from: 0.5, to: 5, door: { at: 2.8, w: 0.9, id: 'venda_quartinho', open: 0.0 } },
      { axis: 'z', at: 0.5, from: -4.5, to: -1.0 },
    ],
  });
  const ruinaN3 = base('ruina_n3', -13, -9.5, 0, 8, 7, 2.6, gN, {
    roof: 'none', ceiling: false, tint: 0xb3ab99, floor: 'wood',
    openings: [gap('s', -1, 1.2, 2.1), win('s', 2.2, { shutter: 'none' }), win('n', -1.5, { shutter: 'none' })],
  });
  const posto = base('posto', -2, -10, 0, 9, 8, 3.1, gN, {
    roof: 'flat', floor: 'tile', tint: 0xc3cdbf,
    openings: [
      door('s', 0, 'posto_front', { w: 1.2, open: 0.0 }),
      win('s', -3, { bars: true, sill: 1.0 }), win('s', 3, { bars: true, sill: 1.0, shutter: 'torn' }),
      win('n', 2.6, { bars: true, sill: 1.2, w: 0.9, h: 0.9 }),
    ],
    partitions: [{ axis: 'x', at: -0.5, from: -4.5, to: 4.5, door: { at: -2.5, w: 0.9, id: 'posto_inner', open: 0.95 } }],
  });
  const casaN5 = base('casa_n5', 10, -10, 0, 8, 8, 3.0, gN, {
    roof: 'broken', tint: 0xb6a895,
    openings: [door('s', -1.5, 'n5_front', { open: 1 }), win('s', 1.8, { shutter: 'torn' }), win('e', 0, { shutter: 'closed' }), win('n', -1, { shutter: 'boarded' })],
  });
  const ruinaS1 = base('ruina_s1', -38, 9.5, Math.PI, 8, 7, 2.7, gS, {
    roof: 'none', ceiling: false, tint: 0xa9a28f,
    openings: [gap('s', 0.5, 1.2, 2.1), win('s', -2.4), win('n', 1.5)],
  });
  const escola = base('escola', -25.5, 10, Math.PI, 11, 8, 3.4, gS, {
    floor: 'tile', tint: 0xd5ccb3,
    openings: [
      door('s', 0, 'escola_front', { open: 0.35, w: 1.1 }),
      win('s', -3.5, { shutter: 'broken', sill: 1.0 }), win('s', 3.5, { shutter: 'torn', sill: 1.0 }),
      win('n', -3, { w: 1.2, sill: 1.0 }), win('n', 0, { w: 1.2, sill: 1.0, shutter: 'broken' }), win('n', 3, { w: 1.2, sill: 1.0 }),
    ],
  });
  const casaS3 = base('casa_s3', -13, 10, Math.PI, 8, 8, 3.0, gS, {
    tint: 0xa6b1a3,
    openings: [door('s', -2.0, 'casa_s3_front', { open: 0.6 }), win('s', 2.2, { shutter: 'closed' }), win('n', -2, { shutter: 'torn' })],
    partitions: [{ axis: 'z', at: 0.5, from: -4, to: 4, door: { at: 1.5, w: 0.9, id: 'casa_s3_inner', open: 0.8 } }],
  });
  const ruinaS4 = base('ruina_s4', -1, 9.5, Math.PI, 8, 7, 2.5, gS, {
    roof: 'none', ceiling: false, tint: 0xb1a790, floor: 'earth',
    openings: [gap('s', 1, 1.3, 2.0), win('s', -2.3), win('e', 0)],
  });
  addFlat({ x: -24, z: -10.5, w: 42, d: 11, rot: 0, y: gN, feather: 2.6 }); // fileira geminada inteira num só nível
  for (const s of [ruinaN3, posto, casaN5]) flat(s, gN);
  addFlat({ x: -26, z: 10, w: 30, d: 10, rot: 0, y: gS, feather: 2.6 });
  flat(ruinaS4, gS);
  void casaN1; void casaN2; void ruinaS1;

  // --- Igreja Matriz (fachada para leste, olhando a Rua Direita) e torre no canto NE
  const gC = groundOf(-64, -2, 22, 16, 0);
  const church = base('church', -66, 0, Math.PI / 2, 10, 18, 7.5, gC, {
    floor: 'tile', plinth: 0.45, ridge: 'z', tint: 0xd8d2c2,
    openings: [
      door('s', 0, 'church_main', { w: 1.8, h: 3.2, open: 1 }),
      win('e', -5.5, { sill: 2.6, h: 2.4, w: 1.1 }), win('e', -1.5, { sill: 2.6, h: 2.4, w: 1.1, shutter: 'broken' }), gap('e', 7.0, 1.0, 2.3),
      win('w', -5.5, { sill: 2.6, h: 2.4, w: 1.1 }), win('w', -1.5, { sill: 2.6, h: 2.4, w: 1.1 }), win('w', 3.5, { sill: 2.6, h: 2.4, w: 1.1, shutter: 'broken' }),
      win('n', 0, { sill: 4.0, h: 1.6, w: 0.9 }),
    ],
  });
  const tower = base('tower', -59, -7.3, 0, 4.6, 4.6, 13, gC, {
    floor: 'tile', plinth: 0.45, ridge: 'x', tint: 0xd2ccbc,
    openings: [
      gap('s', 0, 1.0, 2.3),
      win('e', -1.45, { sill: 10.75, h: 1.35, w: 1.0 }),
      win('n', 0, { sill: 10.6, h: 1.6, w: 1.4 }), win('w', 0, { sill: 10.6, h: 1.6, w: 1.4 }),
      win('e', 1.3, { sill: 4.6, h: 0.7, w: 0.3 }), win('w', -1.2, { sill: 2.8, h: 0.7, w: 0.3 }), win('n', 1.2, { sill: 7.2, h: 0.7, w: 0.3 }),
    ],
  });
  addFlat({ x: -63, z: -2, w: 26, d: 19, rot: 0, y: gC, feather: 4 });

  // --- Casa dos Valadares (rua de cima, NW, um pouco mais alta)
  const gVal = groundOf(-14, -50, 11, 9, 0) + 1.6;
  const valadares = base('valadares', -14, -50, 0, 11, 9, 3.0, gVal, {
    tint: 0xc5b59b,
    openings: [
      door('s', -1, 'val_front'), win('s', -3.6, { shutter: 'torn' }), win('s', 3.0, { shutter: 'none' }),
      win('e', 2.2, { shutter: 'none', sill: 0.9 }), win('w', 3.6, { shutter: 'closed' }),
      door('n', -3.5, 'val_back', { open: 0.2 }), win('n', 2.5, { shutter: 'boarded' }),
    ],
    partitions: [
      { axis: 'z', at: -1.7, from: 0, to: 4.5, door: { at: 2.2, w: 0.9, id: 'val_sala', open: 0.85 } },
      { axis: 'z', at: -1.7, from: -4.5, to: 0, door: { at: -2.2, w: 0.9 } },
      { axis: 'z', at: -0.3, from: 0, to: 4.5, door: { at: 2.0, w: 0.9, id: 'val_quarto', open: 0.3, swing: -1 } },
      { axis: 'z', at: -0.3, from: -4.5, to: 0, door: { at: -2.2, w: 0.9, id: 'val_pais', open: 0.5, swing: -1 } },
      { axis: 'x', at: 0, from: -5.5, to: -1.7 },
      { axis: 'x', at: 0, from: -0.3, to: 5.5 },
    ],
  });
  flat(valadares, gVal, 14, 1.5);

  // --- Guarita do vigia (NE, margem alta) e plataforma da concessionária
  const gG = rawHeightAt(88, -113);
  addFlat({ x: 89, z: -113.5, w: 36, d: 15, rot: 0, y: gG, feather: 5 });
  const guarita = base('guarita', 88, -112, 0, 3.4, 3.0, 2.6, gG, {
    roof: 'none', ceiling: false, floor: 'tile', noSediment: true, tint: 0xd8d4c6, plinth: 0.15,
    openings: [door('s', -0.7, 'guarita_door', { open: 1, w: 0.9 }), win('s', 0.85, { sill: 1.0, w: 0.9, h: 1.0 }), win('w', 0, { sill: 1.0, w: 1.0, h: 1.0 }), win('e', 0, { sill: 1.0, w: 1.0, h: 1.0 })],
  });

  // --- Pau a pique (chão de terra batida: ela não pisa)
  const ppSpec = (id: string, x: number, z: number, rot: number) => {
    const g = groundOf(x, z, 5, 4.5, rot);
    const s = base(id, x, z, rot, 5, 4.5, 2.5, g, {
      floor: 'earth', ceiling: false, tint: 0x8b7458, plinth: 0.12,
      openings: [gap('s', -0.8, 0.9, 1.9), win('s', 1.3, { w: 0.6, h: 0.6, sill: 1.0 }), win('e', 0, { w: 0.6, h: 0.6, sill: 1.0, shutter: 'closed' })],
    });
    flat(s, g, 2.5);
    return s;
  };
  const pp1 = ppSpec('paupique_1', 33, -36, 0.35);
  const pp2 = ppSpec('paupique_2', 16, 50, -0.25);

  // --- Capela do cemitério (frente para o norte)
  const gCap = groundOf(-38.5, 59, 5, 7, Math.PI);
  const capela = base('capela', -38.5, 59, Math.PI, 5, 7, 3.2, gCap, {
    floor: 'tile', ridge: 'z', tint: 0xd0c9b6, plinth: 0.3,
    openings: [door('s', 0, 'capela_door', { open: 0.5, w: 1.1 }), win('e', 0.5, { w: 0.5, h: 0.9, sill: 1.4 }), win('w', 0.5, { w: 0.5, h: 0.9, sill: 1.4, shutter: 'broken' })],
  });
  flat(capela, gCap, 2.5);

  // --- Casa de Dona Zilá (a mais baixa, na beira do leito velho; frente para o norte, pregada)
  const gZ = groundOf(-6, 90, 8, 7, Math.PI);
  const zila = base('zila', -6, 90, Math.PI, 8, 7, 2.9, gZ, {
    floor: 'tile', ridge: 'z', tint: 0xa8ab9c, atticFloor: true,
    hatch: { x: 0, z: 0.0, w: 1.0, d: 2.9 },
    openings: [
      door('s', 0, 'zila_front', { boarded: true, locked: true }),
      win('s', -2.5, { shutter: 'boarded' }), win('s', 2.4, { shutter: 'boarded', w: 0.8, h: 0.8, sill: 1.1 }),
      { side: 'n', at: 0, w: 1.0, h: 2.25, sill: 0.3, kind: 'window', shutter: 'torn' }, // janela dos fundos (tábuas arrancadas): passa de pé
      win('e', -1.6, { w: 1.0, h: 1.1, sill: 0.95 }),
      win('w', 1.8, { shutter: 'boarded' }),
    ],
    partitions: [
      { axis: 'z', at: -0.6, from: -3.5, to: 1.5, door: { at: -2.4, w: 0.85, id: 'zila_quarto', open: 0.6 } },
      { axis: 'z', at: 0.6, from: -3.5, to: 1.5, door: { at: -2.4, w: 0.85, id: 'zila_cozinha', open: 0.75, swing: -1 } },
      { axis: 'x', at: 0, from: -4, to: -0.6, door: { at: -2.3, w: 0.85 } },
    ],
  });
  flat(zila, gZ, 3);

  // --- caminhos
  addPath({ pts: [[-56, -0.5], [-30, 0], [0, 0], [26, -0.5], [38, -2]], width: 8 }); // Rua Direita
  addPath({ pts: [[124, -116], [104, -115], [86, -106], [80, -92], [66, -72], [52, -50], [44, -30], [40, -12], [34, -3]], width: 5 }); // estrada velha
  addPath({ pts: [[-50, -9], [-42, -22], [-30, -34], [-20, -42], [-15, -45.5]], width: 3.5 }); // rua de cima
  addPath({ pts: [[-25, -16], [-19, -30], [-15, -45]], width: 2 }); // trilho dos fundos da venda
  addPath({ pts: [[-48, 8], [-50, 30], [-54, 48]], width: 3 }); // praça → cemitério
  void pp1; void pp2;

  prog(0.08);
  await tick();

  // =====================================================================================================
  // 2. TERRENO
  // =====================================================================================================
  root.add(buildTerrain(ph, mats.terrain, 2));
  const gy = (x: number, z: number): number => heightAt(x, z);
  const gp = (x: number, z: number, dy = 0): V3 => V(x, gy(x, z) + dy, z);
  prog(0.2);
  await tick();

  // =====================================================================================================
  // 3. CASAS
  // =====================================================================================================
  for (const s of specs) buildHouse(world, b, s, root, get);
  // guarita: laje própria (sem nó da criatura: ela nunca sobe até o Miro) e zona coberta
  {
    const G = hx(guarita);
    const c = G.p(0, 0.25, guarita.h + 0.08);
    b.box('concrete', c.x, c.y, c.z, guarita.w + 0.6, 0.16, guarita.d + 1.1, 0, { color: 0x77736b, collide: 'stone' });
    const z = world.zones.find((q) => q.id === 'guarita');
    if (z) z.roofed = true;
  }
  prog(0.3);
  await tick();

  // =====================================================================================================
  // 4. ORATÓRIOS
  // =====================================================================================================
  interface OraRec { id: string; ora: Oratorio; flame: THREE.Object3D; group: THREE.Object3D }
  const oraRecs: OraRec[] = [];
  const addOratorio = (id: string, x: number, z: number, lookX: number, lookZ: number, stone: boolean): void => {
    const y = gy(x, z) - 0.05;
    const rot = faceDir(lookX - x, lookZ - z);
    const cp = oratorio(b, x, y, z, rot, stone);
    // base de pedra para não flutuar em terreno inclinado
    b.box(stone ? 'stone' : 'plaster', x, y - 0.25, z, 0.85, 0.5, 0.7, rot, { color: stone ? 0x7a746a : 0xa8a092 });
    const ora: Oratorio = { id, candle: cp.clone(), lit: false, radius: 8 };
    oratorios.push(ora);
    const { group, flame } = candleGroup();
    group.position.copy(cp);
    group.visible = false;
    root.add(group);
    props['candle_' + id] = group;
    oraRecs.push({ id, ora, flame, group });
    const f = loc(x, z, rot, 0, 1.1);
    pt(id, gp(f.x, f.z));
    pt(id + '_candle', cp);
    // flores secas e tocos de vela velhos aos pés
    for (let i = 0; i < 3; i++) {
      const q = loc(x, z, rot, (rng() - 0.5) * 0.5, 0.42 + rng() * 0.1);
      b.cyl('candle', q.x, y + 0.02, q.z, 0.02, 0.018, 0.04 + rng() * 0.06, 6, { color: 0x7d7464 });
    }
  };
  addOratorio('ora_estrada', 57, -70, 64, -68, true);
  addOratorio('ora_rua', 40, 10, 33, 2, false);
  addOratorio('ora_praca', -52, 12, -47, 4, false);
  addOratorio('ora_valadares', -30, -30, -36, -26, false);
  addOratorio('ora_barro', -18, 42, -14, 34, false);
  addOratorio('ora_pedra', -34, 78, -40, 72, true);
  prog(0.36);

  // =====================================================================================================
  // 5. HELPERS DE MÓVEIS E ESCONDERIJOS
  // =====================================================================================================
  const wardrobeHide = (id: string, H: HX, lx: number, lz: number, lr: number, label = 'Esconder no armário', color?: number): void => {
    const p = H.p(lx, lz);
    const r = H.r(lr);
    hideWardrobe(b, p.x, p.y, p.z, r, color);
    const ex = H.p(lx + Math.sin(lr) * 0.95, lz + Math.cos(lr) * 0.95);
    hides.push({ id, pos: p.clone(), yaw: r + Math.PI, exit: ex, label, eye: 1.55 });
    pt('hide_' + id, p);
  };
  const bedHide = (id: string, H: HX, lx: number, lz: number, lr: number, w = 0.9, l = 1.9, child = false, exSide = 1): void => {
    const p = H.p(lx, lz);
    const r = H.r(lr);
    bed(b, p.x, p.y, p.z, r, w, l, child);
    const dx = Math.cos(lr) * exSide, dz = -Math.sin(lr) * exSide; // sai pelo lado do quarto (exSide = -1: lado oposto)
    const ex = H.p(lx + dx * (w / 2 + 0.55), lz + dz * (w / 2 + 0.55));
    hides.push({ id, pos: p.clone(), yaw: yawTo(p, ex), exit: ex, label: 'Esconder debaixo da cama', eye: 0.24 }); // olha para o lado de saída
    pt('hide_' + id, p);
  };
  const crouchHide = (id: string, H: HX, lx: number, lz: number, lookLx: number, lookLz: number, exLx: number, exLz: number, label: string): void => {
    const p = H.p(lx, lz);
    const look = H.p(lookLx, lookLz);
    hides.push({ id, pos: p.clone(), yaw: yawTo(p, look), exit: H.p(exLx, exLz), label, eye: 0.95 });
    pt('hide_' + id, p);
  };
  const addProp = (key: string, o: THREE.Object3D, pos: V3, rotY = 0): THREE.Object3D => {
    o.position.copy(pos);
    o.rotation.y = rotY;
    o.name = key;
    root.add(o);
    props[key] = o;
    return o;
  };
  /** objeto montado no Builder próprio (dinâmico, poucas malhas) */
  const builtProp = (key: string, fn: (bb: Builder) => void, pos: V3, rotY = 0): THREE.Group => {
    const g = new THREE.Group();
    const bb = new Builder(null);
    fn(bb);
    bb.build(get, g);
    for (const m of g.children) { m.matrixAutoUpdate = true; }
    addProp(key, g, pos, rotY);
    return g;
  };
  const paperTex = (lines: string[], seedW = 256, seedH = 160) => handTextTex(lines, '#d8cfb6', '#1c2232', seedW, seedH, 'italic 24px serif');

  // =====================================================================================================
  // 6. INTERIORES
  // =====================================================================================================

  // ---------------- VENDA DO SEU TONHO (assoalho de tábua; base da Lúcia; quartinho do Miro)
  {
    const H = hx(venda);
    const y = H.y;
    counter(b, H.p(1.8, 1.25).x, y, H.p(1.8, 1.25).z, H.r(0), 3.0);
    // balança e potes no balcão
    { const q = H.p(0.8, 1.25); b.box('rust', q.x, y + 1.12, q.z, 0.3, 0.16, 0.22, H.r(0.2), { color: 0x6a6a5a }); }
    { const q = H.p(2.9, 1.3); b.cyl('glass', q.x, y + 1.05, q.z, 0.09, 0.08, 0.22, 8, { color: 0x6d8a7a }); }
    shelf(b, H.p(-0.8, -0.78).x, y, H.p(-0.8, -0.78).z, H.r(F.s), 2.0, 2.0, 0x56473a, true, rng);
    shelf(b, H.p(4.6, -0.2).x, y, H.p(4.6, -0.2).z, H.r(F.w), 1.0, 1.8, 0x4e4034, true, rng);
    // sacos e caixotes
    for (const [lx, lz] of [[3.9, 3.7], [4.3, 3.0], [-3.4, 3.9]] as const) { const q = H.p(lx, lz); crate(b, q.x, y, q.z, H.r(rng() * 0.5), 0.5 + rng() * 0.15); }
    { const q = H.p(-3.0, -3.6); barrel(b, q.x, y, q.z); }
    { const q = H.p(-4.2, -3.4); barrel(b, q.x, y, q.z); }
    for (const [lx, lz] of [[-1.2, -3.9], [-0.6, -3.5], [-1.6, -2.0]] as const) { const q = H.p(lx, lz); crate(b, q.x, y, q.z, H.r(rng()), 0.55); }
    shelf(b, H.p(-4.55, -2.2).x, y, H.p(-4.55, -2.2).z, H.r(F.e), 1.6, 1.9, 0x4a3d31, true, rng);
    { const q = H.p(-2.2, 2.4); chair(b, q.x, y, q.z, H.r(1.9), true); }
    { const q = H.p(0.3, 3.3); table(b, q.x, y, q.z, H.r(0.15), 0.9, 0.7, 0.75, 0x5b4838); }
    { const q = H.p(1.0, 3.6); chair(b, q.x, y, q.z, H.r(Math.PI + 0.3)); }
    debris(b, H.p(3, 2).x, y, H.p(3, 2).z, 1.6, 10, rng);
    // canto da Lúcia: colchonete, saco de dormir, lampião de camping (apagado)
    { const q = H.p(3.3, 3.25); b.box('fabric', q.x, y + 0.03, q.z, 1.85, 0.05, 0.62, H.r(0), { color: 0x2f4a5a, cast: false }); }
    { const q = H.p(3.0, 3.25); b.box('fabric', q.x, y + 0.1, q.z, 1.3, 0.14, 0.55, H.r(0.04), { color: 0x6a3a28 }); }
    { const q = H.p(4.45, 3.9); b.cyl('metal', q.x, y, q.z, 0.07, 0.06, 0.24, 8, { color: 0x3a5a3a }); }
    pt('venda_mat', H.p(3.3, 2.6));
    addProp('lucia_backpack', backpackGroup(), H.p(2.15, 3.55), H.r(-0.4));
    addProp('recorder', recorderGroup(), H.p(2.75, 3.1, 0.06), H.r(0.6));
    addProp('lucia_camera', cameraGroup(), H.p(1.75, 3.3), H.r(1.2));
    addProp('venda_note', paperGroup(paperTex(['Base.', 'Volto pra dormir.', '— L.'])), H.p(2.3, 1.3, 1.055), H.r(0.25));
    pt('venda_backpack', H.p(2.15, 3.55));
    pt('venda_note', H.p(2.3, 1.3, 1.055));
    // tabela da Copa pintada a cal no muro da frente (lado de fora), ao lado da porta
    decal(root, copaTex(), 2.6, 1.5, H.p(0.9, 4.512, 1.55), H.r(0), { transparent: true });
    pt('copa_wall', H.p(0.9, 6.0));
    decal(root, signTex(['VENDA DO TONHO', 'SECOS E MOLHADOS'], '#b9ad8c', '#3a2e22', 256, 96), 2.0, 0.6, H.p(-1.5, 4.512, 2.7), H.r(0), { transparent: false, opacity: 0.85 });
    // pegadas e mãos de lama no forro (diagonal manca), e a continuação (E4) no depósito
    decal(root, ceilingPrintsTex(31), 3.6, 3.6, H.p(1.3, 1.8, venda.h - 0.012), H.r(0), { pitch: Math.PI / 2 });
    pt('venda_prints', H.p(1.3, 1.8, venda.h));
    const e4 = decal(root, ceilingPrintsTex(47), 2.8, 2.8, H.p(-2.4, -2.8, venda.h - 0.012), H.r(0.6), { pitch: Math.PI / 2 });
    e4.visible = false; props.e4_prints = e4;
    pt('e4_prints', H.p(-2.4, -2.8, venda.h));
    pt('venda_hatch', H.p(-1.5, 3.75, venda.h));
    pt('venda', H.p(-1.5, 5.4, -0.25).setY(gy(H.p(-1.5, 5.4).x, H.p(-1.5, 5.4).z)));
    pt('venda_inside', H.p(-1.5, 3.4));
    pt('venda_front_door', H.p(-1.5, 4.15));
    pt('venda_counter', H.p(1.8, 0.35));
    pt('venda_window', H.p(4.3, 2.0));
    { const o = H.p(6.0, 2.0); pt('venda_window_out', V(o.x, gy(o.x, o.z), o.z)); }
    // degrau de caixote do lado de fora da janela quebrada (passagem nos dois sentidos)
    {
      // caixote encostado na parede e um tijolo/pedra mais baixo: degraus ≤ 0.25 m do barro ao peitoril
      const o = H.p(5.45, 2.0); const yy = gy(o.x, o.z); const top = y + 0.22;
      const h1 = Math.max(0.1, (top - yy) / 2 + 0.02);
      b.box('planks', o.x, yy + h1 / 2 - 0.02, o.z, 0.55, h1 + 0.02, 0.75, H.r(0), { color: 0x5d4c3a, collide: 'wood' });
      const o2 = H.p(5.95, 2.0); const yy2 = gy(o2.x, o2.z); const h2 = Math.max(0.06, (yy + h1 - yy2) / 2);
      if (yy + h1 - yy2 > 0.24) b.box('stone', o2.x, yy2 + h2 / 2 - 0.02, o2.z, 0.45, h2 + 0.02, 0.6, H.r(0.1), { color: 0x6a6258, collide: 'stone' });
    }
    pt('venda_quartinho', H.p(2.8, -1.6));
    pt('venda_deposito', H.p(-2.4, -2.6));
    pt('venda_back_door', H.p(-2.5, -3.9));
    { const o = H.p(-2.5, -5.6); pt('venda_back_out', V(o.x, gy(o.x, o.z), o.z)); }
    // E14: copo na beirada da prateleira
    addProp('e14_glass', glassCup(), H.p(-0.25, -0.64, 1.04), 0);
    pt('e14_glass', H.p(-0.25, -0.64, 1.04));
    pt('e14_glass_floor', H.p(-0.1, -0.15, 0.0));
    pt('e7_drip_venda', H.p(0.2, 2.6));
    // esconderijos: armário a ~4 m da porta (Susto 3) e atrás do balcão
    wardrobeHide('venda_armario', H, -4.35, 1.6, F.e);
    crouchHide('venda_balcao', H, 2.6, 0.55, 2.6, 2.5, 3.8, 0.3, 'Esconder atrás do balcão');
    // quartinho do Miro: catre, garrafa térmica derramada, remédio, mesinha
    { const q = H.p(3.95, -2.75); catre(b, q.x, y, q.z, H.r(0)); }
    pt('miro_body', H.p(3.95, -2.75, 0.47));
    pt('miro_body_head', H.p(3.95, -3.45, 0.47)); // cabeceira do catre (o rosto fica no fundo do quartinho)
    addProp('miro_thermos', thermosGroup(true), H.p(2.9, -2.1), H.r(0.7));
    { const q = H.p(3.2, -1.7); b.cyl('glass', q.x, y + 0.035, q.z, 0.03, 0.03, 0.08, 8, { color: 0x6a4a20, rx: Math.PI / 2 }); }
    { const q = H.p(1.3, -3.9); table(b, q.x, y, q.z, H.r(0), 0.6, 0.45, 0.65, 0x4a3b2e); }
    { const q = H.p(1.3, -3.9); b.cyl('candle', q.x, y + 0.65, q.z, 0.02, 0.02, 0.05, 6, { color: 0x8a8070 }); }
    // caderninho do Miro (S4): no bolso do casaco dele; o ponto marca o catre
    const nb = new THREE.Group();
    nb.add(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.012, 0.11), pmat(0x3a2a20, 0.8)));
    addProp('miro_notebook', nb, H.p(3.6, -2.4, 0.52), H.r(0.3));
    pt('miro_notebook', H.p(3.6, -2.4, 0.52));
    // lanterna de cabeça do Miro, acesa, caída do lado de fora da porta dos fundos
    {
      const o = H.p(-2.1, -5.3);
      const hl = headlampGroup(glowMat(0xfff0c8, 1, false));
      const g = addProp('miro_headlamp', hl.group, V(o.x, gy(o.x, o.z) + 0.01, o.z), H.r(Math.PI + 0.5));
      hl.lens.visible = false;
      g.userData.lens = hl.lens;
      pt('miro_headlamp', V(o.x, gy(o.x, o.z), o.z));
    }
  }

  // ---------------- CASAS DA RUA (mobília leve)
  {
    const H = hx(casaN5);
    const y = H.y;
    bedHide('casa_n5_cama', H, 2.7, -2.4, 0, 0.9, 1.9, false, -1);
    wardrobeHide('casa_n5_armario', H, -3.5, -1.5, F.e);
    { const q = H.p(0.3, 1.0); table(b, q.x, y, q.z, H.r(0.3)); }
    { const q = H.p(-0.5, 1.6); chair(b, q.x, y, q.z, H.r(2.2), true); }
    { const q = H.p(1.2, 0.2); chair(b, q.x, y, q.z, H.r(-0.4)); }
    debris(b, H.p(0.5, -0.5).x, y, H.p(0.5, -0.5).z, 2.2, 14, rng);
    pt('e3_door', H.p(-1.5, 4.6));
  }
  {
    const H = hx(casaS3);
    const y = H.y;
    bedHide('casa_s3_cama', H, 2.6, -2.2, 0, 0.9, 1.9, false, -1);
    wardrobeHide('casa_s3_armario', H, 3.5, 1.2, F.w);
    { const q = H.p(-1.8, 0.5); table(b, q.x, y, q.z, H.r(0)); }
    { const q = H.p(-1.8, 1.3); chair(b, q.x, y, q.z, H.r(Math.PI)); }
    { const q = H.p(-2.6, -0.3); chair(b, q.x, y, q.z, H.r(0.6), true); }
    shelf(b, H.p(-3.6, -2).x, y, H.p(-3.6, -2).z, H.r(F.e), 1.4, 1.7, 0x4f4134, true, rng);
    pt('casa_s3', H.p(-2.0, 5.4).setY(gy(H.p(-2, 5.4).x, H.p(-2, 5.4).z)));
  }
  {
    // escola: carteiras viradas para o quadro (parede leste local), armário do professor
    const H = hx(escola);
    const y = H.y;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
      const lx = -3.6 + r * 1.6, lz = -2.2 + c * 1.9;
      if (rng() < 0.15) continue;
      const q = H.p(lx, lz);
      const fallen = rng() < 0.25;
      table(b, q.x, y, q.z, H.r(F.e + (rng() - 0.5) * 0.3), 0.6, 0.45, fallen ? 0.35 : 0.68, 0x5f4c3b);
      const cq = H.p(lx - 0.55, lz);
      chair(b, cq.x, y, cq.z, H.r(F.e + (rng() - 0.5) * 0.4), fallen);
    }
    { const q = H.p(4.0, 2.4); table(b, q.x, y, q.z, H.r(0.1), 1.3, 0.7, 0.78); }
    decal(root, handTextTex(['14/07/94 — quinta', 'Brasil x Itália: domingo!', 'quem dorme de barriga pra cima', 'a Pisadeira pisa'], '#25342b', '#d9ddd0', 512, 200, 'italic 30px serif'),
      3.0, 1.2, H.p(5.28, 0, 1.55), H.r(F.w), { transparent: false, opacity: 1 });
    wardrobeHide('escola_armario', H, -5.0, -3.0, F.e, 'Esconder no armário');
    debris(b, H.p(0, 0).x, y, H.p(0, 0).z, 3, 16, rng);
    pt('escola', H.p(0, 5.4).setY(gy(H.p(0, 5.4).x, H.p(0, 5.4).z)));
  }
  {
    // posto de saúde: recepção, maca, armário de ferro, pilha opcional na prateleira
    const H = hx(posto);
    const y = H.y;
    { const q = H.p(1.5, 1.1); table(b, q.x, y, q.z, H.r(0), 1.4, 0.7, 0.8, 0x6b6a62); }
    { const q = H.p(1.5, 1.8); chair(b, q.x, y, q.z, H.r(Math.PI + 0.2)); }
    { const q = H.p(-3.9, 1.6); pew(b, q.x, y, q.z, H.r(F.e), 2.2); }
    shelf(b, H.p(1.8, -0.27).x, y, H.p(1.8, -0.27).z, H.r(F.s), 1.8, 1.8, 0x7a786e, true, rng);
    { const q = H.p(2.8, -2.4); bed(b, q.x, y, q.z, H.r(F.e), 0.7, 1.9); }
    wardrobeHide('posto_armario', H, -4.0, -2.4, F.e, 'Esconder no armário', 0x6a6a64);
    shelf(b, H.p(0.5, -3.62).x, y, H.p(0.5, -3.62).z, H.r(F.s), 1.6, 1.8, 0x7a786e, true, rng);
    addProp('pickup_posto', cellsGroup(1), H.p(0.6, -3.56, 1.045), H.r(0.4));
    pt('pickup_posto', H.p(0.6, -3.56, 1.045));
    pt('posto', H.p(0, 5.2).setY(gy(H.p(0, 5.2).x, H.p(0, 5.2).z)));
    pt('posto_inner_door', H.p(-2.5, -0.5));
    decal(root, signTex(['POSTO DE SAÚDE'], '#d9e0d4', '#2a5a3a', 256, 64), 1.7, 0.42, H.p(0, 4.012, 2.62), H.r(0), { transparent: false, opacity: 0.8 });
    debris(b, H.p(0, -2).x, y, H.p(0, -2).z, 2.5, 10, rng);
  }
  // ruínas: entulho, vigas caídas
  for (const s of [ruinaN3, ruinaS1, ruinaS4]) {
    const H = hx(s);
    debris(b, H.p(0, 0).x, H.y, H.p(0, 0).z, 2.8, 26, rng);
    const a = H.p(-2, -1, 0.4), c = H.p(2.5, 1.2, 0.05);
    limb(b, 'planks', a, c, 0.09, 0.08, 4, 0x3f352c);
    const a2 = H.p(1, -2.5, 1.6), c2 = H.p(-1.5, 1.8, 0.05);
    limb(b, 'planks', a2, c2, 0.08, 0.07, 4, 0x463b31);
  }
  // casas fechadas (geminadas) — só entulho na porta
  for (const s of [casaN1, casaN2]) { const H = hx(s); debris(b, H.p(0, 4.8).x, gN, H.p(0, 4.8).z, 0.8, 5, rng); }

  // ---------------- IGREJA MATRIZ
  {
    const H = hx(church);
    const y = H.y;
    // bancos podres em duas colunas, voltados ao altar (oeste = -z local)
    for (let r = 0; r < 7; r++) for (const sx of [-1, 1]) {
      if (rng() < 0.12) continue;
      const lz = -4.0 + r * 1.35 + (rng() - 0.5) * 0.25;
      const lx = sx * 2.45 + (rng() - 0.5) * 0.3;
      const q = H.p(lx, lz);
      pew(b, q.x, y, q.z, H.r(Math.PI + (rng() - 0.5) * 0.18), 3.1, rng() < 0.35);
    }
    // presbitério, altar, santa sem rosto
    { const q = H.p(0, -7.65); b.box('stone', q.x, y + 0.15, q.z, 6.5, 0.3, 2.7, H.r(0), { color: 0x8c857a, collide: 'stone' }); }
    { const q = H.p(0, -7.4); b.box('stone', q.x, y + 0.3 + 0.5, q.z, 2.4, 1.0, 1.0, H.r(0), { color: 0xa39c8e, collide: 'stone' }); }
    { const q = H.p(0, -8.55); b.box('stone', q.x, y + 0.3 + 0.7, q.z, 0.7, 1.4, 0.45, H.r(0), { color: 0x9a9386, collide: 'stone' }); }
    { const q = H.p(0, -8.55); saint(b, q.x, y + 1.7, q.z, H.r(0), 2.2, true); pt('church_saint', V(q.x, y + 1.7, q.z)); }
    for (const sx of [-0.9, 0.9]) { const q = H.p(sx, -7.4); b.cyl('iron', q.x, y + 1.3, q.z, 0.05, 0.03, 0.35, 6, { color: 0x3a3226 }); b.cyl('candle', q.x, y + 1.65, q.z, 0.025, 0.025, 0.12, 6, { color: 0x8a8070 }); }
    crouchHide('igreja_altar', H, 0.8, -8.3, 0.8, -6.0, 2.2, -6.0, 'Esconder atrás do altar');
    pt('church_altar', H.p(0, -6.0));
    // lustre caído, entulho de telha
    { const q = H.p(0.4, -1.0); b.cyl('iron', q.x, y + 0.05, q.z, 0.55, 0.5, 0.1, 10, { color: 0x2c2620 }); }
    debris(b, H.p(0, 1).x, y, H.p(0, 1).z, 4, 30, rng);
    // degraus da fachada
    for (const [lz, top] of [[9.3, -0.15], [9.8, -0.3]] as const) { const q = H.p(0, lz); b.box('stone', q.x, y + top - 0.12, q.z, 3.2, 0.24, 0.5, H.r(0), { color: 0x857e72, collide: 'stone' }); }
    // cruz no alto da fachada
    { const q = H.p(0, 9.0); cross(b, q.x, y + church.h + 3.25, q.z, H.r(0), 1.3, 'iron'); }
    pt('igreja_door', H.p(0, 10.6).setY(gy(H.p(0, 10.6).x, H.p(0, 10.6).z)));
    pt('igreja_nave', H.p(0, 1));
    pt('tower_door', H.p(4.2, 7.0));
  }

  // ---------------- TORRE: escada de madeira em volta de um núcleo de alvenaria (degraus de 0,22 m)
  {
    const T = tower;
    const H = hx(T);
    const A = 2.1, C = 1.15, rise = 0.22, nT = 8, run = (2 * C) / nT, mid = (A + C) / 2, bw = A - C;
    const top = 5 * (nT + 1) * rise; // 9,9 m
    // núcleo
    { const q = H.p(0, 0); b.box('plaster', q.x, H.y + top / 2, q.z, 2 * C, top, 2 * C, T.rot, { color: 0xb5ad9c, collide: 'stone', uvScale: 2.2 }); }
    const col = 0x4b3d31;
    for (let k = 0; k < 5; k++) {
      const side = k % 4, hb = k * (nT + 1) * rise;
      for (let i = 1; i <= nT; i++) {
        const t = C - (i - 0.5) * run;
        const [u, v] = side === 0 ? [mid, t] : side === 1 ? [t, -mid] : side === 2 ? [-mid, -t] : [-t, mid];
        const q = H.p(u, v);
        const sx = side % 2 === 0 ? bw : run, sz = side % 2 === 0 ? run : bw;
        b.box('planks', q.x, H.y + hb + i * rise - 0.15, q.z, sx, 0.3, sz, T.rot, { color: col, collide: 'wood', uvScale: 1 });
      }
      const [cu, cv] = [[mid, -mid], [-mid, -mid], [-mid, mid], [mid, mid]][side];
      const q = H.p(cu, cv);
      b.box('planks', q.x, H.y + hb + (nT + 1) * rise - 0.15, q.z, bw, 0.3, bw, T.rot, { color: 0x45382d, collide: 'wood', uvScale: 1 });
      if (k === 1) pt('tower_mid', V(q.x, H.y + hb + (nT + 1) * rise, q.z));
    }
    // piso do topo: o vão em L sobre as duas últimas lances fica aberto (pé-direito ≥ 2,2 m na escada), com guarda-corpo
    { const q = H.p((-A + C) / 2, (-A + C) / 2); b.box('floorwood', q.x, H.y + top - 0.06, q.z, A + C, 0.12, A + C, T.rot, { color: 0x7a6a58, collide: 'wood' }); }
    { const q = H.p(-mid, mid); b.box('floorwood', q.x, H.y + top - 0.06, q.z, bw, 0.12, bw, T.rot, { color: 0x7a6a58, collide: 'wood' }); }
    { const q = H.p(C - 0.04, 0); b.box('planks', q.x, H.y + top + 0.95, q.z, 0.06, 0.06, 2 * C, T.rot, { color: 0x3c3128 }); b.collider(q.x, H.y + top + 0.5, q.z, 0.08, 1.0, 2 * C, T.rot, 'wood'); }
    { const q = H.p(0, C - 0.04); b.box('planks', q.x, H.y + top + 0.95, q.z, 2 * C, 0.06, 0.06, T.rot, { color: 0x3c3128 }); b.collider(q.x, H.y + top + 0.5, q.z, 2 * C, 1.0, 0.08, T.rot, 'wood'); }
    for (const [u, v] of [[C - 0.04, -C], [C - 0.04, C - 0.04], [-C, C - 0.04], [0, C - 0.04], [C - 0.04, 0]]) { const q = H.p(u, v); b.box('planks', q.x, H.y + top + 0.48, q.z, 0.06, 0.96, 0.06, T.rot, { color: 0x3c3128 }); }
    // viga do sino e o sino (prop)
    { const q = H.p(-0.4, 0); b.box('planks', q.x, H.y + 12.62, q.z, 4.2, 0.18, 0.2, T.rot, { color: 0x3a2f26 }); }
    const bell = bellGroup();
    addProp('bell', bell, H.p(-0.4, 0, 12.53), T.rot);
    bell.userData.swing = 0;
    pt('bell', H.p(-0.4, 0, 12.0));
    pt('tower_stair_base', H.p(mid, mid));
    pt('tower_top', H.p(mid, -mid, top));
    pt('tower_window', H.p(1.9, -1.45, top + 1.6));
    // lanterna da Lúcia, desligada, apontada para a janela leste
    const fl = flashlightGroup(glowMat(0xfff4d8, 1, false));
    fl.lens.visible = false;
    addProp('lucia_flashlight', fl.group, H.p(1.45, -1.7, top + 0.0), T.rot + 0.15);
    fl.group.userData.lens = fl.lens;
    pt('tower_flashlight', H.p(1.45, -1.7, top));
    debris(b, H.p(-0.7, 0.4).x, H.y + top, H.p(-0.7, 0.4).z, 0.6, 6, rng);
    debris(b, H.p(1.6, 1.7).x, H.y, H.p(1.6, 1.7).z, 0.5, 5, rng);
  }

  // ---------------- CASA DOS VALADARES
  {
    const H = hx(valadares);
    const y = H.y;
    // quarto de Marta e Davi
    bed(b, H.p(4.7, 2.4).x, y, H.p(4.7, 2.4).z, H.r(0), 0.9, 1.8, true);
    pt('valadares_bed', H.p(4.0, 2.4));
    pt('valadares_bed_pillow', H.p(4.7, 1.75, 0.62));
    const cribG = builtProp('crib', (bb) => cribStatic(bb, 0, 0, 0, 0), H.p(3.0, 0.9), H.r(Math.PI / 2));
    cribG.userData.rock = 0;
    cribG.userData.base = cribG.position.clone();
    b.collider(H.p(3.0, 0.9).x, y + 0.48, H.p(3.0, 0.9).z, 1.1, 0.95, 0.65, H.r(Math.PI / 2), 'metal');
    pt('valadares_crib', H.p(3.0, 0.9));
    { const q = H.p(4.65, 0.55); table(b, q.x, y, q.z, H.r(0), 0.45, 0.45, 0.6, 0x5d4a3a); }
    const ab = abajurGroup(new THREE.MeshStandardMaterial({ color: 0xd8c39a, roughness: 0.9, emissive: 0x000000, side: THREE.DoubleSide }));
    addProp('abajur', ab, H.p(4.65, 0.55, 0.6), H.r(0));
    pt('valadares_abajur', H.p(4.65, 0.55, 1.0));
    addProp('walkman', walkmanGroup(), H.p(4.55, 2.9, 0.57), H.r(0.5));
    addProp('tapes', tapesGroup(3), H.p(4.85, 3.05, 0.57), H.r(-0.3));
    addProp('valadares_note', paperGroup(paperTex(['Ma, se você vier:', 'escuta aqui.'])), H.p(4.75, 2.55, 0.575), H.r(0.1));
    pt('valadares_walkman', H.p(4.55, 2.9, 0.57));
    addProp('rattle', rattleGroup(), H.p(4.45, 2.1, 0.0), H.r(0.8));
    pt('valadares_rattle', H.p(4.45, 2.1));
    wardrobeHide('val_armario', H, 0.08, 3.6, F.e);
    { const q = H.p(2.0, 3.9); chair(b, q.x, y, q.z, H.r(0.4)); }
    { const q = H.p(1.4, 0.4); b.box('planks', q.x, y + 0.2, q.z, 0.5, 0.4, 0.35, H.r(0.2), { color: 0x7a4a30, collide: 'wood' }); } // baú de brinquedo
    pt('valadares_room', H.p(2.6, 2.2));
    pt('e11b_ceiling', H.p(4.2, 2.0, valadares.h));
    pt('e7_drip_valadares', H.p(2.4, 1.8));
    // sala: mural da Lúcia, foto de família (E9), sofá velho, mesa de trabalho
    decal(root, muralTex(), 2.5, 1.37, H.p(-5.285, 1.6, 1.55), H.r(F.e), { transparent: false, opacity: 1 });
    pt('valadares_mural', H.p(-4.3, 1.6));
    {
      const g = new THREE.Group();
      const front = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.195), new THREE.MeshStandardMaterial({ map: familyPhotoTex(), roughness: 0.9 }));
      const back = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.195), pmat(0xd8d0bc, 0.95));
      back.rotation.y = Math.PI;
      back.position.z = -0.002;
      g.add(front, back);
      addProp('family_photo', g, H.p(-5.27, 0.25, 1.75), H.r(F.e));
      pt('valadares_photo', H.p(-5.0, 0.25, 0));
    }
    { const q = H.p(-3.3, 3.6); b.box('fabric', q.x, y + 0.22, q.z, 2.0, 0.44, 0.8, H.r(0), { color: 0x4f5a48, collide: 'wood' }); b.box('fabric', H.p(-3.3, 3.95).x, y + 0.6, H.p(-3.3, 3.95).z, 2.0, 0.55, 0.18, H.r(0), { color: 0x47513f }); }
    { const q = H.p(-3.6, 1.7); table(b, q.x, y, q.z, H.r(F.e), 1.2, 0.7); }
    { const q = H.p(-2.9, 1.7); chair(b, q.x, y, q.z, H.r(F.w)); }
    { const q = H.p(-3.6, 1.6); b.box('paper', q.x, y + 0.79, q.z, 0.4, 0.02, 0.3, H.r(0.3), { color: 0xd8d0bc, cast: false }); }
    // corredor: casaco no cabide (E8)
    {
      const c0 = H.p(-1.0, -4.05);
      addProp('e8_coat', coatGroup(), c0, H.r(0));
      const cf = addProp('e8_coat_floor', coatFloorGroup(), H.p(-0.9, -3.4), H.r(0.3));
      cf.visible = false;
      b.box('planks', c0.x, y + 1.85, c0.z - 0.0, 0.35, 0.05, 0.08, H.r(0), { color: 0x3c3128 });
      pt('e8_coat', H.p(-1.0, -3.6));
      pt('valadares_hall', H.p(-1.0, 1.0));
    }
    // quarto dos pais
    bedHide('val_cama_pais', H, 3.0, -2.6, 0, 1.4, 1.9);
    wardrobeHide('val_armario_pais', H, 5.0, -1.0, F.w);
    // cozinha: fogão a lenha, mesa, prateleira
    { const q = H.p(-4.85, -2.2); b.box('stone', q.x, y + 0.4, q.z, 0.85, 0.8, 1.4, H.r(0), { color: 0x6e665c, collide: 'stone' }); b.cyl('rust', H.p(-5.05, -2.7).x, y + 0.8, H.p(-5.05, -2.7).z, 0.08, 0.08, 2.2, 8, { color: 0x3a2e26 }); }
    { const q = H.p(-3.2, -1.6); table(b, q.x, y, q.z, H.r(0.1), 1.1, 0.7); }
    { const q = H.p(-3.2, -0.9); chair(b, q.x, y, q.z, H.r(Math.PI)); }
    { const q = H.p(-2.5, -2.3); chair(b, q.x, y, q.z, H.r(1.2), true); }
    shelf(b, H.p(-2.6, -4.12).x, y, H.p(-2.6, -4.12).z, H.r(F.s), 1.0, 1.5, 0x4d4035, true, rng);
    pt('valadares_kitchen', H.p(-3.2, -2.6));
    pt('valadares_back_door', H.p(-3.5, -4.0));
    pt('valadares_door', H.p(-1, 5.4).setY(gy(H.p(-1, 5.4).x, H.p(-1, 5.4).z)));
  }

  // ---------------- GUARITA + carros (margem alta)
  {
    const H = hx(guarita);
    const y = H.y;
    // dentro: banqueta, prateleira, calendário
    { const q = H.p(0.9, -0.8); table(b, q.x, y, q.z, H.r(0), 1.0, 0.55, 0.75, 0x6a6a60); }
    { const q = H.p(-1.0, -0.6); chair(b, q.x, y, q.z, H.r(0.4)); }
    // fora: toldo, cadeira do Miro, mesinha
    { const q = H.p(0, 2.2); b.box('metal', q.x, y + 2.35, q.z, 3.8, 0.04, 1.6, H.r(0), { color: 0x6a6f6a }); }
    for (const sx of [-1.8, 1.8]) { const q = H.p(sx, 2.9); b.cyl('metal', q.x, y - 0.2, q.z, 0.03, 0.03, 2.55, 6, { color: 0x4a4a46 }); }
    const chairP = H.p(-1.65, 2.95);
    const towerP = V(-59, 0, -7.3);
    const chairRot = faceDir(towerP.x - chairP.x, towerP.z - chairP.z) + Math.PI; // costas para a guarita, de frente para os telhados
    chair(b, chairP.x, y, chairP.z, chairRot + Math.PI);
    pt('miro_chair', chairP);
    const tp = H.p(0.0, 2.55);
    table(b, tp.x, y, tp.z, H.r(0.2), 0.7, 0.55, 0.72, 0x5c5850);
    pt('guarita_table', tp.clone().setY(y + 0.72));
    addProp('radio', radioGroup(), H.p(-0.15, 2.45, 0.72), H.r(-0.3));
    addProp('candles_pack', candlesPack(), H.p(0.15, 2.65, 0.72), H.r(0.4));
    addProp('miro_cells', cellsGroup(2), H.p(0.2, 2.4, 0.72), H.r(0.1));
    addProp('thermos', thermosGroup(false), H.p(-0.22, 2.72, 0.72), 0);
    addProp('binoculars', binocularsGroup(), H.p(0.05, 2.75, 0.72), H.r(0.9));
    pt('binoculars', H.p(0.05, 2.75, 0.72));
    pt('pickup_miro_cells', H.p(0.2, 2.4, 0.72));
    pt('miro_stand', H.p(-0.5, 3.3));
    pt('guarita', H.p(-0.7, 2.0));
    const miro = charSlot('miro');
    addProp('miro', miro, chairP.clone(), chairRot + Math.PI);
    decal(root, signTex(['PARAÚNA ENERGIA', 'VIGILÂNCIA'], '#d5d9d0', '#24405a', 256, 96), 1.3, 0.48, H.p(0.85, 1.512, 2.15), H.r(0), { transparent: false, opacity: 0.85 });
    // carro de Marta (spawn) e carro da Lúcia
    const mc = V(98, gy(98, -114.2), -114.2);
    car(b, mc.x, mc.y, mc.z, Math.PI, 0x2b3036, false);
    const lc = V(76.5, gy(76.5, -117), -117);
    car(b, lc.x, lc.y, lc.z, 0.55, 0xb9b8a8, true);
    const glove = loc(lc.x, lc.z, 0.55, 0.75, 0.38);
    addProp('s3_tape', cassette(0xe0d6b8), V(glove.x, lc.y + 0.92, glove.z), 0.55 + 0.3);
    pt('lucia_car_glovebox', V(glove.x, lc.y + 0.92, glove.z));
    { const q = loc(lc.x, lc.z, 0.55, 0.5, 1.35); pt('lucia_car', gp(q.x, q.z)); }
    { const q = loc(mc.x, mc.z, Math.PI, -0.1, 1.2); pt('car', gp(q.x, q.z)); }
    // onde a jogadora começa: um passo à frente do para-lama, para o carro não tapar a vista da torre
    { const q = loc(mc.x, mc.z, Math.PI, 2.9, 1.15); pt('car_front', gp(q.x, q.z)); }
    pt('tower_view', gp(80, -106.5));
  }

  // ---------------- CAPELA (S2) e CEMITÉRIO VELHO
  const CEM = { x: -58, z: 64, r: 15 };
  {
    const H = hx(capela);
    const y = H.y;
    { const q = H.p(0, -2.9); b.box('stone', q.x, y + 0.5, q.z, 1.6, 1.0, 0.7, H.r(0), { color: 0xa0998b, collide: 'stone' }); }
    { const q = H.p(0, -3.2); saint(b, q.x, y + 1.0, q.z, H.r(0), 1.2, true); }
    for (const lz of [-0.6, 1.0]) { const q = H.p(0, lz); pew(b, q.x, y, q.z, H.r(Math.PI), 2.6, rng() < 0.5); }
    // caixa de esmolas de ferro (S2: vidro de conserva lacrado lá dentro)
    const box = H.p(1.7, -1.8);
    b.box('iron', box.x, y + 0.45, box.z, 0.34, 0.9, 0.3, H.r(0), { color: 0x2e2a25, collide: 'metal' });
    b.box('iron', box.x, y + 0.92, box.z, 0.38, 0.05, 0.34, H.r(0), { color: 0x24211d });
    pt('capela_almsbox', H.p(1.7, -1.8, 0.9));
    addProp('s2_jar', jarGroup(), H.p(1.7, -1.8, 0.55), H.r(0.3));
    addProp('pickup_s2', cellsGroup(1), H.p(1.62, -1.75, 0.55), H.r(0.2));
    props.pickup_s2.visible = false;
    pt('pickup_s2', H.p(1.62, -1.75, 0.55));
    pt('capela', H.p(0, 4.4).setY(gy(H.p(0, 4.4).x, H.p(0, 4.4).z)));
    debris(b, H.p(0, 0).x, y, H.p(0, 0).z, 1.6, 8, rng);
  }
  pt('cemiterio', gp(CEM.x, CEM.z));

  // =====================================================================================================
  // 7. CASA DE DONA ZILÁ: escada do alçapão, sótão andável, celular, arranhões, mãos de lama
  // =====================================================================================================
  {
    const H = hx(zila);
    const y = H.y;
    const ceil = H.ceil;
    // escada do alçapão: 10 degraus de 0,29 m (piso 0,285 m: inclinação < 48°) subindo para o +Z local (frente)
    for (let i = 1; i <= 10; i++) {
      const lz = -1.4 + (i - 0.5) * 0.285;
      const q = H.p(0, lz);
      b.box('planks', q.x, y + i * 0.29 - 0.13, q.z, 0.84, 0.26, 0.295, H.r(0), { color: 0x4f4235, collide: 'wood', uvScale: 1 });
    }
    for (const sx of [-0.45, 0.45]) limb(b, 'planks', H.p(sx, -1.45, 0), H.p(sx, 1.5, 2.95), 0.035, 0.035, 4, 0x3e342a);
    pt('zila_stair_base', H.p(0, -1.85));
    pt('zila_hatch', H.p(0, 0.0, zila.h));
    pt('zila_attic', H.p(0, 1.9, zila.h + 0.04));
    pt('e11c_hatch', H.p(0, 0.0, zila.h + 0.3));
    // sótão: limites (o telhado é só visual), em faixas para obrigar a agachar perto do beiral
    const ridgeH = zila.w * 0.32;
    const yr = (r: number) => 0.1 + ridgeH * (1 - r / (zila.w / 2));
    const bands: [number, number][] = [[1.27, 1.8], [1.8, 2.28]];
    for (const sg of [-1, 1]) {
      for (const [r0, r1] of bands) {
        const bot = ceil + yr(r1);
        const q = H.p(sg * (r0 + r1) / 2, 0);
        b.collider(q.x, bot + 0.9, q.z, r1 - r0, 1.8, zila.d, H.r(0), 'wood');
      }
      const q = H.p(sg * (2.28 + zila.w / 2) / 2, 0);
      b.collider(q.x, ceil + 1.5, q.z, zila.w / 2 - 2.28, 3.0, zila.d, H.r(0), 'wood');
      const g = H.p(0, sg * (zila.d / 2 - 0.05));
      b.collider(g.x, ceil + 1.4, g.z, zila.w, 2.8, 0.1, H.r(0), 'wood');
    }
    // caibros e ripas por dentro (o que ela "abraça")
    for (let i = -3; i <= 3; i++) {
      for (const sg of [-1, 1]) limb(b, 'planks', H.p(0, i * 0.95, ridgeH + 0.02 + zila.h), H.p(sg * 4.0, i * 0.95, zila.h + 0.12), 0.04, 0.04, 4, 0x3a3027);
    }
    limb(b, 'planks', H.p(0, -3.4, ridgeH + zila.h), H.p(0, 3.4, ridgeH + zila.h), 0.06, 0.06, 4, 0x3a3027);
    // Lúcia deitada no sótão (lugar do modelo), cobertor, gravador velho
    const luciaP = H.p(0.35, -1.9, zila.h + 0.05);
    const lucia = charSlot('lucia');
    addProp('lucia', lucia, luciaP, H.r(Math.PI));
    pt('lucia_attic', luciaP);
    pt('zila_attic_kneel', H.p(-0.45, -1.4, zila.h + 0.05));
    pt('zila_rafters', H.p(0.35, -1.9, zila.h + 1.75));
    { const q = H.p(0.6, -2.6); b.box('fabric', q.x, zila.h + y + 0.06, q.z, 0.9, 0.05, 1.3, H.r(0.2), { color: 0x5a4a3a, cast: false }); }
    // celular da Lúcia ao pé da escada
    const ph = phoneGroup(phoneScreenTex());
    addProp('lucia_phone', ph.group, H.p(0.25, -1.45, 0.0), H.r(0.6));
    ph.group.userData.screen = ph.screen;
    pt('zila_phone', H.p(0.25, -1.45));
    // quarto: cama de ferro, altarzinho com santo, lamparina na janela da frente (a que respondia à menina)
    bed(b, H.p(-2.6, 2.3).x, y, H.p(-2.6, 2.3).z, H.r(F.e), 0.85, 1.85);
    { const q = H.p(-3.65, 0.6); b.box('planks', q.x, y + 1.1, q.z, 0.3, 0.04, 0.6, H.r(0), { color: 0x4d3f33 }); saint(b, q.x, y + 1.12, q.z, H.r(F.e), 0.55, true); }
    {
      const lp = H.p(2.4, 3.25, 1.1);
      const lam = new THREE.Group();
      lam.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 10), pmat(0x5a4a2a, 0.5, 0.6)));
      const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 6), pmat(0x222222));
      wick.position.y = 0.06;
      lam.add(wick);
      const fl = glowSprite(0xffb050, 0.3);
      fl.position.y = 0.1;
      fl.visible = false;
      lam.add(fl);
      lam.userData.flame = fl;
      addProp('zila_lamparina', lam, lp, 0);
    }
    pt('zila_bedroom', H.p(-1.5, 1.1));
    // cozinha: fogão, mesa, janela com mãos de lama (E16) pelo lado de dentro
    { const q = H.p(3.45, 0.5); b.box('stone', q.x, y + 0.4, q.z, 0.8, 0.8, 1.2, H.r(0), { color: 0x5e584f, collide: 'stone' }); }
    { const q = H.p(2.2, -2.4); table(b, q.x, y, q.z, H.r(0.2), 1.0, 0.7); }
    { const q = H.p(1.5, -1.6); chair(b, q.x, y, q.z, H.r(2.4), true); }
    { const q = H.p(3.9, -1.6); b.box('glass', q.x, y + 0.95 + 0.55, q.z, 0.02, 1.1, 1.0, H.r(0), { color: 0x2a3438 }); }
    addProp('e16_handprints', decal(new THREE.Group(), handprintsTex(), 0.95, 1.05, V(0, 0, 0), 0, { transparent: true, doubleSide: true }), H.p(3.875, -1.6, 1.5), H.r(F.e));
    pt('e16_window', H.p(3.9, -1.6, 1.5));
    pt('zila_kitchen', H.p(2.4, -1.0));
    // arranhões compridos por dentro das portas e paredes, do chão ao teto
    const sc = scratchesTex();
    decal(root, sc, 0.9, 2.1, H.p(0, 3.288, 1.08), H.r(Math.PI), { transparent: true });
    decal(root, sc, 0.9, 2.85, H.p(-0.67, -1.2, 1.43), H.r(F.w), { transparent: true });
    decal(root, sc, 0.9, 2.85, H.p(0.67, 0.6, 1.43), H.r(F.e), { transparent: true });
    decal(root, sc, 1.0, 2.85, H.p(-2.4, 3.288, 1.43), H.r(Math.PI), { transparent: true });
    // aviso da Defesa Civil na porta pregada
    decal(root, signTex(['DEFESA CIVIL', 'IMÓVEL INTERDITADO', 'RISCO DE DESABAMENTO'], '#e9e4d2', '#8a1c14', 256, 160), 0.55, 0.35, H.p(0, 3.62, 1.45), H.r(0), { transparent: false, opacity: 0.95 });
    // pregos de seis polegadas nas tábuas da porta
    for (let i = 0; i < 6; i++) { const q = H.p(-0.5 + (i % 3) * 0.5, 3.64); b.cyl('iron', q.x, y + 0.4 + Math.floor(i / 3) * 1.4, q.z, 0.012, 0.012, 0.03, 4, { color: 0x3a2a20, rx: Math.PI / 2 }); }
    pt('zila_door', H.p(0, 5.0).setY(gy(H.p(0, 5.0).x, H.p(0, 5.0).z)));
    // janela dos fundos: degrau de balde virado; pé de cabra na lama
    {
      // caixote virado colado na parede (degrau até o peitoril) e o balde enferrujado ao lado
      const o = H.p(0, -3.95); const yy = gy(o.x, o.z); const top = y + 0.3;
      const hh = Math.max(0.12, Math.min(top - yy - 0.12, (top - yy) / 2 + 0.04));
      b.box('planks', o.x, yy + hh / 2 - 0.02, o.z, 0.8, hh + 0.02, 0.6, H.r(0.05), { color: 0x54453a, collide: 'wood' });
      const o2 = H.p(0, -4.55); const yy2 = gy(o2.x, o2.z);
      if (yy + hh - yy2 > 0.24) b.box('stone', o2.x, yy2 + (yy + hh - yy2) / 4 - 0.02, o2.z, 0.6, (yy + hh - yy2) / 2 + 0.02, 0.45, H.r(-0.1), { color: 0x6a6258, collide: 'stone' });
      const o3 = H.p(0.75, -4.0); const yy3 = gy(o3.x, o3.z); b.cyl('rust', o3.x, yy3, o3.z, 0.2, 0.17, 0.32, 10, { color: 0x5a4a38 });
    }
    { const o = H.p(0, -5.0); pt('zila_back_window', V(o.x, gy(o.x, o.z), o.z)); }
    pt('zila_back_inside', H.p(0, -2.9));
    pt('zila_hall', H.p(0, -2.3));
    { const o = H.p(0.9, -5.4); addProp('crowbar', crowbarGroup(), V(o.x, gy(o.x, o.z) + 0.01, o.z), 1.2); pt('zila_crowbar', V(o.x, gy(o.x, o.z), o.z)); }
    // tábuas arrancadas da janela, jogadas no barro
    for (let i = 0; i < 3; i++) { const o = H.p(-0.6 + i * 0.5, -4.9 - i * 0.2); b.box('planks', o.x, gy(o.x, o.z) + 0.03, o.z, 1.3, 0.04, 0.16, 0.4 + i * 0.5, { color: 0x5b4c3d, cast: false }); }
    pt('e7_drip_zila', H.p(-1.6, -2.0));
    // alçapão do telhado (S1): fechado no começo; o filho 'open' mostra as telhas levantadas
    {
      const g = new THREE.Group();
      const open = new THREE.Group();
      open.name = 'open';
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ color: 0x020202 }));
      hole.rotation.x = -Math.PI / 2;
      open.add(hole);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.75), get('roof'));
      flap.position.set(0, 0.25, -0.38);
      flap.rotation.x = -1.0;
      open.add(flap);
      open.visible = false;
      g.add(open);
      const slope = Math.atan2(ridgeH, zila.w / 2);
      const hp = H.p(-1.4, -1.6, zila.h + 0.1 + yr(1.4) + 0.08);
      g.position.copy(hp);
      g.rotation.set(0, zila.rot, 0, 'YXZ');
      open.rotation.z = slope;
      root.add(g);
      props.zila_roof_hatch = g;
    }
  }

  // =====================================================================================================
  // 8. POSTES, FIAÇÃO, BANDEIRINHAS, FITAS LARANJA — e o grafo de superfícies da criatura
  // =====================================================================================================
  interface PoleRec { top: V3; base: V3; node: number }
  const mkPole = (x: number, z: number, graph = true, h = 7.2, yaw = 0): PoleRec => {
    const y = gy(x, z);
    const top = woodPole(b, x, y, z, h + (rng() - 0.5) * 0.4, rng, yaw);
    return { top, base: V(x, y, z), node: graph ? world.node(top, 'pole') : -1 };
  };
  const link = (a: number, c: number) => { if (a >= 0 && c >= 0) world.link(a, c); };
  const roofOf = (house: string): CNode[] => world.graph.nodes.filter((n) => n.house === house && n.s === 'roof');
  const nearestOf = (list: CNode[], p: V3): CNode | null => {
    let best: CNode | null = null, bd = Infinity;
    for (const n of list) { const d = n.p.distanceToSquared(p); if (d < bd) { bd = d; best = n; } }
    return best;
  };
  const linkToHouse = (node: number, house: string) => { const n = nearestOf(roofOf(house), world.graph.nodes[node].p); if (n) link(node, n.id); };
  const linkHouses = (a: string, c: string) => {
    let best: [number, number] | null = null, bd = Infinity;
    for (const na of roofOf(a)) for (const nc of roofOf(c)) { const d = na.p.distanceToSquared(nc.p); if (d < bd) { bd = d; best = [na.id, nc.id]; } }
    if (best) link(best[0], best[1]);
  };
  const wireAt = (a: V3, c: V3, dy = 0, sag = 0.55) => wire(b, a.clone().setY(a.y + dy), c.clone().setY(c.y + dy), sag);

  // telhados geminados contínuos + igreja/torre
  linkHouses('casa_n1', 'casa_n2');
  linkHouses('casa_n2', 'venda');
  linkHouses('church', 'tower');

  // Rua Direita: postes dos dois lados, fiação ao longo e atravessando a rua
  const XS = [-45, -32, -19, -6, 7, 20, 30];
  const north: PoleRec[] = XS.map((x) => mkPole(x, -4.6, true, 7.2, 0));
  const south: PoleRec[] = XS.map((x) => mkPole(x, 4.6, true, 7.2, 0));
  const northHouse = ['casa_n1', 'casa_n2', 'venda', '', 'posto', 'casa_n5', ''];
  const southHouse = ['', 'escola', '', 'casa_s3', '', '', ''];
  let e2Wire: { a: V3; c: V3 } | null = null;
  for (let i = 0; i < XS.length; i++) {
    if (i + 1 < XS.length) {
      for (const row of [north, south]) {
        wireAt(row[i].top, row[i + 1].top, 0, 0.6);
        wireAt(row[i].top, row[i + 1].top, -0.3, 0.7);
        link(row[i].node, row[i + 1].node);
      }
      // bandeirinhas da Copa de 94 em zigue-zague, mais baixas
      const yb = 4.7;
      bunting(b, north[i].base.clone().setY(north[i].base.y + yb), south[i + 1].base.clone().setY(south[i + 1].base.y + yb), 0.9, rng);
      if (i % 2 === 0) bunting(b, south[i].base.clone().setY(south[i].base.y + yb - 0.2), north[i + 1].base.clone().setY(north[i + 1].base.y + yb - 0.2), 1.0, rng);
    }
    // fiação atravessando a rua (por onde ela cruza — E2 mostra isso)
    if (XS[i] === -6) e2Wire = { a: north[i].top.clone(), c: south[i].top.clone() };
    else wireAt(north[i].top, south[i].top, 0, 0.8);
    link(north[i].node, south[i].node);
    // poste ↔ beiral da casa de trás
    for (const [row, names] of [[north, northHouse], [south, southHouse]] as const) {
      const h = names[i];
      if (!h) continue;
      const hn = nearestOf(roofOf(h), row[i].top);
      if (!hn) continue;
      link(row[i].node, hn.id);
      // ramal de entrada (fio do poste até a fachada)
      wire(b, row[i].top.clone().setY(row[i].top.y - 0.3), hn.p.clone().setY(hn.p.y - 0.25), 0.35);
    }
  }
  // posto (laje) ↔ vizinhos pelos postes e pela cumeeira da casa_n5
  linkHouses('posto', 'casa_n5');
  // casa_n5 não tem poste na frente: liga ao poste x=7
  { const n = nearestOf(roofOf('casa_n5'), north[4].top); if (n) link(north[4].node, n.id); }
  pt('e2_pole', north[3].base.clone().setZ(north[3].base.z + 0.6));
  pt('rua_east', gp(32, -1));
  pt('rua_mid', gp(-10, 0));
  pt('rua_west', gp(-44, 0));
  pt('praca', gp(-50, 2));
  pt('e1_trigger', gp(-28, 0.5));
  pt('e1_roof', world.points.get('casa_n2:ridge')!.clone());

  // E2: o vão de fiação que balança (prop dinâmico pivotado na linha entre os dois postes)
  if (e2Wire) {
    const { a, c } = e2Wire;
    const pivot = new THREE.Object3D();
    pivot.position.copy(a);
    const dir = c.clone().sub(a);
    const len = dir.length();
    pivot.quaternion.setFromUnitVectors(V(1, 0, 0), dir.normalize());
    const pts: V3[] = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(V(t * len, -Math.sin(Math.PI * t) * 0.85, 0)); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.014, 4, false), pmat(0x0c0c0c, 0.6, 0.5));
    tube.castShadow = false;
    pivot.add(tube);
    const tube2 = tube.clone();
    tube2.position.y = -0.3;
    pivot.add(tube2);
    pivot.userData.sway = 0;
    pivot.userData.phase = 0;
    pivot.name = 'e2_wire';
    root.add(pivot);
    props.e2_wire = pivot;
    pt('e2_wire_mid', a.clone().lerp(c, 0.5).setY((a.y + c.y) / 2 - 0.85));
  }

  // poste da praça ↔ fachada da igreja; linha da capela (sul) e linha da rua de cima (norte)
  const pPraca = mkPole(-53, -6);
  link(pPraca.node, north[0].node);
  wireAt(pPraca.top, north[0].top, 0, 0.5);
  {
    const rb = nearestOf(roofOf('church'), V(-57, 10, 0));
    if (rb) { link(pPraca.node, rb.id); wire(b, pPraca.top, rb.p.clone().setY(rb.p.y - 2.4), 0.4); pt('praca_roof_edge', rb.p); }
  }
  const capLine = [mkPole(-46, 22), mkPole(-44, 36), mkPole(-41.5, 49.5)];
  link(south[0].node, capLine[0].node);
  wireAt(south[0].top, capLine[0].top, 0, 0.6);
  for (let i = 0; i < capLine.length - 1; i++) { link(capLine[i].node, capLine[i + 1].node); wireAt(capLine[i].top, capLine[i + 1].top, 0, 0.6); }
  linkToHouse(capLine[2].node, 'capela');
  { const n = nearestOf(roofOf('capela'), capLine[2].top); if (n) wire(b, capLine[2].top, n.p.clone().setY(n.p.y - 0.4), 0.4); }
  const valLine = [mkPole(-17, -18), mkPole(-15, -31), mkPole(-10.5, -43.5)];
  link(north[2].node, valLine[0].node);
  wireAt(north[2].top, valLine[0].top, 0, 0.6);
  for (let i = 0; i < valLine.length - 1; i++) { link(valLine[i].node, valLine[i + 1].node); wireAt(valLine[i].top, valLine[i + 1].top, 0, 0.6); }
  linkToHouse(valLine[2].node, 'valadares');
  { const n = nearestOf(roofOf('valadares'), valLine[2].top); if (n) wire(b, valLine[2].top, n.p.clone().setY(n.p.y - 0.3), 0.4); }
  pt('rua_de_cima', gp(-36, -27));
  pt('e5_trigger', gp(-19, -30));

  // estrada velha: postes de madeira subindo até a guarita (só os de baixo entram no grafo)
  const roadPoles: PoleRec[] = [];
  const roadXY: [number, number][] = [[36.5, -13], [40.5, -30], [47.5, -47], [55.5, -61], [66.7, -78], [76.5, -92], [83.0, -104]];
  roadXY.forEach(([x, z]) => roadPoles.push(mkPole(x, z, z > -50)));
  for (let i = 0; i < roadPoles.length - 1; i++) { wireAt(roadPoles[i].top, roadPoles[i + 1].top, 0, 0.8); link(roadPoles[i].node, roadPoles[i + 1].node); }
  link(roadPoles[0].node, north[6].node);
  wireAt(roadPoles[0].top, north[6].top, 0, 0.8);
  // pau a pique 1 ligado ao poste da estrada; guarita fica de fora (ela nunca sobe até lá)
  linkToHouse(roadPoles[1].node, 'paupique_1');
  // a guarita: ramal até o último poste
  wire(b, roadPoles[6].top, hx(guarita).p(0, -1.5, guarita.h + 0.4), 0.5);

  // fitas laranja da Lúcia: da chegada da estrada até a porta da venda
  const tapeAt = (k: string, p: PoleRec | V3, hgt = 1.55) => {
    const base3 = 'base' in p ? p.base : p;
    orangeTape(b, base3.x, base3.y + hgt, base3.z, 0.115, rng);
    if (k) pt(k, base3);
  };
  tapeAt('tape_1', roadPoles[1]);
  tapeAt('tape_2', roadPoles[0]);
  tapeAt('tape_3', north[6]);
  tapeAt('tape_4', north[5]);
  tapeAt('tape_5', north[3]);
  tapeAt('tape_6', north[2]);
  // estacas com fita no barro (descida e cemitério)
  const stake = (x: number, z: number, k = '') => {
    const y = gy(x, z);
    b.cyl('bark', x, y - 0.3, z, 0.035, 0.03, 1.4, 5, { color: 0x6a5a48, rx: (rng() - 0.5) * 0.15, rz: (rng() - 0.5) * 0.15 });
    orangeTape(b, x, y + 0.95, z, 0.035, rng);
    if (k) pt(k, V(x, y, z));
  };
  stake(58.5, -54); stake(50, -38); stake(43, -20);
  pt('road_top', gp(84, -104));
  pt('road_mid', gp(64, -68));
  pt('road_bottom', gp(41, -14));
  pt('frogs_stop', gp(46, -36));
  pt('aurora_road', gp(55, -55));
  // placa da concessionária e fita zebrada no topo da estrada
  {
    const s0 = gp(80.5, -101);
    for (const dx of [-0.6, 0.6]) b.cyl('metal', s0.x + dx, s0.y - 0.3, s0.z, 0.03, 0.03, 2.2, 6, { color: 0x5a5a56 });
    decal(root, signTex(['ÁREA DE RISCO', 'LAMA PROFUNDA', 'PARAÚNA ENERGIA'], '#e7c22a', '#1d1d1d', 256, 160), 1.4, 0.9, V(s0.x, s0.y + 1.45, s0.z + 0.03), faceDir(-0.4, 1), { transparent: false, opacity: 0.95 });
    b.box('metal', s0.x, s0.y + 1.45, s0.z - 0.01, 1.45, 0.95, 0.02, faceDir(-0.4, 1), { color: 0x3a3a36 });
    pt('sign_risco', s0);
    const za = gp(78, -99.5), zb = gp(88.5, -100.5);
    for (const p of [za, zb]) b.cyl('bark', p.x, p.y - 0.3, p.z, 0.05, 0.04, 1.4, 5, { color: 0x6a6a60 });
    const n = 14;
    for (let i = 0; i < n; i++) {
      const p0 = za.clone().lerp(zb, i / n), p1 = za.clone().lerp(zb, (i + 1) / n);
      const sag = Math.sin(Math.PI * (i + 0.5) / n) * 0.18;
      bar(b, 'paint', p0.clone().setY(p0.y + 1.0 - sag), p1.clone().setY(p1.y + 1.0 - sag), 0.05, i % 2 ? 0xb8b2a8 : 0x8a1c14);
    }
  }

  // cerca de mourão: da rua até a casa de Zilá (ela vai por cima dos mourões)
  const ZFENCE = [V(6, 0, 7.5), V(3, 0, 30), V(-1, 0, 55), V(-4, 0, 84.5)];
  const zTops = fence(b, ZFENCE, rng, gy, { spacing: 2.6, wires: 0.7, h: 1.4 });
  const zNodes = zTops.map((p) => world.node(p, 'fence'));
  for (let i = 0; i < zNodes.length - 1; i++) if (zTops[i].distanceTo(zTops[i + 1]) < 4) link(zNodes[i], zNodes[i + 1]);
  link(zNodes[0], south[4].node);
  linkToHouse(zNodes[zNodes.length - 1], 'zila');
  // cerquinha do quintal do pau a pique 2 até a cerca grande
  // (com a porteira caída onde passam as tábuas da Lúcia)
  const ppTops = [
    ...fence(b, [V(13.6, 0, 48), V(10.5, 0, 47.68)], rng, gy, { spacing: 2.4, wires: 0.5, h: 1.3 }),
    ...fence(b, [V(7.7, 0, 47.38), V(4, 0, 47), V(0.4, 0, 46.5)], rng, gy, { spacing: 2.4, wires: 0.5, h: 1.3 }),
  ];
  {
    const a = V(8.3, 0, 47.9);
    b.box('planks', a.x, gy(a.x, a.z) + 0.05, a.z, 2.4, 0.06, 0.12, 0.25, { color: 0x4f4438, cast: false });
    b.box('planks', a.x + 0.1, gy(a.x, a.z) + 0.05, a.z + 0.6, 2.3, 0.06, 0.1, 0.18, { color: 0x4f4438, cast: false });
  }
  const ppNodes = ppTops.map((p) => world.node(p, 'fence'));
  for (let i = 0; i < ppNodes.length - 1; i++) link(ppNodes[i], ppNodes[i + 1]);
  { const n = nearestOf(zNodes.map((id) => world.graph.nodes[id]), ppTops[ppTops.length - 1]); if (n) link(ppNodes[ppNodes.length - 1], n.id); }
  linkToHouse(ppNodes[0], 'paupique_2');

  // mangueira morta encostada na casa de Zilá (falso preparo 4: o galho bate na telha)
  {
    const tb = gp(0.6, 88.2);
    const trunkTop = V(0.2, tb.y + 4.2, 88.6);
    limb(b, 'bark', tb.clone().setY(tb.y - 0.4), trunkTop, 0.3, 0.2, 7, 0x4f473f);
    limb(b, 'bark', tb.clone().setY(tb.y - 0.2), tb.clone().add(V(0.15, 1.0, -0.1)), 0.42, 0.28, 7, 0x4f473f); // pé alargado (raízes)
    b.collider(tb.x, tb.y + 1.5, tb.z, 0.55, 3, 0.55, 0, 'wood');
    const br1 = V(-3.0, tb.y + 4.6, 89.6), br2 = V(3.2, tb.y + 5.4, 85.6), br3 = V(-1.6, tb.y + 5.6, 92.6), br4 = V(2.8, tb.y + 3.4, 91.4);
    // galhos tortos (as pontas ficam onde a criatura anda; só o meio dobra)
    const mainLimbs = [br1, br2, br3, br4].map((e) => crookedLimb(b, trunkTop, e, 0.17, 0.05, rngT, 0x544b42, 2, 6, 0.06));
    crookedLimb(b, br1, V(-4.6, tb.y + 4.0, 90.4), 0.05, 0.015, rngT, 0x544b42, 1, 4);
    crookedLimb(b, br3, V(-2.4, tb.y + 6.4, 94.4), 0.05, 0.015, rngT, 0x544b42, 1, 4);
    crookedLimb(b, br2, V(4.1, tb.y + 6.6, 84.9), 0.05, 0.015, rngT, 0x544b42, 1, 4);
    crookedLimb(b, br4, V(3.9, tb.y + 4.5, 92.3), 0.045, 0.015, rngT, 0x544b42, 1, 4);
    // gravetos secos ao longo dos galhos grossos (quebram a silhueta em "T")
    for (const pts of mainLimbs) {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1].clone().lerp(pts[i], 0.3 + rngT() * 0.4); // sobre o próprio segmento torto
        const c = a.clone().add(V((rngT() - 0.5) * 1.6, 0.5 + rngT() * 1.0, (rngT() - 0.5) * 1.6));
        crookedLimb(b, a, c, 0.035, 0.01, rngT, 0x544b42, 1, 4);
      }
    }
    const nt = world.node(trunkTop, 'tree');
    const nb1 = world.node(br1, 'tree');
    link(nt, nb1);
    linkToHouse(nb1, 'zila');
    { const n = nearestOf(zNodes.map((id) => world.graph.nodes[id]), tb); if (n) link(nt, n.id); }
    pt('mangueira', tb);
    pt('zila_roof_branch', br1.clone());
  }
  // mangueira morta encostada atrás da casa_s3 (atalho dela entre os quintais)
  {
    const tb = gp(-10.5, 16.8);
    const top = V(-11.2, tb.y + 4.6, 14.8);
    limb(b, 'bark', tb.clone().setY(tb.y - 0.4), top, 0.26, 0.15, 7, 0x4f473f);
    b.collider(tb.x, tb.y + 1.2, tb.z, 0.45, 2.4, 0.45, 0, 'wood');
    for (const e of [V(-13.5, tb.y + 5.3, 13.2), V(-8.2, tb.y + 5.0, 15.6), V(-12.2, tb.y + 3.6, 18.6)]) crookedLimb(b, top, e, 0.12, 0.035, rngT, 0x544b42, 2, 5);
    const n = world.node(top, 'tree');
    linkToHouse(n, 'casa_s3');
  }

  // cemitério: cerca de mourão em anel (portão a NE), carneiras vazias, túmulos, cruzes
  {
    const gateA = -74 * Math.PI / 180;
    const ring: V3[] = [];
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const a = gateA + 0.11 + (i / N) * (TAU - 0.22);
      ring.push(V(CEM.x + Math.cos(a) * CEM.r, 0, CEM.z + Math.sin(a) * CEM.r));
    }
    const tops = fence(b, ring, rng, gy, { spacing: 2.4, wires: 0.75, h: 1.35 });
    const ids = tops.map((p) => world.node(p, 'fence'));
    for (let i = 0; i < ids.length - 1; i++) if (tops[i].distanceTo(tops[i + 1]) < 3.6) link(ids[i], ids[i + 1]);
    const capRoof = roofOf('capela');
    // capela ↔ mourão mais próximo
    {
      let best: [number, number] | null = null, bd = Infinity;
      for (const c of capRoof) for (let i = 0; i < ids.length; i++) { const d = c.p.distanceToSquared(tops[i]); if (d < bd) { bd = d; best = [c.id, ids[i]]; } }
      if (best) { link(best[0], best[1]); pt('climax_capela_roof', world.graph.nodes[best[0]].p); pt('climax_fence', world.graph.nodes[best[1]].p); }
    }
    // portão: pilares de alvenaria e uma folha de ferro aberta
    const gp0 = V(CEM.x + Math.cos(gateA - 0.08) * CEM.r, 0, CEM.z + Math.sin(gateA - 0.08) * CEM.r);
    const gp1 = V(CEM.x + Math.cos(gateA + 0.11) * CEM.r, 0, CEM.z + Math.sin(gateA + 0.11) * CEM.r);
    for (const g of [gp0, gp1]) { const yy = gy(g.x, g.z); b.box('plaster', g.x, yy + 0.6, g.z, 0.45, 1.9, 0.45, gateA, { color: 0xb2aa98, collide: 'stone' }); }
    { const yy = gy(gp0.x, gp0.z); const dir = gateA + Math.PI / 2 - 1.2; const e = V(gp0.x + Math.sin(dir) * 1.3, yy + 0.8, gp0.z + Math.cos(dir) * 1.3); bar(b, 'iron', V(gp0.x, yy + 0.25, gp0.z), e.clone().setY(yy + 0.25), 0.03, 0x2a2420); bar(b, 'iron', V(gp0.x, yy + 1.35, gp0.z), e.clone().setY(yy + 1.35), 0.03, 0x2a2420); for (let k = 1; k < 7; k++) { const q = V(gp0.x, 0, gp0.z).lerp(e, k / 7); b.cyl('iron', q.x, yy + 0.25, q.z, 0.012, 0.012, 1.1, 4, { color: 0x2a2420 }); } }
    const gm = gp0.clone().lerp(gp1, 0.5);
    const out = V(gm.x + Math.cos(gateA) * 1.8, 0, gm.z + Math.sin(gateA) * 1.8);
    pt('cemiterio_gate', gp(out.x, out.z));

    // João Batista e a cova marcada, perto da borda leste (capela, cerca e mangueira em volta)
    const jb = gp(-50.6, 66.5);
    tomb(b, jb.x, jb.y, jb.z, 0, rng, true);
    decal(root, headstoneTex(['JOÃO BATISTA', 'FERREIRA DA CRUZ', '1962 – 1971']), 0.5, 0.38, V(jb.x, jb.y + 0.85, jb.z - 0.7 + 0.065 - 0.13), Math.PI, { transparent: false });
    cross(b, jb.x, jb.y + 1.2, jb.z - 0.62, 0, 0.5, 'iron');
    pt('joao_batista', V(jb.x, jb.y, jb.z - 1.3));
    const og = gp(-49.0, 66.5);
    emptyVault(b, og.x, og.y, og.z, 0, rng);
    pt('open_grave', og);
    pt('open_grave_head', V(og.x, og.y, og.z - 0.75));
    pt('open_grave_edge', gp(og.x + 0.95, og.z + 0.2));
    pt('climax_descent', gp(og.x + 0.7, og.z - 0.4));
    // fita laranja em volta (estacas) e a tábua "ZILÁ"
    const corners = [[-0.7, -1.3], [0.7, -1.3], [0.7, 1.3], [-0.7, 1.3]].map(([dx, dz]) => V(og.x + dx, gy(og.x + dx, og.z + dz), og.z + dz));
    for (const c of corners) { b.cyl('bark', c.x, c.y - 0.3, c.z, 0.03, 0.025, 1.0, 5, { color: 0x6a5a48 }); }
    for (let i = 0; i < 4; i++) { const a = corners[i], c = corners[(i + 1) % 4]; bar(b, 'tape', a.clone().setY(a.y + 0.6), c.clone().setY(c.y + 0.58), 0.04, 0xffffff); }
    {
      const zp = V(og.x + 0.25, og.y + 0.45, og.z - 1.38);
      const m = decal(root, zilaPlankTex(), 0.8, 0.2, zp, 0, { transparent: false, pitch: -0.35 });
      m.castShadow = true;
      b.box('planks', zp.x, zp.y - 0.02, zp.z - 0.03, 0.82, 0.22, 0.03, 0, { color: 0x5a4a3a });
      pt('zila_plank', V(zp.x, og.y, zp.z));
    }
    // mangueira morta do cemitério (o galho por onde ela desce no clímax)
    {
      const tb = gp(-46.2, 69.6);
      const top = V(-46.6, tb.y + 3.6, 69.0);
      limb(b, 'bark', tb.clone().setY(tb.y - 0.4), top, 0.28, 0.18, 7, 0x524a41);
      b.collider(tb.x, tb.y + 1.3, tb.z, 0.5, 2.6, 0.5, 0, 'wood');
      const branch = V(-48.6, tb.y + 3.0, 67.3);
      crookedLimb(b, top, branch, 0.13, 0.05, rngT, 0x564d44, 1, 6, 0.06);
      crookedLimb(b, branch, V(-49.6, tb.y + 2.6, 66.4), 0.05, 0.015, rngT, 0x564d44, 1, 4);
      for (const e of [V(-44.4, tb.y + 4.9, 70.4), V(-46.0, tb.y + 5.2, 72.2), V(-47.8, tb.y + 4.4, 71.4)]) crookedLimb(b, top, e, 0.1, 0.025, rngT, 0x564d44, 2, 5);
      const nt = world.node(top, 'tree'), nbr = world.node(branch, 'tree');
      link(nt, nbr);
      let bi = 0, bd = Infinity;
      tops.forEach((p, i) => { const d = p.distanceToSquared(top); if (d < bd) { bd = d; bi = i; } });
      link(nt, ids[bi]);
      pt('mangueira_cemiterio', tb);
      pt('climax_branch', branch);
    }
    // carneiras vazias de traslado (com plaquinha) e túmulos fechados
    const pl = plaqueTex();
    const plMat = new THREE.MeshStandardMaterial({ map: pl, roughness: 0.6, metalness: 0.4 });
    const plGeo = new THREE.PlaneGeometry(0.26, 0.13);
    const plaques: THREE.Matrix4[] = [];
    const used: V3[] = [jb, og, gp(-46.2, 69.6)];
    let placed = 0;
    for (let k = 0; k < 140 && placed < (low ? 22 : 30); k++) {
      const a = rng() * TAU, rr = 2.5 + Math.sqrt(rng()) * 10.5;
      const x = CEM.x + Math.cos(a) * rr, z = CEM.z + Math.sin(a) * rr;
      const p = gp(x, z);
      if (used.some((u) => Math.hypot(u.x - x, u.z - z) < 2.6)) continue;
      if (Math.hypot(x - (CEM.x + Math.cos(gateA) * 10), z - (CEM.z + Math.sin(gateA) * 10)) < 4) continue; // corredor do portão
      used.push(p);
      placed++;
      const rot = (rng() - 0.5) * 0.25;
      const kind = rng();
      if (kind < 0.55) {
        const q = emptyVault(b, x, p.y, z, rot, rng);
        plaques.push(new THREE.Matrix4().compose(V(q.x, q.y, q.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot + Math.PI, 0)), V(1, 1, 1)));
      } else if (kind < 0.8) tomb(b, x, p.y, z, rot, rng, rng() < 0.2);
      else cross(b, x, p.y, z, rot, 0.9 + rng() * 0.4, rng() < 0.5 ? 'iron' : 'planks', rng() - 0.5);
    }
    const im = new THREE.InstancedMesh(plGeo, plMat, plaques.length);
    plaques.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    root.add(im);
  }
  pt('e16_view', gp(-24, 82));

  // casas de pau a pique: entulho e jirau
  for (const s of [pp1, pp2]) {
    const H = hx(s);
    debris(b, H.p(0, 0).x, H.y, H.p(0, 0).z, 1.4, 6, rng);
    { const q = H.p(1.4, -1.2); b.box('planks', q.x, H.y + 0.5, q.z, 1.6, 0.06, 0.8, H.r(0), { color: 0x5a4a3a, collide: 'wood' }); }
    pt(s.id, H.p(-0.8, 3.4).setY(gy(H.p(-0.8, 3.4).x, H.p(-0.8, 3.4).z)));
  }

  let puddleMat: THREE.MeshStandardMaterial | null = null;
  // =====================================================================================================
  // 9. LEITO: tábuas da Lúcia, Brasília, barcos, paliteiro, poças, peixes
  // =====================================================================================================
  {
    // trilha de tábuas da Brasília até a janela dos fundos de Zilá
    const route = [V(14, 0, 19), V(10.5, 0, 40), V(6, 0, 62), V(3, 0, 80), V(3.6, 0, 95.6), V(-2.2, 0, 97.2), V(-5.6, 0, 95.1)];
    let acc = 0;
    for (let i = 0; i < route.length - 1; i++) {
      const a = route[i], c = route[i + 1];
      const L = Math.hypot(c.x - a.x, c.z - a.z);
      const n = Math.ceil(L / 1.9);
      for (let k = 0; k < n; k++) {
        acc++;
        if (rng() < 0.05) continue; // uma ou outra afundou
        const t0 = k / n, t1 = (k + 1) / n;
        const p0 = a.clone().lerp(c, t0), p1 = a.clone().lerp(c, t1);
        const m = p0.clone().lerp(p1, 0.5);
        const y = Math.max(gy(p0.x, p0.z), gy(p1.x, p1.z), gy(m.x, m.z)) + 0.035;
        const yaw = Math.atan2(-(p1.z - p0.z), p1.x - p0.x) + (rng() - 0.5) * 0.08;
        const off = (rng() - 0.5) * 0.12;
        for (const sx of [-0.17, 0.17]) {
          const q = loc(m.x, m.z, yaw, 0, sx + off);
          b.box('planks', q.x, y, q.z, Math.min(2.0, L / n + 0.12), 0.05, 0.3, yaw, { color: 0x6a5a48, collide: 'wood', uvScale: 1, cast: false });
        }
        if (acc % 9 === 0) { const q = loc(m.x, m.z, yaw, 0, -0.45); stake(q.x, q.z); }
      }
    }
    pt('planks_start', gp(14, 19));
    pt('planks_mid', gp(6, 62));
    pt('planks_end', gp(-2.2, 97.2));
    pt('flee_mud', gp(-16, 84));
    pt('aurora_ora', P.ora_pedra.clone());
    // S1: as três fotos da Lúcia (onde se reenquadra e para onde olhar)
    pt('s1_photo1', gp(30, 1.5)); pt('s1_photo1_look', world.points.get('venda:ridge')!.clone());
    pt('s1_photo2', gp(-46, 9)); pt('s1_photo2_look', world.points.get('escola:ridge')!.clone());
    pt('s1_photo3', gp(5.6, 64)); pt('s1_photo3_look', world.points.get('zila:ridge')!.clone());
    addProp('pickup_s1', cellsGroup(1), V(5.85, gy(5.85, 64.4) + 0.07, 64.4), 0.7);
    pt('pickup_s1', V(5.85, gy(5.85, 64.4) + 0.06, 64.4));
  }
  {
    // Brasília do Zé do Brejo (S4)
    const bp = gp(12, 15.5);
    brasilia(b, bp.x, bp.y, bp.z, 0.08);
    decal(root, signTex(['ZÉ DO BREJO', 'FRETES'], '#7c7a5a', '#e8e2c8', 256, 96, '#7c7a5a'), 1.1, 0.42, V(bp.x - 0.4, bp.y + 0.55, bp.z - 0.805), Math.PI + 0.08, { transparent: false, opacity: 0.9 });
    pt('brasilia', gp(bp.x - 0.4, bp.z - 1.6));
    addProp('pickup_s4', cellsGroup(1), V(bp.x - 0.9, bp.y + 0.62, bp.z + 0.1), 0.3);
    pt('pickup_s4', V(bp.x - 0.9, bp.y + 0.62, bp.z + 0.1));
  }
  {
    // barcos encalhados
    for (const [x, z, r, t] of [[40, 52, 0.4, 0.25], [46.5, 58, -0.7, -0.18], [36, 62.5, 1.9, 0.35]] as const) boat(b, x, gy(x, z) - 0.15, z, r, t);
    pt('boats', gp(41, 57));
  }
  prog(0.55);
  await tick();
  {
    // paliteiro: troncos brancos como osso, longe das casas (> 25 m)
    const n = low ? 48 : 78;
    let placed = 0;
    const sites: V3[] = [];
    for (let k = 0; k < 400 && placed < n; k++) {
      const x = 62 + rng() * 58, z = -38 + rng() * 140;
      if (sites.some((s) => Math.hypot(s.x - x, s.z - z) < 3.2)) continue;
      const y = gy(x, z);
      if (y < WATER_Y + 0.2) continue;
      sites.push(V(x, y, z));
      placed++;
      const h = 3 + rng() * 6.5;
      deadTree(b, x, y, z, h, rng, 0.8 + rng() * 0.6, rng() < 0.7 ? 0xc6bfb1 : 0x9c9488);
      b.collider(x, y + h / 2, z, 0.3 + h * 0.03, h, 0.3 + h * 0.03, 0, 'wood');
    }
    pt('paliteiro', gp(90, 30));
    // tocos caídos
    for (let i = 0; i < 18; i++) { const x = 64 + rng() * 54, z = -30 + rng() * 120; const y = gy(x, z); const a = V(x, y + 0.15, z), c = V(x + (rng() - 0.5) * 6, y + 0.1, z + (rng() - 0.5) * 6); c.y = gy(c.x, c.z) + 0.1; limb(b, 'bark', a, c, 0.16, 0.08, 5, 0xb5ae9f); }
  }
  {
    // árvores mortas esparsas entre o leito e a vila
    for (const [x, z, h] of [[-28, 34, 6], [22, 26, 5], [-75, 30, 7], [-90, -20, 6.5], [30, -60, 5], [-60, -40, 6], [8, 70, 4.5], [-30, 100, 5]] as const) deadTree(b, x, gy(x, z), z, h, rng, 1.2, 0x5a524a);
  }
  {
    // poças (refletem a lua) e peixes mortos
    const pg: number[] = [], pi: number[] = [];
    let count = 0;
    for (let k = 0; k < 400 && count < (low ? 26 : 44); k++) {
      const x = -70 + rng() * 170, z = -30 + rng() * 140;
      const r = 0.6 + rng() * 1.6;
      let lo = Infinity, hi = -Infinity;
      for (let s = 0; s < 7; s++) { const a = (s / 7) * TAU; const h = gy(x + Math.cos(a) * r, z + Math.sin(a) * r); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const hc = gy(x, z);
      lo = Math.min(lo, hc); hi = Math.max(hi, hc);
      if (hi - lo > 0.07 || hc < WATER_Y + 0.15) continue;
      if (world.zoneAt(V(x, hc + 0.5, z), r + 0.5)) continue;
      count++;
      const base0 = pg.length / 3;
      pg.push(x, hi + 0.02, z);
      const seg = 12;
      for (let s = 0; s < seg; s++) { const a = (s / seg) * TAU; const rr = r * (0.75 + rng() * 0.35); pg.push(x + Math.cos(a) * rr * 1.2, hi + 0.02, z + Math.sin(a) * rr); }
      for (let s = 0; s < seg; s++) pi.push(base0, base0 + 1 + ((s + 1) % seg), base0 + 1 + s);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pg, 3));
    const nrm = new Float32Array(pg.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.setIndex(pi);
    // sem mapa de ambiente, um espelho liso só devolve o brilho especular da lua: as poças viravam buracos pretos no
    // chão. O emissivo faz as vezes do reflexo do céu e acompanha a cor do fundo (noite, tempestade, aurora, dia) no update
    const pm = new THREE.MeshStandardMaterial({ color: 0x0c1218, roughness: 0.05, metalness: 0.35, emissive: 0x000000, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    puddleMat = pm;
    const puddles = new THREE.Mesh(geo, pm);
    puddles.receiveShadow = true;
    puddles.name = 'puddles';
    root.add(puddles);
    for (let i = 0; i < 16; i++) {
      const x = -60 + rng() * 150, z = 78 + rng() * 24;
      const y = gy(x, z);
      if (y < WATER_Y + 0.05) continue;
      b.box('metal', x, y + 0.03, z, 0.32, 0.05, 0.1, rng() * 6, { color: 0x8a9098, cast: false });
    }
  }

  // =====================================================================================================
  // 10. LIMITES NATURAIS: cerca da concessionária (norte), cercas de sítio (leste/oeste), beira d'água (sul)
  // =====================================================================================================
  {
    const ring = [V(-150, 0, 108), V(-150, 0, -95), V(40, 0, -95), V(62, 0, -125), V(124, 0, -125), V(124, 0, 108)];
    fence(b, ring, rng, gy, { spacing: 3.0, wires: 1, h: 1.45 });
    // cancela no acesso da estrada (fechada atrás do carro)
    const cy = gy(124, -116);
    b.cyl('metal', 124, cy - 0.2, -112.5, 0.08, 0.08, 1.3, 8, { color: 0x6a6a64 });
    for (let i = 0; i < 8; i++) bar(b, 'paint', V(124, cy + 1.0, -112.5 - i * 0.6), V(124, cy + 1.0, -113.1 - i * 0.6), 0.08, i % 2 ? 0xd8d4c8 : 0x9a2018);
    // beira d'água: onde a lama vira água funda, uma linha de tocos e o chão some — colisores dentro d'água
    for (let x = -150; x <= 124; x += 4) {
      let zEdge = -1;
      for (let z = 92; z < 165; z += 0.5) if (gy(x, z) < WATER_Y - 0.5) { zEdge = z; break; }
      if (zEdge < 0) continue;
      b.collider(x, WATER_Y + 0.5, zEdge, 4.4, 4, 0.6, 0, 'mud');
      if (rng() < 0.45) { const zz = zEdge - 1 - rng() * 2; const y = gy(x, zz); b.cyl('bark', x + rng() * 2, y - 0.4, zz, 0.08, 0.05, 1.2 + rng(), 5, { color: 0x6a645a, rx: (rng() - 0.5) * 0.4 }); }
    }
  }
  pt('e13_dog', V(140, gy(122, -40) + 3, -40));
  prog(0.7);
  await tick();

  // =====================================================================================================
  // 11. MONTAGEM: geometria estática fundida
  // =====================================================================================================
  b.build(get, root, true);
  // portas e decalques não precisam atualizar matriz todo quadro
  prog(0.85);

  // =====================================================================================================
  // 12. LUZES: fontes nomeadas + velas, servidas por um pool fixo de PointLights
  // =====================================================================================================
  const srcs = new Map<string, LSrc>();
  const addSrc = (id: string, pos: V3, color: number, base0: number, dist: number, on: boolean, flicker: number, glow: THREE.Object3D[] = []): LSrc => {
    const s: LSrc = { id, pos: pos.clone(), color: new THREE.Color(color), base: base0, dist, on, k: 1, flicker, glow };
    srcs.set(id, s);
    for (const g of glow) g.visible = on;
    return s;
  };
  // luz da torre (lanterna da Lúcia piscando): brilho que atravessa a neblina para ser visto da guarita
  {
    const T = hx(tower);
    const g = new THREE.Group();
    const big = glowSprite(0xfff0d0, 3.2, false);
    const core = glowSprite(0xffffff, 0.9, false);
    g.add(big, core);
    g.position.copy(T.p(2.45, -1.45, 9.9 + 1.45));
    root.add(g);
    props.tower_light = g;
    addSrc('tower_window', T.p(1.6, -1.45, 9.9 + 1.2), 0xfff0d8, 40, 16, false, 0, [g]);
  }
  {
    const G = hx(guarita);
    const bulbP = G.p(-0.7, 1.75, 2.35);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), glowMat(0xffe2a8, 1, false));
    bulb.position.copy(bulbP);
    root.add(bulb);
    const halo = glowSprite(0xffcf8a, 0.9);
    halo.position.copy(bulbP);
    root.add(halo);
    b.box('metal', bulbP.x, bulbP.y + 0.12, bulbP.z, 0.04, 0.2, 0.04, 0);
    addSrc('guarita_lamp', bulbP.clone().setY(bulbP.y - 0.1), 0xffd59a, 10, 14, true, 0.03, [halo]);
  }
  {
    const hlp = props.miro_headlamp;
    const lens = hlp.userData.lens as THREE.Object3D;
    addSrc('miro_headlamp', hlp.position.clone().setY(hlp.position.y + 0.25), 0xfff0d0, 5, 8, false, 0, [lens]);
  }
  {
    const ab = props.abajur;
    const shade = (ab.children[2] as THREE.Mesh).material as THREE.MeshStandardMaterial;
    const glow = new THREE.Object3D();
    addSrc('abajur', ab.position.clone().setY(ab.position.y + 0.42), 0xffc070, 7, 7, false, 0.02, [glow]);
    glow.userData.onToggle = (on: boolean) => { shade.emissive.set(on ? 0x8a5a20 : 0x000000); };
  }
  {
    const lam = props.zila_lamparina;
    addSrc('zila_lamparina', lam.position.clone().setY(lam.position.y + 0.12), 0xffa850, 3, 6, false, 0.12, [lam.userData.flame as THREE.Object3D]);
  }
  for (const r of oraRecs) addSrc('candle:' + r.id, r.ora.candle.clone().setY(r.ora.candle.y + 0.2), 0xffa04a, 3.2, 8, false, 0.18, []);

  const poolN = low ? 3 : 4;
  const pool: { light: THREE.PointLight; src: LSrc | null }[] = [];
  for (let i = 0; i < poolN; i++) {
    const L = new THREE.PointLight(0xffffff, 0, 8, 2);
    L.castShadow = false;
    L.name = 'pool_light_' + i;
    root.add(L);
    pool.push({ light: L, src: null });
  }
  let assignT = 0;
  const playerP = V(0, 0, 0);
  const assign = () => {
    const cand: { s: LSrc; score: number }[] = [];
    for (const s of srcs.values()) {
      if (!s.on || s.k <= 0) continue;
      const d = s.pos.distanceTo(playerP);
      if (d > s.dist + 30) continue;
      cand.push({ s, score: (s.base * s.k) / (1 + d * d) * (pool.some((p) => p.src === s) ? 1.3 : 1) });
    }
    cand.sort((a, c) => c.score - a.score);
    const want = cand.slice(0, poolN).map((c) => c.s);
    // mantém quem já tem luz; preenche as livres
    for (const p of pool) if (p.src && !want.includes(p.src)) p.src = null;
    for (const s of want) {
      if (pool.some((p) => p.src === s)) continue;
      const free = pool.find((p) => !p.src);
      if (!free) break;
      free.src = s;
      free.light.position.copy(s.pos);
      free.light.color.copy(s.color);
      free.light.distance = s.dist;
    }
    for (const p of pool) if (!p.src) p.light.intensity = 0;
  };

  const setLight = (id: string, on: boolean, intensity?: number): void => {
    const s = srcs.get(id);
    if (!s) { console.warn('[level] luz inexistente', id); return; }
    s.on = on;
    if (intensity !== undefined) s.k = intensity;
    for (const g of s.glow) {
      g.visible = on;
      (g.userData.onToggle as ((v: boolean) => void) | undefined)?.(on);
      if (on && (g as THREE.Sprite).isSprite) ((g as THREE.Sprite).material as THREE.SpriteMaterial).opacity = Math.min(1, s.k);
    }
    if (id === 'tower_window') {
      const g = props.tower_light;
      g.visible = on;
      for (const c of g.children) ((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = Math.min(1, s.k);
      const lens = props.lucia_flashlight?.userData.lens as THREE.Object3D | undefined;
      if (lens) lens.visible = on;
    }
    assignT = 0;
  };
  const setCandle = (id: string, lit: boolean): void => {
    const r = oraRecs.find((o) => o.id === id);
    if (!r) { console.warn('[level] oratório inexistente', id); return; }
    r.ora.lit = lit;
    r.group.visible = lit;
    const s = srcs.get('candle:' + id);
    if (s) s.on = lit;
    assignT = 0;
  };

  // =====================================================================================================
  // 13. VALIDAÇÃO (dev): grafo conexo e nenhum nó dentro do raio de um oratório
  // =====================================================================================================
  if (import.meta.env?.DEV) {
    const rep = checkGraph(world, oratorios);
    if (rep.components > 1) console.warn('[level] grafo da criatura com', rep.components, 'componentes', rep.sizes, rep.isolated.slice(0, 8));
    if (rep.nearOratorio.length) console.warn('[level] nós dentro do raio de oratório:', rep.nearOratorio);
    console.info('[level] grafo:', world.graph.nodes.length, 'nós ·', rep.edges, 'arestas · pontos:', Object.keys(P).length, '· esconderijos:', hides.length);
  }

  // =====================================================================================================
  // 14. UPDATE
  // =====================================================================================================
  const spawnP = P.car_front;
  pt('spawn', spawnP);
  const spawn = { x: spawnP.x, z: spawnP.z, yaw: yawTo(spawnP, V(-59, spawnP.y - 4, -7.3)) };
  const bellBase = props.bell.rotation.clone();
  let bellT = 0;
  const update = (dt: number, t: number, player: V3): void => {
    playerP.copy(player);
    // poças: reflexo do céu. O fundo (linear) é bem mais escuro que a cúpula com estrelas: à noite ×4; nos céus claros
    // (aurora, dia) o ganho cai para o reflexo não brilhar mais que o próprio céu
    const bg = ctx.scene.background;
    if (puddleMat && bg instanceof THREE.Color) {
      const lum = Math.max(1e-4, 0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b);
      puddleMat.emissive.copy(bg).multiplyScalar(Math.min(4, Math.max(1, 0.045 / lum)));
    }
    assignT -= dt;
    if (assignT <= 0) { assign(); assignT = 0.25; }
    for (const p of pool) {
      const s = p.src;
      if (!s) continue;
      let f = 1;
      if (s.flicker > 0) f = 1 - s.flicker + s.flicker * (0.55 + 0.45 * Math.sin(t * 13.1 + s.pos.x) * Math.sin(t * 7.3 + s.pos.z) + 0.25 * Math.sin(t * 31.7));
      p.light.intensity = s.base * s.k * f;
    }
    // chamas das velas
    for (const r of oraRecs) {
      if (!r.ora.lit) continue;
      const f = 0.85 + 0.15 * Math.sin(t * 17 + r.ora.candle.x) + 0.08 * Math.sin(t * 41 + r.ora.candle.z);
      r.flame.scale.set(1, f, 1);
      r.flame.position.x = Math.sin(t * 3.1 + r.ora.candle.z) * 0.002;
    }
    // E2: a fiação balança sem vento
    const w = props.e2_wire;
    if (w) {
      const sw = w.userData.sway as number;
      if (sw > 0.001) {
        w.userData.phase = (w.userData.phase as number) + dt * 3.2;
        w.rotation.x = 0;
        w.updateMatrix();
        w.children.forEach((c) => { c.rotation.x = Math.sin(w.userData.phase as number) * 0.5 * sw; });
        w.userData.sway = sw * Math.pow(0.86, dt);
      }
    }
    // sino
    const bs = props.bell.userData.swing as number;
    if (bs > 0.001) {
      bellT += dt;
      props.bell.rotation.set(bellBase.x, bellBase.y, bellBase.z + Math.sin(bellT * 2.4) * 0.35 * bs);
      props.bell.userData.swing = bs * Math.pow(0.8, dt);
    }
    // E10: o berço balança 1 cm, uma vez
    const cr = props.crib;
    const rock = cr.userData.rock as number;
    if (rock > 0) {
      cr.userData.rock = Math.max(0, rock - dt * 0.9);
      const k = Math.sin((1 - cr.userData.rock) * Math.PI * 3) * cr.userData.rock;
      cr.position.copy(cr.userData.base as V3).add(V(Math.cos(cr.rotation.y) * 0.01 * k, 0, -Math.sin(cr.rotation.y) * 0.01 * k));
    }
    // lamparina e abajur: brilho trêmulo do halo
    const lamFlame = props.zila_lamparina.userData.flame as THREE.Sprite;
    if (lamFlame.visible) lamFlame.scale.setScalar(0.28 + Math.sin(t * 11) * 0.02);
  };

  prog(1);
  return {
    root, world, points: P, oratorios, hides, props, spawn, update, setCandle, setLight,
  };
}

// =====================================================================================================
// Validação do grafo de superfícies (usada em dev e pelo teste de QA)
// =====================================================================================================
export function checkGraph(world: World, oratorios: Oratorio[]): { components: number; sizes: number[]; edges: number; isolated: string[]; nearOratorio: string[] } {
  const nodes = world.graph.nodes;
  const seen = new Int32Array(nodes.length).fill(-1);
  const sizes: number[] = [];
  let edges = 0;
  for (const s of world.graph.edges.values()) edges += s.size;
  edges /= 2;
  for (let i = 0; i < nodes.length; i++) {
    if (seen[i] >= 0) continue;
    const comp = sizes.length;
    let size = 0;
    const st = [i];
    seen[i] = comp;
    while (st.length) {
      const n = st.pop()!;
      size++;
      for (const m of world.graph.edges.get(n) ?? []) if (seen[m] < 0) { seen[m] = comp; st.push(m); }
    }
    sizes.push(size);
  }
  const main = sizes.indexOf(Math.max(...sizes));
  const isolated = nodes.filter((n) => seen[n.id] !== main).map((n) => `${n.id}:${n.s}:${n.house ?? '-'}`);
  const nearOratorio: string[] = [];
  for (const n of nodes) for (const o of oratorios) {
    const d = Math.hypot(n.p.x - o.candle.x, n.p.z - o.candle.z);
    if (d < o.radius + 0.3) nearOratorio.push(`${n.id}:${n.s}:${n.house ?? '-'}→${o.id} (${d.toFixed(1)} m)`);
  }
  return { components: sizes.length, sizes, edges, isolated, nearOratorio };
}
