# VAZANTE — checklist de QA

Última rodada: dezembro de 2026, versão 1.0 (build de `npm run build`, servida por `npx vite preview`).
Ambiente de teste: Linux em contêiner, **sem GPU**. Chromium 1243 (Playwright, `chrome-headless-shell`), gráficos por
**SwiftShader** (CPU). Todos os números de quadros por segundo abaixo valem só para comparar versões; um aparelho real
roda dezenas de vezes mais rápido.

Ferramentas: `tools/qa/shot.mjs` (capturas com poses), `tools/qa/chars.mjs` (personagens) e os roteiros da revisão de
fluxo (salto de checkpoint com o estado salvo, `restartCheckpoint()`, botão Continuar).

Legenda: ✅ verificado e funcionando · ⚠️ funciona com ressalva, ou foi verificado só em parte · ❌ falhou

## 1. Checklist

| Área | Item | Status | Observações |
|---|---|---|---|
| Build | `npx tsc --noEmit` | ✅ | Sem erros (TS strict). |
| Build | `npm run build` | ✅ | ~0,4 s no Vite; o único aviso é o pedaço `rapier` (4,3 MB sem compressão), que é esperado. |
| Build | Tamanho de `dist/` | ✅ | 50,0 MB no total. Ver §2: cada aparelho baixa só um formato de áudio, e os sons vêm sob demanda. |
| Boot | Desktop 1280×720 | ✅ | Título em 1,5–1,6 s; jogo carregado 5,7–6,1 s depois do clique em "Novo jogo". |
| Boot | Celular (emulação iPhone 13 deitado, toque, DPR 3) | ✅ | Título em 0,9 s; jogo em 4,0 s. Qualidade Baixa e WebGL2 escolhidos sozinhos (iOS). |
| Boot | Título no celular deitado | ✅ | **Corrigido nesta rodada.** Com 342 px de altura, "VAZANTE" e a frase de abertura saíam pelo topo da tela. Uma regra `@media (max-height: 500px)` em `src/style.css` reduz o título e põe o menu em duas linhas. |
| Renderizador | Volta de WebGPU para WebGL2 quando não há adaptador | ✅ | Sem adaptador WebGPU, o three.js avisa e usa WebGL2. O jogo inteiro foi testado assim. |
| Renderizador | Caminho WebGPU | ⚠️ | Com o adaptador WebGPU do SwiftShader (`--enable-unsafe-webgpu --use-webgpu-adapter=swiftshader`), o dispositivo é perdido logo no título (`reason: destroyed`) e a tela fica preta. Um cubo mínimo em `three/webgpu` funciona no mesmo ambiente, então não dá para descartar um problema do jogo. **Rede de segurança nova** (`src/core/renderer.ts`): se o dispositivo for perdido, o jogo grava "WebGL2" nas configurações e recarrega. Verificado: depois do recarregamento, o título aparece em WebGL2. Ainda falta testar WebGPU numa GPU de verdade. |
| Renderizador | Seletor Automático / WebGL2 / WebGPU | ✅ | Presente em Configurações e gravado no `localStorage`. |
| Título e menus | Novo jogo, Continuar, Configurações, Como jogar, Créditos | ✅ | "Continuar" só aparece quando existe jogo salvo. "Novo jogo" com save existente pede confirmação. |
| Título e menus | Pausa | ✅ | Continuar, Configurações, Controles, Recomeçar do último ponto, Voltar ao título. |
| Título e menus | Caderno (J ou Tab no teclado; botão CAD no toque) | ✅ | Abre e fecha. |
| Configurações | 21 opções | ✅ | Qualidade, renderizador, brilho, campo de visão, 4 volumes, legendas (liga/desliga, tamanho, fundo), sensibilidade, inverter eixo Y, balanço da cabeça, fôlego/correr/agachar em modo alternar, vibração, reduzir clarões, modo menos sustos, mostrar FPS. |
| Acessibilidade | Legendas com nome de quem fala, tamanho e fundo ajustáveis | ✅ | A fala real `pro_lucia_msg` tocou com a legenda sincronizada ("LÚCIA — Ma, sou eu. Tô em Desterro…"). |
| Acessibilidade | Reduzir clarões, modo menos sustos, sem balanço de cabeça, campo de visão 60–90 | ✅ | Os controles existem e gravam. O efeito de cada um foi conferido no código, não em teste com pessoas. |
| Acessibilidade | Navegação dos menus e diálogos | ✅ | `role="dialog"`, `aria-label`, foco no botão Voltar, alvos de toque com pelo menos 44 px. Leitor de tela não testado. |
| Controles | Teclado e mouse | ✅ | W andou 3,05 m em 2 s de jogo; F liga a lanterna. Pointer Lock se perde sozinho no navegador sem tela (o jogo pausa e os testes despausam). |
| Controles | Controle (gamepad) | ⚠️ | Simulado com um `navigator.getGamepads()` falso (mapeamento padrão, eixo esquerdo para a frente): andou 2,8 m e `lastDevice` virou `pad`. **Nenhum controle real foi testado.** |
| Controles | Toque | ✅ | Joystick flutuante por eventos de toque do CDP: andou 5,2 m. Os botões LUZ, USAR, AGA, FÔLEGO, CORRE, CAD, ‖ e inclinar aparecem, e o USAR mostra o texto da ação ("Acender a vela"). |
| Roteiro | Cada um dos 17 checkpoints começa sem erro | ✅ | Revisão de fluxo: todos começam limpos pelo `restartCheckpoint()` e seguem até o próximo, sem ficar preso em geometria. Nesta rodada, 11 deles também foram abertos por salto para as capturas, sem erros no console. |
| Roteiro | Jogo inteiro, do começo aos créditos | ✅ | Revisão de fluxo (Fase A): 17 de 17 trechos, 59 de 59 interações alcançáveis. |
| Save | Gravar e Continuar | ✅ | O save (`checkpoint`, `flags`, `inventory`, `battery`, `notebook`, `playTime`, `version`, `savedAt`) é gravado no checkpoint. Depois de recarregar a página, o botão Continuar retoma o checkpoint certo. A revisão de fluxo testou Continuar em a2_chase, a3_flee, aurora e epílogo. |
| Captura | Captura → recomeço do checkpoint | ✅ | Escurece, o contador de reinícios (`epoch`) avança e o checkpoint recomeça. No prólogo, isso repete a cena do carro, como previsto. Sem registros duplicados depois de 3 recomeços seguidos (revisão de fluxo). |
| Áudio | Detecção de codec | ✅ | O jogo decodifica `audio/probe.webm` de verdade: o Chromium usa Opus/WebM; se a decodificação falhar, usa AAC/M4A (caminho do Safari). O caminho AAC não foi exercitado aqui porque o Chromium decodifica Opus. |
| Áudio | Desbloqueio e contexto | ✅ | `AudioContext` fica `running` a 44,1 kHz depois do clique. |
| Áudio | Vozes e legendas | ✅ | 56 falas no índice. A fala tocou e a legenda bateu com a fala. |
| PWA | Manifesto e ícones | ✅ | Nome "Vazante", `standalone` (e `fullscreen`), paisagem, `pt-BR`. Ícones 192 e 512 (também `maskable`) respondem 200 `image/png`. |
| PWA | Service worker | ✅ | Registrado e ativo no escopo `/terror-novo-teste-dez-2026/`. Controla a página a partir do segundo carregamento. |
| PWA | Sem rede | ✅ | Depois de uma sessão online, o título abriu sem rede e "Novo jogo" chegou ao jogo, com os 63 arquivos em `vazante-assets-v1` e 6 no precache. Só `registerSW.js` falha sem rede (1 erro inofensivo no console; o SW já está registrado). Numa primeira visita feita totalmente sem rede, o jogo não abre, como é normal. |
| Desempenho | Números | ⚠️ | Ver §3. As chamadas de desenho passam do orçamento da Alta (≤ 250) em algumas vistas (301 na plataforma inicial, até 312 na Rua Direita com a criatura). |
| Console | Erros do jogo | ✅ | Nenhum erro do jogo em todas as rodadas de captura no desktop e no celular. Aparecem só avisos do ambiente: `No available adapters`, `WebGPU is not available, running under WebGL2` e `GPU stall due to ReadPixels`, este último causado pelas próprias capturas de tela. |
| Visual | Poças pretas no barro | ✅ | **Corrigido nesta rodada.** Sem mapa de ambiente, as 44 poças viravam buracos pretos. Agora o emissivo acompanha a cor do céu (noite, tempestade, aurora, dia) em `src/world/level.ts`, e elas leem como água refletindo o céu, como pede o STORY §2. |
| Visual | Lua com "dente" preto | ✅ | **Suavizado nesta rodada.** A parte apagada da lua (93% iluminada, como no STORY) tinha a borda dura e parecia um defeito. Agora a borda é borrada (`src/world/skyWater.ts`). |
| Celular | Aviso "vire o celular" em pé | ✅ | **Corrigido na revisão final.** O CSS de `#rotate` existia, mas o elemento nunca era criado: em pé, o jogo rodava espremido. Agora `src/main.ts` cria o aviso e `Game.ts` pausa ao virar para retrato (toque, largura ≤ 820 px). Verificado na emulação: retrato mostra o aviso e pausa; de volta à paisagem, aparece a pausa. |
| Título e menus | Layout da pausa | ✅ | **Corrigido na revisão final.** O painel de pausa herdava o flex em linha do `.panel`: título, objetivo e botões ficavam lado a lado e, no celular deitado, por baixo dos botões de toque. Agora é coluna no desktop e duas linhas centradas em telas baixas; a confirmação por cima da pausa tem fundo quase opaco. |

