# VAZANTE — Pesquisa (Fase 0)

Data da pesquisa: **5 de dezembro de 2026**. Versões conferidas direto no registro npm/PyPI neste dia; estado das ferramentas conferido por busca na web (fontes no fim).

---

## 1. Decisões de stack

| Área | Escolha | Versão | Por quê | Descartado (e por quê) |
|---|---|---|---|---|
| Renderização | **Three.js `WebGPURenderer`** + **TSL** | `three@0.187.0` (r187, 30/10/2026) | Um só código para WebGPU e WebGL2 (fallback automático do próprio renderer). Pipeline de pós nativo em TSL com MRT (GTAO, bloom, film grain, aberração, LUT, SMAA/TRAA). Ecossistema: `three-mesh-bvh`, `recast-navigation`, `gltf-transform`. Bundle tree-shakeable — essencial para a meta de < 5–8 MB até o título. | **Babylon.js 9.38** — motor excelente, WebGPU maduro, inspector ótimo; mas o core é bem mais pesado para a meta de download, e o ecossistema que vamos usar (BVH, Recast, KTX2/Meshopt via gltf-transform) é mais direto em Three. **`WebGLRenderer` + `postprocessing` (pmndrs) 6.39** — muito estável, mas só WebGL, e o caminho de evolução do Three é o WebGPURenderer. Mantido como **plano B** documentado se o WebGL2 backend do WebGPURenderer mostrar problemas no iOS. |
| Backend no iOS | **WebGL2 por padrão no iOS/iPadOS** (`forceWebGL`), WebGPU no desktop Chrome/Edge/Safari 26 | — | Safari 26 tem WebGPU, **mas** há relato aberto no WebKit (bug 301627) de *crash* em iPhone 15 Pro / 16 Pro Max com iOS 26.0–26.1 renderizando *instancing* com ordem de acesso variável (~70 s). Nosso jogo usa instancing (paliteiro, telhas, entulho). Vamos testar e liberar WebGPU no iOS só quando validado; opção manual nas Configurações. | — |
| Física / colisão | **Rapier** (`@dimforge/rapier3d-compat`) com **KinematicCharacterController** | `0.21.0` | Determinístico, WASM, KCC com degraus, rampas, snap-to-ground, slopes. Passo fixo 60 Hz com interpolação. | cannon-es (sem manutenção ativa, sem KCC); Ammo (pesado). |
| Raycasts | **three-mesh-bvh** | `0.10.0` | Raycasts rápidos para: oclusão de áudio, percepção da criatura, interação, lanterna (foco), câmera anti-clipping. | Raycast nativo do Three (lento em malhas grandes). |
| Navegação | **recast-navigation-js** (+ `@recast-navigation/three`) para assoalhos; **grafo próprio de superfícies elevadas** para a criatura | `0.44.0` | Navmesh WASM, geração em build (estática), consultas em Web Worker. A criatura anda em tetos/telhados, coisa que navmesh não modela — por isso o grafo. | `three-pathfinding` (sem atualização desde 2024), Yuka (parado desde 2022). |
| Build | **Vite** + **TypeScript estrito** | `vite@8.4.1`, `typescript@7.0.2` | Code splitting, dev server, plugins PWA. TS 7 (compilador nativo) para checagem; se alguma ferramenta não suportar TS 7, fixamos 6.x. | Webpack (lento); esbuild puro (sem ecossistema de plugins). |
| PWA / cache | **vite-plugin-pwa** (Workbox) | `2.0.0` / `workbox 7.4` | Service Worker com precache do shell + runtime cache dos chunks/assets (*CacheFirst* com versionamento). Manifest com `display: fullscreen` + fallback `standalone`. | SW escrito à mão (mais risco de cache velho). |
| Assets 3D | **Blender 5.x headless via `bpy` (PyPI)** + **gltf-transform** | `bpy@5.3.0` (Python 3.13 — igual ao ambiente), `@gltf-transform/cli@4.5.1`, `meshoptimizer@1.3.0` | `bpy` instala pelo PyPI (que o ambiente libera), sem precisar baixar o Blender. Modelagem procedural por script, UV, bake de lightmap/AO/normal, export GLB. gltf-transform: dedup, prune, weld, simplify (LODs), Meshopt, KTX2. | Blender binário (domínio de download bloqueado no ambiente atual — ver §4). |
| Texturas | KTX2 (Basis UASTC para normais, ETC1S para albedo/ORM) com fallback WebP | — | Memória de GPU baixa no celular, decodificação rápida. | PNG/JPG cru (memória de GPU 4–8× maior). |
| Personagens | **MPFB2** (MakeHuman Plugin for Blender) — código GPL-3, **assets core CC0** | 2.0.x (Blender 4.2+) | Base humana com topologia limpa, rig "game engine", proporções corretas; refinado por script (escultura de assimetria, roupas, cabelo em cards). Usar só packs CC0 (alguns packs de material são CC-BY — creditar se usados). | Escaneamentos de pessoas reais (problema ético/de imagem). |
| Animação | **Quaternius Universal Animation Library 1 e 2** (CC0) para humanos (idle, andar, deitar) + **animação própria por script/IK** para a criatura e mãos FP | UAL2: jan/2026 | CC0, rig humanoide universal, retarget direto para o rig do MPFB. | **Mixamo**: continua gratuito (exige Adobe ID), mas o login é interativo — não dá para automatizar no build, e há relatos de 2025 de auto-rig quebrado. Fica como opção se você quiser baixar manualmente; não é dependência. |
| Vozes (TTS offline) | **Chatterbox Multilingual** (Resemble AI), modelo ajustado **pt-BR** | `chatterbox-tts@0.1.7` (MIT) | O mais natural e expressivo hoje entre os abertos com licença comercial livre; tem fine-tune específico pt-BR; controle de emoção/intensidade; clonagem por áudio de referência. **Referências serão vozes sintéticas** (geradas por Piper/Kokoro e transformadas), nunca a voz de uma pessoa real. Saída tem marca d'água inaudível PerTh (documentada). | **XTTS-v2** (licença CPML não-comercial). **F5-TTS** (código MIT, mas pesos base CC-BY-NC). **Kokoro-82M** (Apache-2.0, vozes pt-BR `pf_dora`, `pm_alex`, `pm_santa` — avaliadas como nota C por terceiros) e **Piper** (`pt_BR` faber, etc.) ficam como *fallback* e como geradores de voz-referência. |
| Áudio | **Web Audio API nativa**: `PannerNode` HRTF, `ConvolverNode` (IRs sintetizadas por cômodo), filtros de oclusão (lowpass por raycast), `DynamicsCompressor` como limiter, buses separados | — | Controle total, zero dependência. | Tone.js 15 (bom para síntese, mas desnecessário em runtime; podemos usar offline). Howler (sem HRTF real). |
| Música | **Composição própria** sintetizada e processada offline (Python/NumPy + ffmpeg) em camadas (drones, cordas dissonantes, tema), com stems para mixagem adaptativa em runtime | — | Coesão total com o cenário (sanfona/viola caipira processadas? ver Etapa 8), licença limpa. Complemento: sons CC0 (Freesound/Kenney/OpenGameArt) para foley. | Trilhas genéricas de banco de áudio. |
| Codificação de áudio | Opus (`.webm`/`.ogg`) com fallback AAC (`.m4a`) para Safari antigo | — | Opus é o melhor custo/qualidade; Safari 17+ toca Opus em WebM, AAC cobre o resto. | MP3 (pior qualidade por byte). |
| Fontes | **@fontsource** (OFL, via npm) — candidatas: *Spectral* (texto), *IBM Plex Mono* (horário/legendas técnicas), uma serifa de alto contraste ou grotesca condensada para o título (decisão na Etapa 2) + **letra de mão** para o caderno | `5.3.0` | Sem depender do Google Fonts (domínio bloqueado aqui) e auto-hospedadas. | Fontes "de terror" (proibidas pelo briefing). |
| Testes | **Playwright** com o Chromium pré-instalado | `1.65.2` | Desktop + emulação iPhone/Android, screenshots, console, FPS, tempo de carga. | — |
| Hospedagem | **GitHub Pages** (repositório público) via GitHub Actions | — | Grátis, HTTPS, CDN. Service Worker garante 2ª visita instantânea. | Netlify/Vercel/Cloudflare (exigem conta/token seus). |

