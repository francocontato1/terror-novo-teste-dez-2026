# VAZANTE — Pesquisa (Etapa 1)

Data da pesquisa: **5 de dezembro de 2026**. Versões conferidas direto nos registros npm/PyPI neste dia; estado das ferramentas conferido por busca na web (fontes no fim). Uma revisão adversarial independente checou as afirmações técnicas; as correções dela já estão incorporadas.

---

## 1. Decisões de stack

> **Nota de implementação (versão 1.0, dezembro de 2026).** Esta tabela é o plano da Etapa 1. O jogo entregue
> diverge em alguns pontos, e a fonte da verdade sobre o que vai no build é o [`CREDITS.md`](../CREDITS.md):
> - **`three-mesh-bvh` e `recast-navigation` não são usados.** A interação e a linha de visão usam o raycast
>   da física do Rapier; a criatura anda só pelo grafo de superfícies elevadas (sem navmesh), e a oclusão do som dela
>   é uma regra por tipo de superfície (telhado, forro, sótão), não raycast. `three-mesh-bvh` continua no
>   `package.json`, mas nenhum arquivo de `src/` o importa.
> - **Texturas em WebP**, não KTX2 (ver `tools/tex/`).
> - **Fontes de ativos realmente usadas:** só ambientCG (texturas), MakeHuman/MPFB2 e Quaternius via OpenGameArt
>   (personagens), todos CC0. Poly Haven e Freesound não entraram: todos os sons são procedurais. Não há nenhum ativo CC-BY.

