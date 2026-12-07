# VAZANTE

**Terror psicológico em primeira pessoa, no navegador, para computador e celular. Em português do Brasil.**

## ▶ [Jogar agora: francocontato1.github.io/terror-novo-teste-dez-2026](https://francocontato1.github.io/terror-novo-teste-dez-2026/)

Não precisa instalar nada nem criar conta. É grátis e sem anúncios.

---

> Outubro de 2024. A pior seca em setenta anos baixou a represa do Paraúna e devolveu ao sol Desterro, a cidade que a
> água engoliu em 1994: a igreja, a rua de barro, as casas ainda de pé. Há três dias sua irmã, Lúcia, desceu até lá
> com um gravador e não voltou. Os bombeiros pararam a busca ao escurecer. Você chega sozinha às onze da noite, com
> uma lanterna, um caderno e um rádio emprestado pelo vigia. Lá embaixo, alguma coisa anda devagar por cima dos
> forros. Ela escuta a sua respiração e vê a sua luz.

*Vazante* é um jogo curto e narrativo de exploração e sobrevivência. Não há armas: você só pode se esconder,
prender a respiração e decidir quando acender a lanterna. A história é original e se passa no interior do Brasil,
num cenário inspirado nas cidades reais que foram inundadas por represas. A criatura é uma releitura da Pisadeira do
folclore brasileiro.

| | |
|---|---|
| ![A Rua Direita à noite, com as casas manchadas pela água](docs/img/game/02_rua_direita.webp) | ![O oratório da praça com a vela acesa](docs/img/game/03_oratorio_praca.webp) |
| ![A cova vazia marcada com fita laranja no cemitério velho](docs/img/game/04_cemiterio_cova.webp) | ![No celular: controles de toque e legenda](docs/img/game/09_mobile.webp) |