### Perspectiva
**Primeira pessoa**, confirmada. A pesquisa reforça o que o briefing antecipou: RE7, Amnesia, Outlast, P.T., Visage e Alien: Isolation usam primeira pessoa para colar a câmera ao corpo do jogador (o que a personagem não vê, o jogador não vê). Além disso, a mecânica central do jogo — **segurar a respiração** e ouvir de onde vem o som *em cima* — depende de a cabeça do jogador ser a câmera. Terceira pessoa daria ao jogador uma visão "de fora" que mata o medo do que está acima.

---

## 2. Princípios de medo aplicados (de análises de game design)

| Jogo | Princípio estudado | Como aplicamos em *Vazante* (sem copiar nada protegido) |
|---|---|---|
| **Amnesia: The Dark Descent** (Frictional) | Sem armas: a ameaça não pode ser resolvida com violência. O medo é construído na imaginação do jogador; ritmo lento; portas e objetos com física; luz vs. escuridão como recurso. | Nenhuma arma. Portas arrastadas com o mouse/dedo. A escuridão protege (ela vê a luz), mas cega o jogador. O jogo "deixa o jogador se assustar sozinho" com sons em cima. |
| **Alien: Isolation** (Creative Assembly) | Arquitetura de "dois cérebros": um Diretor que sabe onde o jogador está e controla um medidor de tensão, e uma criatura que só sabe o que percebe; recuo depois do pico; imprevisibilidade dentro de regras; o monstro "aprende" esconderijos. | Diretor + medidor de **Pressão**; criatura com percepção própria (luz/som/respiração); memória de esconderijos usados; recuo após pico. |
| **Resident Evil 7** | Casa familiar como espaço de horror; fitas que fazem o jogador reviver o passado; perseguidor com rotinas; primeira pessoa colada ao corpo. | Casa de infância de Marta; **fitas cassete** do pai e da rádio; sequência jogável de 1994. |
| **Silent Hill 2** | Terror psicológico: o lugar reflete a culpa do protagonista; protagonista que esconde algo de si mesmo e do jogador; uma revelação final que reescreve a leitura de tudo; névoa e som como ameaça. | **Narradora não confiável**: o caderno de Marta mente. A reviravolta recontextualiza o sussurro, o caderno e a criatura. Névoa baixa no leito seco. |
| **P.T.** (Kojima Productions) | O mesmo espaço, revisitado, com detalhes que mudam; o rádio como fonte de pavor; som minimalista; a casa "comum". | Revisitar a venda e a Rua Direita com mudanças (porta fechada, copo no chão, foto sem riscos). O rádio HT ora ajuda, ora mente. |
| **Outlast** | Recurso escasso (bateria); esconder (armários, camas); fuga física; ver e não poder agir. | Bateria da lanterna escassa; armários/camas; perseguições curtas com duas rotas. **Evitamos** o gore explícito. |
| **Visage** | Casa que muda; terror lento; eventos de "assombração" acumulativos; luz como sanidade. | Eventos ambientais (E1–E17) disparados pelo Diretor com espaçamento; o medo de Marta é audível na respiração. |