## 2. Tamanhos (build desta rodada)

| O quê | Tamanho |
|---|---|
| `dist/` inteiro | 50,0 MB: áudio 38,8 MB (WebM/Opus 18,0 MB + M4A/AAC 20,8 MB, duas cópias de cada som; cada aparelho baixa só um formato, sob demanda), `assets/` 6,6 MB, modelos 2,9 MB, texturas 1,7 MB |
| **Download até o título aparecer** (medido na rede, com gzip) | **0,38 MB em 12 pedidos**: `index.html`, `index-*.js` (14 KB), CSS (5 KB), `three-*.js` (264 KB), 4 fontes WOFF2 (83 KB), `registerSW.js`, sonda e índices de áudio (7 KB) |
| Pré-carregamento com o título na tela (começa 1,5 s depois) | + `rapier-*.js` 1,65 MB e `Game-*.js` 97 KB = **2,1 MB** acumulados |
| Até o primeiro quadro jogável | + 8,4 MB (áudio 3,9, modelos 2,7, texturas 1,7) ≈ **10,5 MB** acumulados |

Maiores arquivos: `rapier-*.js` 4,33 MB (1,65 MB com gzip) · `mus_explore` 1,95 MB (m4a) / 1,60 MB (webm) · `mus_tension`,
`mus_title`, `mus_climax` 1,4–1,6 MB cada · `three-*.js` 0,98 MB (0,26 MB com gzip) · `lucia.glb` 0,98 MB ·
`creature.glb` 0,62 MB · `miro_seated.glb` 0,47 MB · `miro.glb` 0,47 MB · `amb_frogs_far.webm` 0,76 MB.