| Área | Escolha | Versão | Por quê | Descartado (e por quê) |
|---|---|---|---|---|
| Renderização | **Three.js `WebGPURenderer`** + **TSL** | `three@0.187.0` (r187, 30/10/2026) | Um só código para WebGPU e WebGL2 (fallback automático; `forceWebGL` disponível). Pós-processamento nativo em TSL com MRT via `THREE.RenderPipeline` (o nome antigo `PostProcessing` está depreciado desde o r183). Nós conferidos no r187: `GTAONode`, `BloomNode`, `FilmNode`, `ChromaticAberrationNode`, `Lut3DNode`, `SMAANode`, `TRAANode`. Ecossistema: `three-mesh-bvh`, `recast-navigation`, `gltf-transform`. Bundle tree-shakeable — essencial para < 5–8 MB até o título. | **Babylon.js 9.38** (ver §1.1). **`WebGLRenderer` + `postprocessing` (pmndrs) 6.39** — muito estável, mas só WebGL; fica como **plano B** documentado. |
| Tone mapping e grading | **AgX** por padrão (`renderer.toneMapping = AgXToneMapping`), ACES como alternativa a comparar na cena-teste escura | — | AgX segura melhor o brilho de fontes fortes (lanterna, relâmpago) sem estourar a cor. Vinheta sutil em TSL própria; LUT 3D de grading; **dithering após a LUT** + film grain contra banding no escuro. | Sem tone mapping (escuros esmagados). |
| Backend no iOS | **WebGL2 por padrão no iOS/iPadOS** (`forceWebGL: true`), WebGPU no desktop | — | WebKit **bug 302711**: crash com *instancing vertex buffers* e ordem de acesso variável em iPhone 15 Pro / 16 Pro Max, iOS 26.0–26.1, depois de ~70 s; correção anunciada para o iOS 26.4 (versão já lançada; confirmar no bug 302711 se a correção de fato entrou); contorno: ordem de draw estável ou transformações em *storage buffer*. Usamos instancing (paliteiro, telhas, entulho). WebGPU no iOS só depois de validado num aparelho com iOS 26.4+; opção manual nas Configurações. | — |
| Física / colisão | **Rapier** (`@dimforge/rapier3d-compat`) com **KinematicCharacterController** | `0.21.0` | WASM, KCC com degraus (`enableAutostep`), rampas (`setMaxSlopeClimbAngle`), *snap-to-ground*. Passo fixo de 60 Hz com interpolação. | cannon-es (sem KCC); Ammo (pesado). |
| Raycasts | **three-mesh-bvh** | `0.10.0` | Oclusão de áudio, percepção da criatura, interação, colisão da câmera (inclusive na inclinação). | Raycast nativo (lento em malhas grandes). |
| Navegação | **recast-navigation-js** (+ `@recast-navigation/three`) para os pisos; **grafo próprio de superfícies elevadas** para a criatura | `0.44.0` | Navmesh WASM gerado no build; consultas podem rodar em Web Worker. A criatura anda em tetos, telhados, postes e cercas — coisa que navmesh não modela. | `three-pathfinding` (parado desde 2024); Yuka (parado desde 2022). |
| Build | **Vite** + **TypeScript estrito** | `vite@8.4.1`, `typescript@7.0.2` | Code splitting, dev server, plugins. TS 7 para checagem de tipos (o Vite transpila sozinho); se alguma ferramenta não suportar TS 7, fixamos 6.x. | Webpack (lento). |
| PWA / cache | **vite-plugin-pwa** (Workbox) | `2.0.0` / `workbox 7.4` | Service Worker: precache do shell + *runtime cache* versionado dos chunks e assets. Manifest com `display: standalone` e `display_override: ["fullscreen"]` (o Chrome do Android abre em tela cheia; o iOS ignora `display_override` e fica em standalone; ver §1.3). | SW escrito à mão. |
| Assets 3D | **Blender headless via `bpy` (PyPI)** + **gltf-transform** | `bpy@5.3.0` (Python 3.13), `@gltf-transform/cli@4.5.1`, `meshoptimizer@1.3.0` | Modelagem procedural por script, UV, bake de lightmap/AO/normal, export GLB. gltf-transform: dedup, prune, weld, simplify (LODs), **Meshopt**, KTX2. Plano B: Blender 4.5 LTS completo (`download.blender.org` agora responde). | **Draco**: decodificador WASM extra e sem compressão de animação; Meshopt cobre geometria e animação com decodificação mais rápida. |
| Texturas | KTX2 (UASTC para normais, ETC1S para albedo/ORM) com fallback WebP | — | Memória de GPU baixa no celular. | PNG/JPG cru (4–8× mais memória de GPU). |
| Fontes de assets | **Poly Haven** e **ambientCG** (CC0) como base; **OpenGameArt** (CC0/CC-BY) e **Freesound** (CC0/CC-BY; a chave de API gratuita baixa só os previews mp3/ogg; o arquivo original exige OAuth2, com um login interativo feito uma vez por você) | — | Licença clara, download automatizável (ambientCG confirmado; arquivos do Poly Haven a confirmar, ver §4.1). | **Sketchfab**: avaliado. Exige conta/API e checagem de licença por modelo; o domínio está bloqueado neste ambiente. Usar só se um modelo específico for indispensável, com licença explícita registrada no CREDITS. |
| Personagens | **MPFB2** (MakeHuman Plugin for Blender) — código GPL-3 | 2.0.x (Blender 4.2+) | Base humana com topologia limpa, rig "game engine", proporções corretas; refinada por script (assimetria, roupas, cabelo em cards). **Licenças dos packs:** system assets, materiais, poses, skins e packs de malha "01" (Hair/Pants/Shirts/Shoes 01) são **CC0**; packs de malha 02/03 (cabelo, calças, camisas, calçados etc.) e targets Animal 02–04 são **CC-BY**, com crédito por asset e autor no CREDITS. Conferir cada pack em `assetpacks.html` antes de usar. | Escaneamentos de pessoas reais (problema ético e de direito de imagem). |
| Animação | **Quaternius Universal Animation Library 1 e 2** (CC0) para humanos + **animação própria por script/IK** para a criatura e as mãos em primeira pessoa | UAL2: 23/01/2026 | CC0. **Exige retarget** (mapa de ossos UAL → rig `game_engine` do MPFB, por script no `bpy`) e validação de pés e mãos. Download pelo espelho do **OpenGameArt** (quaternius.com e itch.io estão bloqueados aqui). | **Mixamo**: continua gratuito com Adobe ID, mas o login é interativo (não automatizável) e há relatos de 2025 de auto-rig quebrado. Não usado: a licença da Adobe não é CC e proíbe redistribuir os arquivos em si, o que conflita com o repositório público e com a política do CREDITS. |
| Vozes (TTS offline) | **Chatterbox Multilingual** (Resemble AI), fine-tune **pt-BR** (`ResembleAI/Chatterbox-Multilingual-pt-br`, MIT, publicado em 22/04/2026) | código da Space oficial, commit fixado na Etapa 7 | O mais natural e expressivo entre os modelos abertos com licença comercial livre; controle de intensidade; clonagem por áudio de referência. **Referências serão vozes sintéticas** (Piper/Kokoro transformadas), nunca a voz de uma pessoa real. Saída com marca d'água inaudível PerTh. **Atenção:** o pacote `chatterbox-tts@0.1.7` (PyPI, mar/2026) é anterior ao pack V3 e não carrega `t3_pt_br` nem `s3gen_v3`; usaremos o código mais novo da Space. | **XTTS-v2** (CPML, não-comercial). **F5-TTS** (código MIT, pesos base CC-BY-NC). **Kokoro-82M** (Apache-2.0; vozes pt-BR `pf_dora`, `pm_alex`, `pm_santa`, nota C por terceiros) e **Piper** ficam como *fallback* e geradores de voz-referência. |
| Áudio | **Web Audio API nativa**: `PannerNode` HRTF, `ConvolverNode` (IRs sintetizadas por cômodo), oclusão por raycast (lowpass + ganho), `DynamicsCompressor` como limiter, buses separados (voz, música, efeitos, ambiente) | — | Controle total, zero dependência. **iOS:** `navigator.audioSession.type = 'playback'` onde existir (senão a chave de silencioso emudece o Web Audio), `AudioContext` criado no primeiro toque, aviso na tela inicial do iPhone para desligar o modo silencioso. | Howler (sem HRTF real). Tone.js 15 (útil offline, desnecessário em runtime). |
| Música | **Composição própria**, sintetizada e processada offline (Python/NumPy + ffmpeg), em stems para mixagem adaptativa | — | Coesão com o cenário, licença limpa. Foley de fontes CC0. | Trilha genérica de banco de áudio. |
| Codificação de áudio | **Opus em WebM** (não Ogg) para Chrome, Firefox e todo Safari que decodifique WebM/Opus (parte das versões anteriores à 18.4 já decodifica; a detecção no boot decide); **AAC `.m4a`** quando a decodificação falhar (garantido para iOS < 18.4 e macOS < 15.4) | — | Detecção no boot **decodificando** um clipe WebM/Opus de ~100 ms com `decodeAudioData`, não por `canPlayType` (há versões do WebKit em que os dois discordam — bugs 226922 e 238546). | MP3 (pior qualidade por byte); Ogg Opus (o Safari só aceita o contêiner Ogg a partir da 18.4, enquanto o WebM/Opus já decodifica em parte das versões anteriores). |
| Fontes tipográficas | **@fontsource** (OFL, via npm) — candidatas: *Spectral* (texto), *IBM Plex Mono* (horários, legendas técnicas), uma serifa de alto contraste ou grotesca condensada para o título (decisão na Etapa 2), uma **letra de mão** OFL para o caderno | `5.3.0` | Auto-hospedadas, sem depender do Google Fonts. | Fontes "de terror" (proibidas pelo briefing). |
| Testes | **Playwright** com o Chromium pré-instalado | `1.65.2` | Desktop + emulação de iPhone/Android (viewport, toque, DPR), screenshots, console, tempo de carga. **Limites** em §4. | — |
| Hospedagem | **GitHub Pages** (repositório público) via GitHub Actions | — | Grátis, HTTPS, CDN. Service Worker garante 2ª visita quase instantânea. **Pré-requisito seu, uma vez:** Settings → Pages → Source = *GitHub Actions* (a API de Pages está bloqueada para mim neste ambiente e o `GITHUB_TOKEN` não ativa o Pages sozinho). Se o branch de trabalho mudar, ajustar Settings → Environments → github-pages → Deployment branches. | Netlify/Vercel/Cloudflare (exigem conta e token seus). |