**Regras que resumem a pesquisa (o nosso "contrato"):**
1. A antecipação vale mais que o evento. O jogador passa a maior parte do tempo *esperando*.
2. O som anuncia antes da imagem. Sempre.
3. Regras claras para a ameaça = o jogador projeta o medo nelas.
4. Pouca exposição do monstro, crescendo em etapas.
5. Respiros reais depois de picos (senão o medo vira cansaço).
6. Nenhuma morte injusta; checkpoints próximos; a falha ensina uma regra.
7. O lugar conta a história (storytelling ambiental) e a história dá sentido a cada detalhe da criatura.

---

## 3. Pesquisa de cenário e folclore

- **Cidades submersas que reaparecem na seca** são um fenômeno real no Brasil (Igaratá-SP em 2015 e de novo em 2026; Petrolândia-PE; torres de igreja em reservatórios). Usamos o fenômeno, não um lugar real: **Desterro é fictícia**.
- **Pisadeira:** figura do folclore do Sudeste (forte no interior de MG e SP), velha magra de unhas compridas que vive nos telhados e pisa no peito de quem dorme de barriga cheia; explicação popular para a **paralisia do sono** (há artigo na *Frontiers in Psychology*, 2016, que usa a Pisadeira como estudo de caso). Origem não datável.
- **Corpo-seco:** lenda do morto que a terra rejeita. Fundimos as duas: a Pisadeira de Desterro é alguém que **a terra não recebeu**.
- Reinterpretação adulta: a lenda como **arma social** (a cidade chamou uma mulher negra, pobre e sozinha de bruxa até ela "virar" uma), e a paralisia do sono como o ponto de partida da culpa.

---

## 4. Restrições do ambiente de desenvolvimento (importante)

O ambiente de nuvem onde estou trabalhando tem **acesso de rede limitado**: só registros de pacotes (npm, PyPI) e a API do GitHub. Testado em 05/12/2026 — **bloqueados pelo proxy**:

| Host | Para quê |
|---|---|
| `api.polyhaven.com`, `dl.polyhaven.org` | Texturas PBR e HDRIs CC0 |
| `ambientcg.com` (+ servidor de download) | Texturas PBR CC0 |
| `huggingface.co` (+ CDNs `cdn-lfs.hf.co`, `cas-bridge.xethub.hf.co`) | Modelos de TTS (Chatterbox, Kokoro, Piper) |
| `github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com`, `codeload.github.com` | Releases (MPFB2, KTX-Software, vozes Piper) |
| `extensions.blender.org`, `download.blender.org` | MPFB2, Blender |
| `files.makehumancommunity.org`, `static.makehumancommunity.org` | Asset packs CC0 do MakeHuman |
| `freesound.org`, `cdn.freesound.org` | Sons CC0/CC-BY (requer também uma API key gratuita sua) |
| `opengameart.org`, `kenney.nl` | Sons e animações CC0 |

