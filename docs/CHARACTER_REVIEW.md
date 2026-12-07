# VAZANTE — Revisão de personagens (protocolo, notas e correções)

Regra do projeto: **nada amador ou *uncanny* por defeito técnico; o que tirar menos de 8/10 é refeito.**
Esta revisão foi feita em dezembro de 2026, de forma independente do trabalho de construção. Ela avalia cada modelo
**isolado** (renders de estúdio) e **em contexto** (capturas do jogo, na distância, luz e enquadramento em que o jogador
de fato o vê). A nota que vale para a regra é a **em contexto**, mas a nota isolada também fica registrada, para mostrar
o que o jogo está escondendo.

## 1. Protocolo

1. **Renders de estúdio** (`tools/chars/render_review.py`, Cycles): frente, lado, costas, rosto e mãos, cada um em duas luzes.
   "neutral" é um estúdio de 3 pontos. "game" é noite, contraluz fria de lua e cone quente de lanterna. Ficam salvas só as
   folhas de contato (`*_sheet.png`).
2. **Capturas no jogo** (`tools/qa/chars.mjs`, build de produção, Chromium headless com WebGL/SwiftShader): o personagem é
   posto exatamente onde o roteiro o usa (`story.applyActors()`, `creature.place(...)`). A câmera fica na altura do olho
   e nas distâncias da tabela "Exposição planejada" de `CHARACTERS.md`, com a lanterna do jogo.
3. **Verificação técnica:** cada GLB é lido com glTF-Transform (meshopt) e conferido: esqueleto, clipes e nós. No jogo,
   confere-se que `actors.ts` usa o GLB e não o substituto procedural (`isFallback=false`) e que o console não tem erros.
4. **Notas de 0 a 10** em seis critérios: silhueta/leitura, anatomia/proporções, materiais/texturas,
   rig/deformação/animação, aderência à direção de arte (`CHARACTERS.md`) e risco de *uncanny* em contexto
   (10 = sem risco). A nota geral **não é a média**: o pior defeito visível em contexto limita a nota.
5. O que ficou abaixo de 8 foi corrigido (rebuild nos scripts de `tools/chars/`, materiais, poses ou exposição no código
   do jogo). Depois disso, o modelo foi renderizado de novo, recapturado no jogo e reavaliado.

## 2. Resultado

| Personagem | Arquivo | Antes (isolado / em contexto) | Depois (isolado / em contexto) |
|---|---|---|---|
| Criatura (Zilá) | `creature.glb` | 5,5 / 6,5 | 7 / **8** |
| Lúcia | `lucia.glb` | 4,5 / **3** (em pé no sótão) | 7 / **8** |
| Miro vivo (guarita, Ato 1) | `miro_seated.glb` (novo) | — / **1** (corpo deitado esticado 2,8×) | 7,5 / **8** |
| Miro morto (catre, Ato 2) | `miro.glb` | 5 / **2** (boneco de cápsulas no lugar do GLB) | 7 / **8** |
| Mãos de Marta (1ª pessoa) | `hands.glb` | 6 / **0** (não eram usadas no jogo) | 7 / **8** |
| Zilá viva (foto de jornal) | `zila_photo.webp` | 8 / 8 | 8 / 8 (sem mudança) |

### Notas por critério (depois; entre parênteses, antes)

| Critério | Criatura | Lúcia | Miro vivo | Miro morto | Mãos |
|---|---|---|---|---|---|
| Silhueta / leitura | 8 (8) | 8 (5) | 8 (1) | 8 (2) | 8 (—) |
| Anatomia / proporções | 7 (7) | 7 (7) | 8 (1) | 7 (7) | 7 (6) |
| Materiais / texturas | 7 (5) | 7 (4) | 7 (—) | 7 (5) | 7 (6) |
| Rig / deformação / animação | 7 (7) | 8 (3) | 7 (1) | 8 (2) | 7 (—) |
| Direção de arte | 8 (6) | 7 (4) | 8 (—) | 8 (3) | 8 (—) |
| Risco de *uncanny* em contexto | 8 (7) | 8 (3) | 8 (1) | 8 (2) | 8 (—) |

Imagens:
- Antes, no jogo: [ingame_before.jpg](img/review/ingame_before.jpg). Mostra o Miro gigante sobre um catre e uma cadeira
  dobrados, o Miro morto feito de cápsulas e a Lúcia em pé no sótão e no oratório.