### 1.1 Three.js × Babylon.js — cenas escuras e Safari iOS
O briefing pede escolher pelo resultado em cenas escuras e pela estabilidade no iOS. Estado da pesquisa:

| Critério | Three.js r187 (WebGPURenderer) | Babylon.js 9.38 |
|---|---|---|
| Tone mapping | AgX, ACES, Neutral (Khronos) em TSL | Processamento de imagem próprio com ACES e opções de tone mapping (a confirmar no protótipo) |
| Banding no escuro | Dithering e grain como nós TSL controláveis; buffer HDR em half-float | Grain e dithering no pipeline padrão |
| AO | GTAO (nó oficial) | SSAO2 |
| Sombra da lanterna (spot) | Shadow map de spot com bias/normalBias; cookie via textura no `SpotLight.map` | Shadow generator com PCF/PCSS; texturas de projeção |
| Safari iOS | WebGL2 maduro; WebGPU com bug 302711 no iOS 26.0–26.1 (afeta qualquer motor que use instancing do mesmo jeito) | WebGL2 maduro; WebGPU sujeito aos mesmos bugs de driver do WebKit |
| Peso (até a tela de título) | Menor: tree-shaking por módulo | Core maior |

Os dois motores dependem dos mesmos drivers WebGL2/WebGPU do WebKit; nenhuma fonte encontrada mostra diferença de estabilidade intrínseca no iOS. O desempate fica no peso de download e no ecossistema, onde o Three vence. **Critério de saída da Etapa 2:** uma sala escura com lanterna, GTAO, grain e LUT renderizada nos dois motores, com screenshots comparados lado a lado e anexados aqui. Se o Babylon vencer com clareza, trocamos antes da Etapa 3.