## 3. Desempenho (SwiftShader; serve só para comparar versões)

| Medição | Desktop, Alta, 1280×720, DPR 1 | Celular emulado, Baixa, 750×342 (DPR limitado a 1) |
|---|---|---|
| Quadros por segundo (CPU, sem GPU) | 1,7–3,5 | 11–13 |
| Chamadas de desenho | 116–312 (orçamento ≤ 250) | 51–211 (orçamento ≤ 150) |
| Triângulos | 275 k–381 k (orçamento ≤ 1,2 M) | 134 k–155 k (orçamento ≤ 500 k) |
| Geometrias / texturas na GPU | 219 / 129 | 220 / 103 |
| Heap de JS | 45–48 MB | 45 MB |

Os números do celular são de uma CPU de servidor emulando a tela do iPhone; eles não dizem nada sobre a GPU de um
iPhone ou Android de verdade.

## 4. Problemas conhecidos

1. **WebGPU não pôde ser validado** (ver §1). Agora existe uma volta automática para WebGL2 quando o dispositivo é perdido. Se acontecer no meio do jogo, a página recarrega e o progresso volta ao último checkpoint.
2. **Chamadas de desenho acima do orçamento da Alta** em vistas abertas: 301 na plataforma inicial e até 312 na Rua Direita com a criatura à vista. Os triângulos estão bem abaixo do limite.
3. **Clímax muito escuro:** o céu da tempestade é quase preto e a criatura quase não se vê nos telhados e na cerca até chegar perto da cova. Nas capturas, o clarão do relâmpago não apareceu; não confirmei se é só o tempo da captura ou se o clarão é fraco demais.
4. **Memória de 1994 em close:** com a câmera deitada, a 0,5 m e olhando de baixo, as mechas de cabelo da criatura se abrem em leque e leem como palha. Fraqueza já registrada em `docs/CHARACTER_REVIEW.md`; a cena corta para preto logo depois.
5. **Epílogo por salto de checkpoint:** no meu roteiro de captura, a tela ficou preta até 8 s depois do salto. A revisão de fluxo jogou o epílogo até os créditos pelo Continuar real. Não investiguei a fundo; deve ser o tempo de fade no meu roteiro, mas fica anotado.
6. **Telhas onduladas** fazem um brilho listrado (serrilhado especular) sob a lua quando vistas de perto.
7. **`registerSW.js` fora do precache:** 1 erro de rede inofensivo no console quando o jogo abre sem rede.
8. Fraquezas dos personagens (rosto da criatura a menos de 0,3 m, jaqueta da Lúcia, mão sem animação de dedos etc.) estão em `docs/CHARACTER_REVIEW.md`.