Sem esses hosts, as Etapas 4, 5, 7 e 8 teriam de ser feitas 100% proceduralmente (texturas sintetizadas, sem vozes neurais de qualidade), o que **reduziria muito a qualidade**. Vou pedir a liberação desses domínios no fim desta etapa.

**Testes em dispositivo real:** não tenho iPhone/Android físicos. O QA usará emulação do Playwright (viewport, toque, DPR, user-agent) e *throttling* de CPU. Isso não substitui o teste em aparelho — vou pedir que você abra o link no seu celular a cada etapa.

---

## 5. Riscos e mitigação

| Risco | Impacto | Mitigação |
|---|---|---|
| Qualidade dos humanos (MPFB2) não atingir 8/10 em close | Alto | Exposição mínima por direção; protocolo de revisão com re-iteração; texturas de pele detalhadas; se reprovar, retrabalho ou corte do close (registrado em `CHARACTER_REVIEW.md`). |
| WebGPU instável no iOS | Alto | WebGL2 por padrão no iOS; detecção de perda de contexto; teste de sanidade no boot. |
| Tamanho de download | Médio | Título em HTML/CSS inline; carregar cena do título (< 5 MB); resto em segundo plano com barra de progresso real por bytes. |
| TTS pt-BR soar artificial | Alto | Chatterbox pt-BR com controle de emoção, várias tomadas por fala e escolha da melhor; pós-processamento (rádio, fita, sussurro) que mascara artefatos e é diegético. |
| Compilação de shaders TSL no carregamento (travadas) | Médio | Pré-compilação (`renderer.compileAsync`) durante a tela de título; poucos materiais distintos. |
| Rede bloqueada para assets | Alto | Pedido de liberação de hosts (§4); plano B procedural. |

---

## 6. Fontes consultadas

- WebGPU em todos os navegadores principais (inclui Safari 26 / iOS 26): https://web.dev/blog/webgpu-supported-major-browsers
- WebKit Bugzilla — crash de WebGPU com instancing no iOS 26: https://bugs.webkit.org/show_bug.cgi?id=301627
- Manual do WebGPURenderer (Three.js): https://threejs.org/manual/pages/webgpurenderer.html
- Exemplo oficial de GTAO em WebGPU: https://threejs.org/examples/webgpu_postprocessing_ao
- Notas sobre r184 (SSGI, Inspector TSL): https://buttondown.com/wawasensei/archive/sensei-notes-09-a-racing-game-an-infinite-world
- r186 (WebGPU, Gaussian splatting, pós TSL, névoa volumétrica): https://cgworld.jp/flashnews/01-202610-Threejs-r186.html
- Releases do Three.js: https://github.com/mrdoob/three.js/releases
- Chatterbox (licença MIT, multilíngue, pt-BR): https://huggingface.co/ResembleAI/chatterbox e https://www.resemble.ai/learn/models/chatterbox-multilingual
- Piper vs. Kokoro (comparação comunitária): https://www.promptquorum.com/pt/power-local-llm/piper-vs-kokoro-tts
- Vozes pt-BR do Kokoro: https://soniqo.audio/pt/guides/kokoro , https://offlinetts.com/voice/pf-dora/
- Mixamo FAQ (gratuito com Adobe ID): https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html ; relato de quebra em 2025: https://community.adobe.com/t5/mixamo-discussions/mixamo-is-not-end-of-life-it-s-broken-and-fixable/m-p/15379311
- MPFB2 (código GPL, assets CC0): https://github.com/makehumancommunity/mpfb2 , https://extensions.blender.org/add-ons/mpfb/ , https://static.makehumancommunity.org/assets/assetpacks.html
- Quaternius Universal Animation Library (CC0): https://quaternius.com/packs/universalanimationlibrary.html , https://quaternius.com/packs/universalanimationlibrary2.html
- IA de Alien: Isolation: https://www.gamedeveloper.com/design/the-perfect-organism-the-ai-of-alien-isolation , https://www.gamedeveloper.com/design/revisiting-the-ai-of-alien-isolation
- Thomas Grip / Frictional sobre design de horror: https://gamedeveloper.com/design/four-ways-to-design-for-horror-from-i-amnesia-i-dev-frictional-games , https://www.denofgeek.com/games/amnesia-horror-history-interview/
- Cidades submersas que reaparecem: https://weather.com/science/environment/news/brazil-drought-sunken-town-igarata , https://atlasobscura.com/places/old-petrolandia-church
- Pisadeira e paralisia do sono: https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2016.01294/full , https://folhadoleste.com.br/pisadeira-lenda-folclore-brasileiro-paralisia-sono/
