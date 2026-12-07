# VAZANTE — Créditos e licenças

Esta é a lista completa de tudo o que é de terceiros no jogo: bibliotecas, fontes, texturas, ativos de personagens e
modelos de voz. Para cada item há fonte, autor e licença. As tabelas detalhadas por área estão em `docs/credits/`, e
este arquivo as resume sem contradizê-las:

- [`docs/credits/audio.md`](docs/credits/audio.md): sons, ambiências e música (todos procedurais).
- [`docs/credits/voice.md`](docs/credits/voice.md): vozes sintéticas, modelos e pacotes usados para gerá-las.
- [`docs/credits/characters.md`](docs/credits/characters.md): personagens 3D, ativos MakeHuman/MPFB2 e animações.

## Declaração: tudo gratuito

- **Nenhum serviço pago, nenhum período de teste, nenhum custo de API.** O jogo foi feito só com software livre e
  ativos de licença aberta. Modelos de voz e ferramentas rodaram **offline**, na máquina de desenvolvimento.
- O jogo publicado não chama nenhum servidor externo: não há analytics, anúncios, contas, telemetria nem CDN de
  terceiros. Tudo é servido do próprio GitHub Pages (hospedagem gratuita de repositório público).
- Licenças aceitas: **MIT, Apache-2.0, BSD, OFL-1.1, CC0 e CC-BY** (com crédito). Nenhum ativo NC, pago, "royalty-free
  de loja", de licença desconhecida, de escaneamento de pessoa real ou de voz de pessoa real.
- Na versão atual **não há nenhum ativo CC-BY**. Tudo o que é de terceiros é CC0, OFL ou código MIT/Apache-2.0.

---

## 1. Bibliotecas incluídas no jogo (vão para o navegador do jogador)

Versões exatas instaladas (`package-lock.json` / `node_modules/*/package.json`).