### 1.2 Controles e câmera
- **Primeira pessoa** (ver abaixo). Head bob sutil e desligável; respiração que move a câmera conforme medo e cansaço; mãos/braços visíveis com a lanterna; **inclinar para espiar** (Q/E no teclado, gatilhos no gamepad, botão de inclinar no celular) com colisão da câmera por BVH (a cabeça nunca atravessa a parede).
- **Desktop:** WASD + mouse com Pointer Lock; gamepad pela Gamepad API.
- **Mobile:** joystick virtual flutuante à esquerda; arrasto à direita para a câmera (sensibilidade ajustável); botões de ≥ 48 px ao alcance do polegar direito: lanterna (toque = liga/desliga; segurar = modo foco; tocar de novo quando falha = bater nela), interagir, fôlego, agachar, correr, inclinar (modo alternar por padrão); botão do caderno no canto superior, fora da zona do polegar. Multitouch por `pointerId`. Respeitando `env(safe-area-inset-*)`.

### 1.3 Tela cheia por plataforma
| Plataforma | Estratégia |
|---|---|
| Desktop (Chrome, Edge, Firefox, Safari) | `requestFullscreen()` (com prefixo `webkit`) ao clicar em Jogar. |
| Android (Chrome) | `requestFullscreen()` + `screen.orientation.lock('landscape')`; a PWA instalada abre em tela cheia via `display_override: ["fullscreen"]`. |
| **iPhone (Safari)** | O Safari do iPhone **não** oferece `Element.requestFullscreen()` para canvas (foi ligado no 17.2 beta e desligado no 17.4), e PWAs no iOS só suportam `standalone`. Solução: PWA com `display: standalone`, `viewport-fit=cover`, status bar translúcida; detectar iPhone fora do modo standalone e mostrar a instrução "Compartilhar → Adicionar à Tela de Início". Sem instalar, o jogo roda com `100dvh` e safe areas, sem salto da barra. `screen.orientation.lock` não existe no iPhone: aviso elegante para girar o aparelho. |
| iPad | Igual ao iPhone. |

Vibração (`navigator.vibrate`) não existe no Safari do iPhone: é só reforço no Android e no gamepad.

### Perspectiva
**Primeira pessoa**, confirmada. RE7, Amnesia, Outlast, P.T., Visage e Alien: Isolation colam a câmera ao corpo do jogador — o que a personagem não vê, o jogador não vê. A mecânica central do jogo (**segurar a respiração** e ouvir de onde vem o som *em cima*) depende de a cabeça do jogador ser a câmera. Terceira pessoa daria uma visão "de fora" que mata o medo do que está acima.