- Depois, no jogo: [ingame_after_humans.jpg](img/review/ingame_after_humans.jpg),
  [ingame_after_creature_hands.jpg](img/review/ingame_after_creature_hands.jpg),
  [ingame_after_closeup_lucia_miro.jpg](img/review/ingame_after_closeup_lucia_miro.jpg) e
  [ingame_after_hands_closeup.jpg](img/review/ingame_after_hands_closeup.jpg).
- Estúdio, antes: [criatura](img/review/before_creature_sheet.jpg), [Lúcia](img/review/before_lucia_sheet.jpg),
  [Miro](img/review/before_miro_sheet.jpg) e [mãos](img/review/before_hands_sheet.jpg).
- Estúdio, depois: [criatura](img/review/creature_sheet.png), [Lúcia](img/review/lucia_sheet.png),
  [Miro morto](img/review/miro_sheet.png), [Miro vivo](img/review/miro_seated_sheet.png) e
  [mãos](img/review/hands_sheet.png). Também há os [clipes da Lúcia](img/review/lucia_clips.jpg), as
  [silhuetas da criatura](img/review/creature_silhouettes.png) e o [render da foto de Zilá](img/review/zila_photo_render.jpg).

## 3. Defeitos encontrados e correções

### Integração no jogo (os defeitos mais graves estavam aqui, não nos modelos)

| Defeito | Causa | Correção |
|---|---|---|
| **Miro vivo era o cadáver, esticado 2,8×.** No jogo aparecia um catre gigante e uma cadeira branca enorme, com o corpo largado em cima. | O `loadActor` media a altura pela caixa (o corpo deitado mede 0,6 m) e reescalava. Além disso, o IK "sentado" era aplicado num esqueleto cujo repouso é deitado, e uma cadeira procedural era somada à cadeira do cenário. | Foi criado o modelo novo `miro_seated.glb`, cuja pose de repouso é a pose sentada (descrita abaixo). O `actors.ts` agora confia na altura declarada no `rig.json` e não soma cadeira (o cenário já tem uma). O Miro ganhou respiração e giros lentos de cabeça procedurais (`addSeatedIdle`): ele olha o escuro dos telhados e volta ao chão, sem nunca encarar Marta. |
| **Miro morto era um boneco de cápsulas** (`makeDeadMiro`). O `miro.glb` nunca era usado. | — | O `story.ts` agora carrega `loadActor('miro_dead')` (`miro.glb`) e `mountCorpse` o deita sobre o catre do cenário, com a cabeça na cabeceira (ponto novo `miro_body_head` em `level.ts`). O catre do GLB fica escondido. O boneco antigo só aparece se o arquivo faltar. |
| **Lúcia em pé (`idle`) no sótão e no oratório**, o que contradiz a história (paralisia, deitada). | A regex de escolha de clipe caía em `idle`. | O `applyActors` agora toca `lie_back` no sótão e `sit_ground` no oratório (abraçando os joelhos, encostada na pedra). |
| **`hands.glb` não era usado.** Só aparecia uma lanterna flutuando. | — | `loadHands` + `Player.setHandsModel`. A mão direita e o antebraço são encaixados no cabo da lanterna do jogo pelo `grip_cam`/`beam_cam` do `hands.rig.json` (o *socket* vazio é podado pelo compressor). A mão esquerda fica escondida: sem animação, ela flutuaria parada no quadro. A variante "moletom" vale até o oratório de pedra e a de "braços nus" vale a partir de `lu_rest`, como diz a ficha. |

### Modelos (rebuild em `tools/chars/`)

- **Miro (os dois).** As sobrancelhas eram tiras brancas chapadas e agora são cinza-escuras (*grisalho*). A barba por
  fazer parecia caspa branca e ficou mais fina e escura. A calça marrom parecia **perna nua** sob a lanterna e foi
  escurecida. A camisa ficava branca sob a lâmpada da guarita e foi escurecida 16%.
- **Miro vivo (`VZ_MIRO=seated`).** Novo modelo: sentado no assento de 0,47 m, ombros caídos, antebraços nas coxas,
  cabeça baixa e virada para a direita dele. Boné azul-marinho desbotado gerado (casca + aba). Os bonés do MPFB têm
  cabeçalho AGPL e foram evitados. Boca fechada, sem palidez de morto e olhos úmidos.
- **Criatura.** A pele lia como **marrom saudável**; a ficha pede pele negra **acinzentada de afogada**. A palidez subiu
  de 0,5 para 0,66, o tom ficou mais frio e o marmoreio foi de 0,35 para 0,45. O cabelo era quase branco e brilhante, como
  **palha ou fita plástica**, e virou branco-sujo molhado com lodo: cor 0,40, raiz mais escura, 4 colunas de lodo,
  rugosidade de 0,30 para 0,48 e menos especular.