Mais capturas (com spoilers) em [`docs/img/game/`](docs/img/game/) e na lista do [`QA_CHECKLIST.md`](docs/QA_CHECKLIST.md#6-capturas-de-vitrine-docsimggame).

**Aviso de conteúdo:** tensão constante, sustos e sons fortes, morte (sem violência explícita), afogamento,
paralisia do sono, linchamento (mencionado) e o tema da morte de um bebê. Há relâmpagos e luz piscando, e as duas
coisas podem ser suavizadas nas Configurações.

## Requisitos

| | |
|---|---|
| **Computador** | Chrome, Edge, Firefox ou Safari atualizados. O jogo usa WebGPU quando disponível e WebGL2 nos demais casos. Com GPU integrada (notebooks), use a qualidade Média ou Baixa. |
| **Celular / tablet** | iPhone/iPad (Safari) ou Android (Chrome) recentes, de 2021 em diante. A qualidade Baixa é escolhida automaticamente. Jogue deitado (paisagem). |
| **Som** | **Fones de ouvido são muito recomendados.** O som diz de onde ela vem, e quase sempre é de cima. |
| **Duração** | cerca de 30 a 60 minutos (a referência de design é cerca de 55 min). |
| **Internet** | O download inicial é pequeno, e o resto vai sendo baixado durante o jogo. Depois disso, o que já foi baixado fica em cache. |
| **Progresso** | É salvo automaticamente **neste navegador** quando você acende a vela de um oratório e em pontos fixos da história. A navegação anônima e o comando "limpar dados do site" apagam o progresso. |

## Como jogar

Você controla Marta, em primeira pessoa. Explore, siga o objetivo anotado no **caderno**, pegue e use objetos (o
botão **USAR** / a tecla **E** indicam quando há algo por perto) e ouça o rádio. A ameaça tem regras, e você as
aprende jogando. A tela *Como jogar* do menu resume o essencial:

> Ela escuta. Ela vê a luz. Ela não pisa na terra. Ouça de onde vem o som — quase sempre de cima.

Algumas ações pedem que você **segure** o botão de interagir, como acender uma vela ou acordar alguém. No computador,
clique no jogo para capturar o mouse.

### Controles

| Ação | Teclado e mouse | Controle (gamepad, layout Xbox) | Toque (celular) |
|---|---|---|---|
| Andar | **W A S D** ou setas | analógico esquerdo | arraste o polegar na **metade esquerda** da tela (joystick flutuante) |
| Olhar | mouse | analógico direito | arraste na **metade direita** |
| Interagir / usar / pegar (segure quando pedido) | **E** ou **clique esquerdo** | **A** | **USAR** (acende quando há algo) |
| Lanterna liga/desliga | **F** | **X** | **LUZ** (toque) |
| Concentrar o facho (segurar) | **clique direito** | **Y** | **LUZ** (segurar) |
| Prender a respiração (segurar) | **Espaço** | **LT** | **FÔLEGO** (toque para prender e de novo para soltar devagar; pode virar "segurar" nas Configurações) |
| Correr | **Shift** (segurar) | **RT** ou **L3** | **CORRE** (alterna) |
| Agachar | **C** ou **Ctrl esquerdo** (alterna) | **B** | **AGA** (alterna) |
| Inclinar para espiar | **Q** ou **Z** (esquerda), **X** (direita) | **LB / RB** | **◀ ▶** |
| Caderno (objetivo e anotações) | **J** ou **Tab** | **Back / View** | **CAD** |
| Pausa | **Esc** ou **P** | **Start / Menu** | **II** |
| Pular cena | **Enter** (ou **E** / clique) | **A** | **USAR** |

Correr e agachar podem funcionar como **alternar** ou **segurar** (Configurações). O controle e o Android vibram, e a
vibração pode ser desligada. O iPhone não permite vibração pelo navegador.

### Instalar como app (tela cheia)

O jogo é um PWA e pode ser instalado sem loja de aplicativos:

- **iPhone / iPad (Safari):** abra o link, toque em **Compartilhar** e depois em **Adicionar à Tela de Início**. Abra o
  Vazante pelo ícone novo, porque só assim ele roda em tela cheia no iPhone. Desligue o **modo silencioso** para ouvir o
  som.
- **Android (Chrome):** menu **⋮** e depois **Instalar app** (ou **Adicionar à tela inicial**).
- **Computador (Chrome / Edge):** ícone de instalar na barra de endereço, ou menu e depois **Instalar Vazante**.

As atualizações chegam sozinhas: feche e abra o app de novo para receber a versão nova.

### Acessibilidade e opções

Em **Configurações**, no título ou na pausa:

- **Legendas** (ligadas por padrão), com nome de quem fala; **tamanho** e **fundo** ajustáveis.
- **Volumes** separados para geral, música, efeitos/ambiente e vozes.
- **Modo menos sustos:** sem estouros de som nem tremor. A história é a mesma.
- **Reduzir clarões:** relâmpagos e piscadas da lanterna ficam suaves (fotossensibilidade).
- **Balanço da cabeça** desligável e **campo de visão** de 60 a 90°, para quem sente enjoo.
- **Brilho**, **sensibilidade da câmera** e **inverter eixo vertical**.
- **Alternar ou segurar** para fôlego (no toque), correr e agachar.
- **Qualidade gráfica** (Baixa / Média / Alta) e **renderizador** (Automático / WebGL2 / WebGPU).
- **Mostrar FPS**, que também mostra qual API gráfica está em uso.

## Problemas comuns

| Problema | O que tentar |
|---|---|
| **Tela preta** ou a mensagem "não conseguiu abrir o 3D" | Atualize o navegador. Ative a **aceleração de hardware** nas configurações do navegador. Em **Configurações**, troque o **Renderizador** para **WebGL2** e a **Qualidade** para **Baixa**, depois recarregue a página. Tente outro navegador (Chrome ou Edge costumam ser os mais compatíveis). |
| **Sem som** | Os navegadores só liberam o áudio depois do primeiro toque ou clique: toque na tela ou aperte uma tecla no título. No iPhone, desligue o modo silencioso. Confira os volumes nas Configurações. Fones Bluetooth podem atrasar o som. |
| O mouse não gira a câmera | Clique dentro do jogo para capturar o ponteiro. O **Esc** solta o ponteiro e pausa. |
| Lento ou travando | Configurações → **Qualidade Baixa**. Feche outras abas. No notebook, ligue o carregador. Celulares esquentam e reduzem a velocidade depois de um tempo, então faça uma pausa. |
| "Falha ao baixar o jogo" | A conexão caiu durante o download. Recarregue e tente de novo. |
| Continua aparecendo a versão antiga | Feche todas as abas ou o app e abra de novo. Se não resolver, recarregue com Ctrl+Shift+R. |
| O progresso sumiu | O progresso fica no armazenamento do navegador. A navegação anônima, a limpeza de dados ou outro navegador ou aparelho começam do zero. |

## Limitações

*Vazante* foi feito por uma equipe mínima, com ferramentas e ativos 100 % gratuitos, para rodar num navegador. Não é,
e não tenta parecer, um jogo AAA nativo. Os limites são estes:

- **Navegador, não console.** A GPU e a memória disponíveis para uma aba são bem menores que as de um jogo nativo. Por
  isso há neblina, distância de visão curta, texturas de 1K, poucas luzes com sombra, sem ray tracing e sem iluminação
  global. A cidade é geometria procedural simples, fundida por material.
- **Personagens sintéticos.** Os humanos partem de malhas paramétricas CC0 (MakeHuman/MPFB2) modeladas por script.
  Não há escaneamento de pessoas reais, artista de personagens dedicado nem captura de movimento. As animações são
  poucas (um pacote CC0 com retargeting, mais poses e IK procedurais). Rostos e mãos de perto denunciam isso, e o jogo
  limita de propósito o quanto você vê deles (ver [`docs/CHARACTER_REVIEW.md`](docs/CHARACTER_REVIEW.md)).
- **Vozes sintéticas.** Todas as falas foram geradas por TTS aberto, rodando em CPU e offline. A interpretação é
  correta, mas não chega à de um ator de verdade: a entonação às vezes sai plana, e há pequenos artefatos.
- **Som procedural.** Todos os efeitos e a música foram sintetizados por código, sem gravações de campo nem
  bibliotecas profissionais.
- **WebGPU ainda não confirmado numa GPU real.** No ambiente de testes o caminho WebGPU perdeu o dispositivo; se isso
  acontecer com você, o jogo grava "WebGL2" nas Configurações e recarrega sozinho. O caminho WebGL2 foi o testado de
  ponta a ponta.
- **QA sem GPU real.** Os testes automáticos rodam em Chromium headless com SwiftShader (renderização por software).
  Isso encontra erros e confere as cenas, mas não mede o desempenho real.
- **Ainda não testado em aparelhos físicos.** Ainda não houve testes em iPhone, Android ou PCs variados. Os alvos de
  desempenho de [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md) são estimativas.
- **Celular:** o aquecimento faz o desempenho cair em sessões longas. O Safari iOS não tem API de tela cheia (use o app
  instalado) nem vibração.
- **Salvamento só local**, sem nuvem. A conferência das falas foi feita por máquina (ASR) e pode ter deixado passar
  pronúncias estranhas.

---

## Para desenvolvedores

Vite + TypeScript (strict) + [three.js](https://threejs.org) (`three/webgpu`: WebGPU com fallback para WebGL2,
pós-processo em TSL) + [Rapier](https://rapier.rs) (física WASM). PWA com `vite-plugin-pwa` / Workbox.

### Rodar localmente

Requer Node.js 22 (o mesmo do CI) e npm.

```bash
npm ci            # instala as dependências exatas do package-lock.json
npm run dev       # servidor de desenvolvimento: http://localhost:5173/terror-novo-teste-dez-2026/
npm run typecheck # tsc --noEmit
npm run build     # typecheck + build de produção em dist/
npm run preview   # serve dist/ em http://localhost:4173/terror-novo-teste-dez-2026/
```

O caminho base vem de `vite.config.ts` (`/terror-novo-teste-dez-2026/`). Para outro caminho, use
`VAZANTE_BASE=/ npm run build`.

O deploy é automático: cada push no branch publicado roda `.github/workflows/deploy.yml` (`npm ci`, `npm run build` e
GitHub Pages).

**QA no navegador:** `npm run build`, depois `npx vite preview --port 4173 --strictPort` e
`node tools/qa/shot.mjs http://localhost:4173/terror-novo-teste-dez-2026/ <saida> <poses.json> [--mobile]`. Veja o
cabeçalho de `tools/qa/shot.mjs`. Ele usa Playwright + Chromium headless. Se a versão baixada não bater, aponte
`QA_CHROME` para o executável.

### Estrutura

```
index.html            tela de carregamento e ponto de entrada
src/
  main.ts             boot: renderizador, título, áudio, carregamento do jogo
  core/               renderer.ts (WebGPU/WebGL2 + pós TSL), audio.ts (áudio 3D), input.ts (teclado/mouse,
                      gamepad, toque), settings.ts, save.ts
  game/               Game.ts (laço e estados), story.ts (roteiro, eventos e sustos), creature.ts (IA da criatura),
                      actors.ts (personagens), player.ts, physics.ts
  world/              level.ts (mapa e pontos nomeados), builder.ts, buildings.ts, terrain.ts, props.ts,
                      materials.ts, skyWater.ts, levelKit.ts
  title/              cena 3D do título
  ui/                 hud.ts (HUD, legendas, caderno), menus.ts (título, configurações, como jogar, créditos)
  content/lines.json  falas e legendas (texto canônico em docs/STORY.md)
public/
  audio/              sfx/, music/, vo/ (.webm Opus + .m4a AAC) e manifest.json
  models/             personagens .glb (meshopt) + .rig.json, zila_photo.webp
  tex/                texturas ambientCG convertidas (WebP)
  icons/              ícones do PWA
tools/
  audio/              síntese procedural de todos os sons e músicas (Python)
  voice/              geração das vozes sintéticas (Chatterbox, Kokoro, Whisper)
  chars/              personagens no Blender + MPFB2 e compressão glTF
  tex/                conversão das texturas ambientCG
  qa/                 capturas automatizadas (Playwright)
docs/                 documentos de design, revisão, QA e créditos
```

Os arquivos de `public/` já estão no repositório. Para rodar o jogo não é preciso Blender, Python nem os modelos de
voz. Esses só servem para **regerar** os ativos (ver o README de cada pasta em `tools/`).

### Documentos

Atenção: os documentos de design contêm **spoilers** da história inteira.

| Documento | Conteúdo |
|---|---|
| [`docs/STORY.md`](docs/STORY.md) | Bíblia da história: premissa, cenário, atos, todas as falas (fonte canônica) |
| [`docs/CHARACTERS.md`](docs/CHARACTERS.md) | Fichas de personagens, direção de arte e a criatura |
| [`docs/SCARE_DESIGN.md`](docs/SCARE_DESIGN.md) | Curva de tensão, sustos, IA da ameaça e acessibilidade |
| [`docs/RESEARCH.md`](docs/RESEARCH.md) | Pesquisa, escolhas técnicas, folclore e riscos |
| [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md) | Alvos e orçamentos de desempenho, e como medir |
| [`docs/CHARACTER_REVIEW.md`](docs/CHARACTER_REVIEW.md) | Protocolo de revisão dos personagens, notas e correções |
| [`docs/QA_CHECKLIST.md`](docs/QA_CHECKLIST.md) | Checklist de QA e medições por versão |
| [`docs/credits/`](docs/credits/) | Créditos detalhados: [áudio](docs/credits/audio.md), [vozes](docs/credits/voice.md), [personagens](docs/credits/characters.md) |
| [`tools/audio/README.md`](tools/audio/README.md), [`tools/voice/README.md`](tools/voice/README.md), [`tools/chars/README.md`](tools/chars/README.md) | Como regerar sons, vozes e personagens |

### Como foi feito

O projeto foi construído em 10 etapas: (1) pesquisa e documentos; (2) carregamento e tela de título; (3) controles,
lanterna e colisão; (4) ambientes e iluminação; (5) personagens e criatura, com protocolo de revisão; (6) IA da
ameaça e sustos; (7) história, diálogos e vozes; (8) áudio e trilha; (9) polimento e desempenho no celular; (10) QA
final e deploy.

## Créditos

Tudo o que é de terceiros está em **[CREDITS.md](CREDITS.md)**, com fonte, autor e licença. Resumo: three.js (MIT),
Rapier (Apache-2.0), Workbox (MIT), fontes Spectral / IBM Plex Mono / Caveat (OFL-1.1), texturas ambientCG (CC0),
ativos MakeHuman/MPFB2 e animações Quaternius (CC0), vozes geradas com Chatterbox (MIT) e Kokoro-82M (Apache-2.0).
Sons e música são procedurais, feitos neste repositório. **Nenhum serviço pago, nenhum período de teste, nenhum custo
de API.**

## Licença

Escolha do dono do projeto para o que é **original** deste repositório:

- **Código** (`src/`, `tools/`, configuração): [MIT](https://opensource.org/license/mit).
- **História, textos, falas, arte, modelos, sons, músicas e vozes gerados aqui** (`docs/`, `src/content/`,
  `public/`): [Creative Commons Atribuição 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.pt-br).
  Credite como "VAZANTE — francocontato1".

Os componentes de terceiros mantêm as licenças deles, listadas em [CREDITS.md](CREDITS.md). As texturas ambientCG e os
ativos MakeHuman/Quaternius continuam CC0, as fontes continuam OFL-1.1 e as bibliotecas continuam MIT/Apache-2.0.

Desterro e seus moradores são ficção. As cidades que a água engoliu existem de verdade.