---

## 2. Princípios de medo aplicados

| Jogo | Princípio estudado | Como aplicamos em *Vazante* (sem copiar nada protegido) |
|---|---|---|
| **Amnesia: The Dark Descent** | Sem armas; o medo nasce da imaginação; ritmo lento; portas e objetos com física; luz × escuridão como recurso. | Nenhuma arma. Portas arrastadas. A escuridão protege (ela vê a luz), mas cega o jogador. Sons *em cima* deixam o jogador se assustar sozinho. |
| **Alien: Isolation** | "Dois cérebros": um Diretor que sabe onde o jogador está e mede tensão, e uma criatura que só sabe o que percebe; recuo após pico; imprevisibilidade dentro de regras; o monstro aprende esconderijos. | Diretor + medidor de **Pressão**; criatura com percepção própria (luz, som, respiração); memória de esconderijos (que só alonga a inspeção, nunca sorteia morte). |
| **Resident Evil 7** | Casa familiar como espaço de horror; fitas que fazem o jogador reviver o passado; primeira pessoa colada ao corpo. | Casa de infância de Marta; **fitas cassete** do pai; a memória jogável de 1994. |
| **Silent Hill 2** | O lugar reflete a culpa do protagonista; protagonista que esconde algo de si mesmo e do jogador; revelação que reescreve tudo; névoa e som como ameaça. | **Narradora não confiável**: o caderno de Marta mente. A reviravolta muda o sentido do caderno, do sussurro e da criatura. |
| **P.T.** | O mesmo espaço revisitado com detalhes que mudam; o rádio como fonte de pavor; som minimalista. | Venda e casa dos Valadares revisitadas com mudanças; o rádio HT passa de conforto a ameaça (a última transmissão do Miro). |
| **Outlast** | Recurso escasso (bateria); esconder (armários, camas); fuga; ver e não poder agir. | Pilhas escassas; armários e camas; perseguições curtas com duas rotas. **Sem** o gore explícito. |
| **Visage** | Terror lento; eventos de assombração acumulativos; luz ligada ao estado mental. | Eventos ambientais espaçados pelo Diretor; o medo de Marta é audível na respiração. |

**Nosso contrato:**
1. A antecipação vale mais que o evento.
2. O som anuncia antes da imagem. Sempre.
3. Regras claras para a ameaça — o jogador projeta o medo nelas.
4. Pouca exposição do monstro, crescendo em etapas; o rosto só no fim.
5. Respiros reais depois dos picos.
6. Nenhuma morte injusta; checkpoints próximos; cada falha ensina uma regra.
7. O lugar conta a história, e a história explica cada detalhe da criatura.

---

## 3. Cenário e folclore

- **Cidades submersas que reaparecem na seca** são um fenômeno real no Brasil (Igaratá-SP em 2015 e de novo em 2026; Petrolândia-PE). Usamos o fenômeno, não um lugar real: **Desterro é fictícia**.
- **Pisadeira:** folclore do Sudeste (forte no interior de MG e SP). Velha magra de unhas compridas que vive nos telhados e pisa no peito de quem dorme de barriga cheia/para cima; explicação popular para a **paralisia do sono** (artigo da *Frontiers in Psychology*, 2016, usa a Pisadeira como estudo de caso). Origem não datável.
- **Corpo-seco:** o morto que a terra não recebe. Fundimos as duas: a Pisadeira de Desterro é alguém que **nunca foi entregue à terra**.
- Reinterpretação adulta: a lenda como **arma social** (a cidade chamou de bruxa uma mulher negra, pobre e sozinha até ela "virar" uma) e a paralisia do sono como origem da culpa.
- **Céu de 19/10/2024:** a superlua foi em 17/10; no dia 19 a lua está ~93% iluminada, nascendo a leste no começo da noite. Usamos isso: exteriores prateados, interiores breu.

---

## 4. Ambiente de desenvolvimento: rede, ferramentas e limites

