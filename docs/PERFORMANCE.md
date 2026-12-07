# Desempenho — orçamentos, estratégias e medições

O jogo roda no navegador, sem instalação, em desktop (Chrome, Edge, Firefox, Safari) e celular (Safari iOS, Chrome Android). Este documento diz **quanto** cada parte pode custar e **como** o jogo se mantém dentro disso.

## 1. Alvos

| Plataforma | Qualidade padrão | Alvo | Resolução interna |
|---|---|---|---|
| Desktop com GPU dedicada | Alta | 60 fps | até 1,75× DPR |
| Notebook com GPU integrada | Média | 60 fps (mín. 45) | até 1,25× DPR |
| Celular intermediário (2021+) | Baixa | 30–60 fps | 1,0× DPR |

A qualidade inicial é escolhida pelo tipo de aparelho (toque → Baixa) e pode ser trocada em **Configurações → Qualidade** a qualquer momento.

## 2. Orçamentos por quadro

| Item | Alta | Média | Baixa |
|---|---|---|---|
| Chamadas de desenho (draw calls) | ≤ 250 | ≤ 200 | ≤ 150 |
| Triângulos visíveis | ≤ 1,2 M | ≤ 800 k | ≤ 500 k |
| Sombra da lua | 2048² | 1024² | desligada |
| Sombra da lanterna | 1024² | 1024² | desligada |
| Luzes pontuais ativas | ≤ 6 | ≤ 6 | ≤ 4 |
| Bloom | sim | sim | não |
| Anisotropia | 8× | 4× | 2× |

## 3. Como o jogo cabe no orçamento

- **Geometria agrupada por material.** Toda a cidade é construída por código (`src/world/builder.ts`) e fundida em uma malha por material: dezenas de casas viram ~20 chamadas de desenho, não milhares.
- **Texturas pequenas e compartilhadas.** 12 materiais CC0 (ambientCG) em WebP 1K (cor, normal, rugosidade) = 1,7 MB no total; UVs em escala de mundo para não repetir de forma visível; variação de cor por vértice em vez de texturas novas.
- **Neblina e noite como aliadas.** A neblina exponencial limita a distância de visão (câmera até 420 m, mas quase nada passa de 60 m), o que também reduz o custo das sombras.
- **Sombra da lua que segue a jogadora**, em área de 76 × 76 m com encaixe por texel (sem tremulação).
- **Física leve.** Terreno é um único *heightfield* do Rapier; prédios usam caixas simples; a jogadora usa um controlador de personagem cinemático com passo fixo de 60 Hz.
- **Áudio sob demanda.** Sons são baixados e decodificados na primeira vez que tocam, em Opus (WebM) ou AAC (iOS); trilhas longas em *loop*.
- **Shaders pré-compilados** (`compileAsync`) durante a tela de carregamento para evitar engasgos na primeira aparição de cada material.
- **Divisão do pacote.** three.js e Rapier ficam em pedaços separados, em cache pelo service worker (PWA); o jogo começa a baixar em segundo plano enquanto o título está na tela.
- **Pós-processo único em TSL**: aberração, borrão periférico, bloom (não na Baixa), AgX, dessaturação de medo, vinheta, grão — tudo em uma passada de composição.

## 4. Medições

As medições de CI rodam em Chromium sem GPU (SwiftShader), que é **muito** mais lento que qualquer aparelho real: servem para comparar versões, não como número final. Veja `tools/qa/shot.mjs`.

| Medição | Valor | Como |
|---|---|---|
| Download até o título (gzip, v1.0) | 0,38 MB em 12 pedidos; 2,1 MB com o pré-carregamento; ≈ 10,5 MB até o primeiro quadro jogável | rede do Playwright sobre `vite preview` |
| Tempo até o título (v1.0) | 1,5–1,6 s (desktop) · 0,9 s (emulação de celular) | `tools/qa/shot.mjs` |
| Tempo até o jogo, depois do clique (v1.0) | 5,7–6,1 s (desktop) · 4,0 s (emulação de celular) | idem |
| Chamadas de desenho / triângulos (v1.0) | Alta: 116–312 / 275k–381k · Baixa (celular): 51–211 / 134k–155k | `renderer.info` nas capturas |

As chamadas de desenho passam do orçamento em algumas vistas abertas: Alta até 312 (orçamento 250) e Baixa até 211
(orçamento 150). Os números completos de cada versão, inclusive quadros por segundo no SwiftShader, ficam em [`QA_CHECKLIST.md`](QA_CHECKLIST.md) §2–3.

## 5. Ligar o medidor de quadros

**Configurações → Mostrar FPS.** O canto superior mostra quadros por segundo, a API gráfica em uso (WebGPU ou WebGL) e a qualidade.