| Biblioteca | Versão | Autor | Licença | Uso |
|---|---|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) (`three`, incluindo `three/webgpu`, `three/tsl`, `GLTFLoader`, `BloomNode`) | 0.187.0 | mrdoob e three.js authors | MIT | renderização WebGPU/WebGL2, pós-processamento TSL, carregamento glTF |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) — `MeshoptDecoder` (distribuído dentro do three.js, `examples/jsm/libs/meshopt_decoder.module.js`) | 1.1 | Arseny Kapoulkine | MIT | descompressão dos modelos `.glb` |
| [Rapier](https://rapier.rs) (`@dimforge/rapier3d-compat`) | 0.21.0 | Dimforge / Sébastien Crozet | Apache-2.0 | física e colisão (WASM) |
| [Workbox](https://github.com/GoogleChrome/workbox) (runtime do service worker: `workbox-core`, `-precaching`, `-routing`, `-strategies`, `-expiration`), gerado por [vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa) | 7.4 (plugin 2.0.0) | Google LLC; Anthony Fu e colaboradores | MIT | instalação como app (PWA) e cache offline |
| [Vite](https://vite.dev) (pequenos auxiliares de carregamento de módulos inseridos no pacote) | 8.4.1 | Evan You e colaboradores | MIT | empacotamento |

Dependência declarada mas **não incluída no pacote atual**: `three-mesh-bvh` 0.10.0 (Garrett Johnson, MIT). Ela está em
`package.json`, mas nenhum arquivo de `src/` a importa, então nada dela chega ao navegador.

Ferramentas de desenvolvimento (não vão para o jogo): TypeScript 6.0.3 (Microsoft, Apache-2.0), `@types/three` 0.187.0
(MIT), Playwright 1.65.2 + Chromium headless (Microsoft / Chromium authors, Apache-2.0 / BSD-3-Clause, só para capturas
de QA).

## 2. Fontes tipográficas

Empacotadas a partir do npm ([Fontsource](https://fontsource.org), MIT) e servidas junto com o jogo. Não há Google
Fonts nem nenhuma outra CDN em tempo de execução.

| Fonte | Pacote | Autoria (copyright original) | Licença | Uso |
|---|---|---|---|---|
| **Spectral** (300, 400, 400 itálico, 500) | `@fontsource/spectral` 5.3.0 | © 2017 The Spectral Project Authors, desenhada por [Production Type](https://github.com/productiontype/Spectral) | SIL Open Font License 1.1 | texto, menus, legendas |
| **IBM Plex Mono** (400) | `@fontsource/ibm-plex-mono` 5.3.0 | © 2017 IBM Corp., desenhada por Mike Abbink com a Bold Monday ([IBM/plex](https://github.com/IBM/plex)) | SIL Open Font License 1.1 | HUD, rótulos técnicos |
| **Caveat** (400) | `@fontsource/caveat` 5.3.0 | © 2014 The Caveat Project Authors, desenhada por Pablo Impallari ([googlefonts/caveat](https://github.com/googlefonts/caveat)) | SIL Open Font License 1.1 | caderno, letra manuscrita |

O texto completo da OFL acompanha cada pacote (`node_modules/@fontsource/*/LICENSE`). As fontes não foram modificadas
e não são vendidas separadamente.

## 3. Texturas de cenário (`public/tex/`)

Todas do [ambientCG](https://ambientcg.com) (Lennart Demes), **CC0 1.0** (domínio público, sem atribuição obrigatória,
creditadas aqui por cortesia). Os pacotes 1K-JPG foram convertidos para WebP menores por
`tools/tex/convert_ambientcg.py` (redimensionamento e compressão; cor, normal GL e rugosidade).

| Arquivos no jogo | Asset ambientCG | Página |
|---|---|---|
| `mud_{c,n,r}.webp` | Ground054 | https://ambientcg.com/view?id=Ground054 |
| `mudcrack_{c,n,r}.webp` | Ground109 | https://ambientcg.com/view?id=Ground109 |
| `plaster_{c,n,r}.webp` | Plaster007 | https://ambientcg.com/view?id=Plaster007 |
| `roof_{c,n,r}.webp` | RoofingTiles006 | https://ambientcg.com/view?id=RoofingTiles006 |
| `floorwood_{c,n,r}.webp` | Planks037A | https://ambientcg.com/view?id=Planks037A |
| `planks_{c,n,r}.webp` | Planks040 | https://ambientcg.com/view?id=Planks040 |
| `rust_{c,n,r}.webp` | Rust009 | https://ambientcg.com/view?id=Rust009 |
| `metal_{c,n,r}.webp` | Metal064 | https://ambientcg.com/view?id=Metal064 |
| `tiles_{c,n,r}.webp` | Tiles139 | https://ambientcg.com/view?id=Tiles139 |
| `stone_{c,n,r}.webp` | Bricks113A | https://ambientcg.com/view?id=Bricks113A |
| `concrete_{c,n,r}.webp` | Concrete034 | https://ambientcg.com/view?id=Concrete034 |
| `fabric_{c,n,r}.webp` | Fabric087 | https://ambientcg.com/view?id=Fabric087 |

Todo o resto do cenário (terreno, casas, igreja, ponte, água, céu, lua, adereços) é **geometria e shaders procedurais
deste repositório** (`src/world/`). Os personagens não usam texturas do ambientCG nem do Poly Haven (ver seção 5).

## 4. Som e música (`public/audio/sfx`, `public/audio/music`)

**100 % síntese procedural feita neste repositório** (`tools/audio/`, Python + NumPy/SciPy). Não há amostras
gravadas, bibliotecas de efeitos nem vozes reais. Isso inclui passos, chuva, trovões, rangidos, respirações, a criatura,
os stingers e as oito faixas de música. Não há atribuição externa a fazer. A lista de todos os sons está em
[`docs/credits/audio.md`](docs/credits/audio.md).

## 5. Vozes (`public/audio/vo/`)

**100 % sintéticas.** Nenhuma gravação, amostra ou clonagem de voz de pessoa real foi usada. As vozes de referência
foram geradas por TTS (vozes de estoque do Kokoro) e deformadas por processamento de sinal até formarem timbres que não
pertencem a ninguém. Detalhes e revisões dos modelos estão em [`docs/credits/voice.md`](docs/credits/voice.md).

| Modelo (pesos) | Autor | Licença | Papel |
|---|---|---|---|
| Chatterbox Multilingual — Brazilian Portuguese | Resemble AI | MIT | fala final em pt-BR |
| Chatterbox (voice encoder, tokenizer, condicionamento) | Resemble AI | MIT | idem |
| Kokoro-82M v1.0 (ONNX), vozes `pf_dora`, `pm_alex`, `pm_santa` | hexgrad | Apache-2.0 | vozes de referência sintéticas, antes da deformação |
| faster-whisper medium (conversão CTranslate2 do Whisper, OpenAI) | Systran / OpenAI | MIT | conferência das falas (ASR) e tempos das legendas |

O Chatterbox aplica a marca d'água imperceptível PerTh (`resemble-perth`, MIT) em toda saída, e ela foi mantida.
Respiração e tosse nas falas são síntese procedural.

> Vozes sintéticas geradas com Chatterbox (Resemble AI, MIT) e Kokoro-82M (hexgrad, Apache-2.0).

## 6. Personagens (`public/models/`)

A criatura, Lúcia, Miro (de pé e sentado), as mãos da protagonista e a foto de jornal de Zilá (`zila_photo.webp`) são
gerados pelos scripts de `tools/chars/` no Blender. A modelagem, as poses, o cabelo, o lenço, o terço, o boné e as
texturas pintadas são procedurais e feitos neste repositório. Por cima disso só entram ativos **CC0**. A tabela
completa, ativo por ativo, está em [`docs/credits/characters.md`](docs/credits/characters.md). A revisão visual está em
[`docs/CHARACTER_REVIEW.md`](docs/CHARACTER_REVIEW.md).

| Origem | Autor(es) | Licença | O que entrou |
|---|---|---|---|
| [MakeHuman](http://www.makehumancommunity.org) / MPFB2: pacote `makehuman_system_assets_cc0` | MakeHuman team | CC0 1.0 | malha base e *targets*, esqueleto `game_engine`, olhos, dentes, sobrancelhas, cílios, peles base, roupa `male_casualsuit05` |
| MPFB2: pacotes `skins01_cc0`, `dress01_cc0`, `pants01_cc0`, `shoes01_cc0` | Margaret Toigo (MRT) | CC0 1.0 | pele com sardas, vestido (vira camisola/chita), calça de lã, botinas |
| MPFB2: pacote `shirts01_cc0` | Namuhekam | CC0 1.0 | camisa polo (Miro) |
| MPFB2: pacote `bodyparts04_cc0` | Mindfront | CC0 1.0 | unhas |
| [Universal Animation Library](https://opengameart.org/content/universal-animation-library) (Standard): `Idle_Loop`, `Walk_Loop`, `Jog_Fwd_Loop` | Quaternius | CC0 1.0 | animações `idle`, `walk` e `run` de Lúcia, depois de retargeting |

Fontes: `static.makehumancommunity.org/mpfb/assetpacks` (somente pacotes `_cc0`) e opengameart.org. Os ativos com
cabeçalho AGPL dentro de pacotes `_cc0` foram **evitados** de propósito (pele `callharvey…`, chapéus
`jujube_newsboy_cap` e `grinsegold_uncle_joshis_hat`). Nenhum rosto vem de pessoa real, não há Mixamo nem
escaneamento, e a "foto" de Zilá é um render do modelo com meio-tom procedural, não uma foto real. As demais poses e
animações (criatura, `sit_ground`, `lie_back`, cadáver, pegada da lanterna) são keyframes e IK procedurais deste
repositório.

## 7. Ícones, textos e demais conteúdos

- Ícones do app (`public/icons/`), interface, mapa e figuras de `docs/img/`: originais deste repositório.
- História, roteiro, falas e legendas (`src/content/lines.json`, `docs/STORY.md`): originais. Desterro e seus
  moradores são ficção. O folclore da Pisadeira é tradição oral brasileira de domínio público, e a versão do jogo é
  uma releitura original.
- `public/audio/probe.webm`: um arquivo de teste de decodificação, silencioso, gerado neste repositório.

## 8. Ferramentas usadas offline (não distribuídas com o jogo)

A saída de uma ferramenta (um `.glb`, `.webp` ou `.webm`) não herda a licença da ferramenta. Nenhum código destas
ferramentas vai para o build.

| Ferramenta | Versão | Licença | Uso |
|---|---|---|---|
| Blender (`bpy`) | 4.5.9 LTS | GPL-2.0-or-later | modelagem, bake, renders de revisão, exportação glTF |
| MPFB2 (extensão do Blender) | 2.0.18 | código GPL-3.0 (ativos CC0, seção 6) | corpo base, esqueleto, encaixe de roupas |
| glTF-Transform CLI | 4.5.1 | MIT | compressão meshopt e texturas WebP dos modelos |
| FFmpeg (libopus, AAC nativo) | 6.1.1 | LGPL-2.1+/GPL (conforme o build), libopus BSD | codificação `.webm` (Opus) e `.m4a` (AAC) dos sons e vozes |
| Python | 3.12 / 3.13 | PSF-2.0 | scripts de `tools/` |
| NumPy, SciPy | 2.5, 1.18 | BSD-3-Clause | síntese de áudio, processamento |
| soundfile (libsndfile) | 0.14 | BSD-3-Clause (libsndfile: LGPL-2.1) | leitura/escrita de WAV |
| Pillow | 13.0 | MIT-CMU (HPND) | conversão de texturas, meio-tom |
| Matplotlib | 3.11 | Matplotlib License (PSF-like) | figuras dos documentos, espectrogramas de depuração |
| PyTorch, onnxruntime, `chatterbox-tts`, `kokoro-onnx`, `faster-whisper`, `pyworld`, `pyloudnorm` | ver `docs/credits/voice.md` | MIT / BSD / Apache-2.0 | geração e verificação das vozes |
| eSpeak NG (`phonemizer-fork`, `espeakng-loader`) | — | GPL-3.0 | fonemização das referências de voz (somente ferramenta) |
| Playwright + Chromium headless (SwiftShader) | 1.65.2 | Apache-2.0 / BSD-3-Clause | capturas e QA automatizados |

---

## Licença do conteúdo original

O código e o conteúdo **originais** de VAZANTE têm as licenças escolhidas pelo dono do projeto (ver
[README](README.md#licença)): **código sob MIT** e **história, textos, arte, sons e vozes gerados neste repositório sob
CC BY 4.0**. Os itens de terceiros listados acima mantêm as licenças deles.