- **Lúcia.** A íris lia **bordô** e ficou castanho-escura. A pele parecia plástico e a rugosidade base foi de 0,50 para 0,64.
  A calça bege lia como perna nua e virou cáqui escuro. O cabelo tinha buracos de *alpha* que mostravam o couro cabeludo e
  uma mancha cinza na testa: a casca agora é opaca, e alguns cachos nascem mais baixo (15° em vez de 30°) e caem sobre a
  borda dura da franja.

## 4. Fraquezas que continuam, e como o jogo limita a exposição

| Personagem | Fraqueza | Por que fica ≥ 8 em contexto |
|---|---|---|
| Criatura | O rosto é liso demais e a 0,3 m ainda parece borracha. Os *cards* de cabelo brilham de perto sob a lanterna. A postura `stand` lê como "mulher em pé comum", com braços pendentes. | Ela quase sempre é silhueta ou relance à noite (35 m, 10–20 m, 3–8 m). O rosto só aparece inteiro no clímax, invertido, com lanterna caída e relâmpagos. A postura `stand` não é usada pelo roteiro (as perseguições são `crouch`, `ceiling` e `hang`). As silhuetas das quatro posturas leem bem a 48 px. |
| Lúcia | A jaqueta é um blazer recolorido (`male_casualsuit05`), não um corta-vento. O cabelo ainda é uma casca com cachos e não aguenta *close*. Não há *blendshapes* (piscar, lágrima). | É vista deitada no sótão escuro (1,5–3 m, lanterna ou relâmpago) e sentada no oratório (vela, 1,5–2 m). Ninguém a vê andar (`luFollow` só toca som). Um *close* do rosto exigiria cabelo em *cards* de verdade e piscar. |
| Miro vivo | Há um buraco na camisa na lombar curvada. A gola tem uma fresta escura. Não há sincronia labial. | Ele fica sentado de costas para a parede da guarita, e o encosto da cadeira cobre a lombar. A cabeça baixa e virada (direção de arte: culpa) esconde a boca, e a voz sai da posição da cabeça. |
| Miro morto | O "colchão" do catre do cenário usa o material `fabric` do mundo, que parece ladrilho (defeito do cenário, fora deste escopo). | O quartinho é escuro e só a lanterna ilumina. O corpo lê como corpo: olhos abertos e mão no peito. |
| Mãos | A pegada é estática (sem animação de dedos, troca de pilha ou "bater" na lanterna). A mão esquerda não aparece. | Ficam no canto inferior direito, atrás da lente e fora do facho, então quase sempre aparecem em penumbra. A pele foi escurecida em código (pardo claro, menos brilho) para não "acender" no escuro. |

## 5. Verificação técnica

| GLB | Esqueleto | Clipes / pose | Usado no jogo |
|---|---|---|---|
| `creature.glb` | 65 ossos (pescoço em 3 vértebras, cadeias de cabelo e terço) | `stand_fold`, `ceiling`, `roof`, `floor`, `bridge` (posturas de 1 quadro; o movimento é IK em runtime) | `creature.ts` → `loadActor('creature')`, `isFallback=false` |
| `lucia.glb` | 53 (MPFB `game_engine`) | `idle`, `walk`, `run` (UAL, CC0), `sit_ground`, `lie_back` | `story.ts`: `lie_back` no sótão, `sit_ground` no oratório |
| `miro_seated.glb` | 53 | pose de repouso = sentado (sem clipes) e idle procedural | `loadActor('miro')`, na cadeira da guarita |
| `miro.glb` | 53 | pose de repouso = cadáver; nó `cot` escondido | `loadActor('miro_dead')` + `mountCorpse` |
| `hands.glb` | 35 (antebraços + 15 falanges por mão) | pose de repouso = pegada; variantes `arms_sweater` e `arms_bare` | `loadHands` → `Player.setHandsModel` |

Captura final no navegador: nenhum erro de console além dos avisos esperados do SwiftShader ("WebGPU não disponível",
"GPU stall"). `npx tsc --noEmit` passa.

Para reproduzir as capturas: `npm run build`, depois `npx vite preview --port 4173`, depois
`node tools/qa/chars.mjs http://localhost:4173/terror-novo-teste-dez-2026/ <saída> <poses.json>`. Cada pose é um trecho JS;
`__qa.aim(objeto, {dist, az, ty, eye})` enquadra um personagem.