### 4.1 Rede (testes de 05/12/2026, depois da primeira e da segunda liberação)
| Situação | Hosts | Para quê |
|---|---|---|
| **Liberado** | `us.aws.cdn.hf.co` (pesos de modelos do Hugging Face: download de voz Piper pt-BR testado, HTTP 206), `cdn.playwright.dev` + `playwright.download.prss.microsoft.com` (WebKit do Playwright, testado), `api.polyhaven.com`, `ambientcg.com`, `huggingface.co` (API), `extensions.blender.org`, `download.blender.org`, `files.makehumancommunity.org`, `static.makehumancommunity.org`, `freesound.org`, `cdn.freesound.org`, `opengameart.org`, registros npm e PyPI | Texturas, HDRIs, MPFB2, Blender, sons, animações |
| **Liberado, mas o servidor recusa robôs** | `kenney.nl` (403 do próprio site) | — |
| **A confirmar** | `dl.polyhaven.org` (521 do Cloudflare na raiz, ou seja, origem sem resposta; é de onde vêm os arquivos do Poly Haven — testar um download direto antes da Etapa 4) | Texturas e HDRIs do Poly Haven |
| **Ainda bloqueado (sem necessidade por ora)** | `sketchfab.com`, `quaternius.com`, `itch.io` | Modelos 3D; as animações UAL vêm do espelho no OpenGameArt |
| **Por repositório** | `github.com` — cada repositório precisa ser anexado à sessão (ex.: `makehumancommunity/mpfb2`) | Código de terceiros |

As vozes Piper vêm de `huggingface.co/rhasspy/piper-voices` (não de GitHub Releases).

### 4.2 Ferramentas Python
- `bpy 5.3` exige Python 3.13 (o do ambiente). Ferramentas de TTS ficam em **venv separado com Python 3.12** (`/usr/bin/python3.12`): o pacote `kokoro 0.9.4` exige < 3.13; alternativa `kokoro-onnx`.
- **Chatterbox em CPU:** o ambiente tem 4 vCPU, 15 GB de RAM e nenhuma GPU; o T3 pt-BR tem ~2,1 GB em fp32. Primeiro passo da Etapa 7: teste de fumaça + medição do fator de tempo real. Se for inviável para falas × tomadas, cair para o checkpoint multilíngue v2 (`language_id="pt"`) e reduzir as tomadas.

### 4.3 Testes
- O Playwright daqui roda **Chromium** (pré-instalado) e, desde a segunda liberação de rede, também o **WebKit do Playwright** (build 2388), que aproxima o motor do Safari. Mesmo assim, o WebKit do Playwright no Linux **não** é o Safari do iPhone: não reproduz o driver gráfico da Apple, o áudio, a tela cheia nem o desbloqueio de áudio do iOS. A "emulação de iPhone" só simula viewport, toque e user-agent.
- A máquina **não tem GPU**: renderização por software. Os FPS medidos aqui servem só para comparar versões entre si, não como métrica real.
- **Teste em aparelho real é indispensável.** A cada etapa, vou te pedir para abrir o link no seu celular, com um checklist curto (WebGL2/WebGPU, som com e sem modo silencioso, tela cheia/PWA, toque).

---

## 5. Riscos e mitigação

| Risco | Impacto | Mitigação |
|---|---|---|
| Humanos (MPFB2) abaixo de 8/10 em close | Alto | Exposição mínima por direção; protocolo de revisão com iterações; retrabalho ou corte do close, registrado em `CHARACTER_REVIEW.md` (Etapa 5). |
| MPFB2 sem interface no `bpy 5.3` | Alto | Teste de fumaça na Etapa 4: instalar a extensão, registrar (`bpy.ops.extensions.package_install_files` ou `sys.path` + `register()`), gerar um humano com rig `game_engine` e exportar GLB. Plano B: Blender 4.5 LTS completo. |
| WebGPU instável no iOS | Alto | WebGL2 por padrão no iOS; detecção de perda de contexto; teste de sanidade no boot. |
| TTS pt-BR soar artificial ou ser lento demais em CPU | Alto | Chatterbox pt-BR com várias tomadas e escolha da melhor; pós-processamento diegético (rádio, fita, celular, sussurro); fallback multilíngue v2 / Kokoro. |
| Jogo mudo no iPhone com a chave de silencioso | Alto | `audioSession.type = 'playback'` + aviso na tela inicial. |
| Tamanho de download | Médio | Título em HTML/CSS inline; cena do título < 5 MB; resto em segundo plano com barra de progresso real por bytes. |
| Compilação de shaders TSL travando o jogo | Médio | `renderer.compileAsync` durante a tela de título; poucos materiais distintos. |
| Rede bloqueada para assets | Médio | Duas liberações já feitas (§4.1); o que resta bloqueado tem alternativa; plano B procedural. |
| GitHub Pages não ativado | Médio | Pedir a ativação a você (uma vez). |