## 5. O que não deu para testar aqui

- **GPU de verdade:** nenhum iPhone, Android, Mac ou PC com GPU. Todo quadro foi desenhado na CPU (SwiftShader). Quadros por segundo reais, aquecimento, bateria e memória de vídeo dos celulares não foram medidos.
- **WebGPU numa GPU real** (Chrome/Edge no Windows, macOS e Android) e **WebGPU no Safari** (macOS e iOS 26). No iOS, o modo Automático força WebGL2.
- **Safari e WebKit em geral:** o caminho de áudio AAC/M4A, o "Adicionar à Tela de Início" (PWA no iOS), o desbloqueio de áudio do iOS e a falta da Fullscreen API no iPhone.
- **Controle físico** (Xbox, PlayStation, 8BitDo) e a vibração no Android. Só a API de gamepad foi simulada.
- **Toque físico:** multitoque real (andar e girar a câmera ao mesmo tempo) e a ergonomia dos botões na mão.
- **Firefox:** não testado nesta rodada.
- **Leitor de tela e teste com jogadores** (acessibilidade, intensidade dos sustos, enjoo).

## 6. Capturas de vitrine (`docs/img/game/`)

Desktop, 1280×720, DPR 1, qualidade Alta, WebGL2 (SwiftShader), em WebP (110–230 KB cada). Câmera posicionada por salto
de checkpoint e teleporte; textos de objetivo e legenda escondidos, com as mãos e a lanterna mantidas.

| Arquivo | Cena |
|---|---|
| `01_guarita.webp` | Miro sentado na frente da guarita, sob a lâmpada, na margem alta (Ato 1). |
| `02_rua_direita.webp` | A Rua Direita à noite: casas com a marca da água, bandeirinhas e fiação (Ato 1). |
| `03_oratorio_praca.webp` | O oratório da praça com a vela acesa: o ponto de salvamento (Ato 2). |
| `04_cemiterio_cova.webp` | A cova vazia marcada com fita laranja e a tábua "ZILÁ", no cemitério velho (Ato 2). |
| `05_casa_zila_maos.webp` | A janela da casa de Zilá com mãos de lama do lado de dentro, a represa ao fundo (Ato 2). |
| `06_criatura_telhado.webp` | A criatura agachada na cumeeira, contra a lua. Pose montada para a vitrine (pedido de QA), não um momento do roteiro. |
| `07_sotao_lucia.webp` | O sótão: Lúcia deitada nas tábuas e a criatura na parede atrás, sob a lanterna (Ato 3). |
| `08_aurora.webp` | A aurora de chuva fina: Lúcia abraçando os joelhos ao lado do oratório de pedra com a vela acesa. |
| `09_mobile.webp` | Celular (iPhone 13 deitado, emulado, qualidade Baixa): o oratório da praça com os controles de toque, a fala do Miro legendada e o objetivo. |

Observação: as capturas 01–09 foram feitas antes do ajuste fino da borda da lua; as poças já estão corrigidas nelas.