---

## 6. Fontes consultadas

- WebGPU em todos os navegadores principais (inclui Safari 26 / iOS 26): https://web.dev/blog/webgpu-supported-major-browsers
- WebKit — crash de WebGPU com instancing no iOS 26: https://bugs.webkit.org/show_bug.cgi?id=302711 (o 301627, de *flicker*, foi fechado como duplicata)
- Manual do WebGPURenderer: https://threejs.org/manual/pages/webgpurenderer.html ; GTAO em WebGPU: https://threejs.org/examples/webgpu_postprocessing_ao
- Notas do r184 (SSGI, Inspector TSL): https://buttondown.com/wawasensei/archive/sensei-notes-09-a-racing-game-an-infinite-world ; r186: https://cgworld.jp/flashnews/01-202610-Threejs-r186.html ; releases: https://github.com/mrdoob/three.js/releases
- Chatterbox (MIT, multilíngue): https://huggingface.co/ResembleAI/chatterbox , https://www.resemble.ai/learn/models/chatterbox-multilingual ; fine-tune pt-BR: https://huggingface.co/ResembleAI/Chatterbox-Multilingual-pt-br
- Piper vs. Kokoro: https://www.promptquorum.com/pt/power-local-llm/piper-vs-kokoro-tts ; vozes Piper pt-BR e licenças: https://huggingface.co/rhasspy/piper-voices/tree/main/pt/pt_BR ; vozes pt-BR do Kokoro: https://soniqo.audio/pt/guides/kokoro , https://offlinetts.com/voice/pf-dora/
- Mixamo FAQ: https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html ; relato de quebra em 2025: https://community.adobe.com/t5/mixamo-discussions/mixamo-is-not-end-of-life-it-s-broken-and-fixable/m-p/15379311
- MPFB2: https://github.com/makehumancommunity/mpfb2 , https://extensions.blender.org/add-ons/mpfb/ ; licenças dos packs: https://static.makehumancommunity.org/assets/assetpacks.html ; add-ons no `bpy`: https://developer.blender.org/T56829
- Quaternius UAL: https://quaternius.com/packs/universalanimationlibrary2.html ; espelho CC0: https://opengameart.org/content/universal-animation-library-2
- GitHub Pages por Actions: https://github.com/actions/configure-pages , https://github.com/orgs/community/discussions/39054 , https://docs.github.com/actions/reference/deployments-and-environments
- Opus no Safari: https://caniuse.com/opus , https://bugs.webkit.org/show_bug.cgi?id=226922 , https://bugs.webkit.org/show_bug.cgi?id=238546
- IA de Alien: Isolation: https://www.gamedeveloper.com/design/the-perfect-organism-the-ai-of-alien-isolation , https://www.gamedeveloper.com/design/revisiting-the-ai-of-alien-isolation
- Frictional Games sobre design de horror: https://gamedeveloper.com/design/four-ways-to-design-for-horror-from-i-amnesia-i-dev-frictional-games , https://www.denofgeek.com/games/amnesia-horror-history-interview/
- Cidades submersas: https://weather.com/science/environment/news/brazil-drought-sunken-town-igarata , https://atlasobscura.com/places/old-petrolandia-church
- Pisadeira e paralisia do sono: https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2016.01294/full , https://folhadoleste.com.br/pisadeira-lenda-folclore-brasileiro-paralisia-sono/
