# VAZANTE — Design de Medo

> Medo > susto. O jogador passa 90% do tempo esperando algo que quase nunca chega — e, quando chega, sente que deveria ter percebido.

As falas citadas aqui são resumos; o texto canônico está em `STORY.md`. Relógio de referência (igual ao da `STORY.md`): **Ato 1: 0–15 · Ato 2: 15–41 · Ato 3: 41–54 · Epílogo: 54–55 min.**

![Curva de tensão](img/tension_curve.png)

---

## 1. Curva de tensão (playthrough de referência ≈ 55 min)

Escala 0–10. **T** = dread, **P** = pico, **R** = respiro.

| Min | Beat (STORY §6) | Tensão | Tipo | O que acontece com o medo |
|---|---|---|---|---|
| 0:00 | Prólogo | 2 | T | Melancolia; "você sabe por quê"; 31 chamadas. |
| 1:15 | Guarita, Miro | 2→3 | T | Humano gentil que não olha nos olhos. |
| 2:40 | **Três piscadas na torre** | 4 | T | Incidente incitante. Estranho, não assustador. |
| 3–7 | Descida, paliteiro, 1º oratório | 3 | T | **Falso preparo 1:** os sapos param por 3 s. Nada. |
| 7–10 | Rua Direita | 4 | T | E1 (passos em cima), E2 (poste com a fiação balançando). |
| 10–12 | Venda, mochila | 5 | T | **Pegadas de lama no teto.** Tutorial seguro de fôlego (§3.0). |
| 12–14 | Igreja, torre | 6 | T | Escada estreita; a lanterna de Lúcia desligada. |
| 14:30 | **SUSTO 1 — A silhueta** | 8 | P | §3.1 |
| 15–17 | Oratório da praça | 3 | **R** | Regra 5 demonstrada; Miro humano no rádio. |
| 17–21 | Casa dos Valadares, mural, Fita 1 | 5 | T | Culpa; casa familiar. |
| 21:30 | **SUSTO 2 — Paralisia, 1994** | 9 | P | §3.2 |
| 24–26 | Acordar no presente | 3 | **R** | Quarto molhado; E8 (1ª vez); caderno. |
| 26–30 | "Tô descendo." → estática → a última transmissão do Miro | 5→6 | T | O rádio, que era conforto, vira ameaça. **Falso preparo 2** (posto, opcional). |
| 30–32 | Quartinho: Miro morto | 7 | T | **Falso preparo 3:** tudo prepara um susto. Nada. |
| 32:30 | **SUSTO 3 — O trinco** | 9 | P | §3.3 — 1ª perseguição. |
| 34–36 | Barro, oratório | 2 | **R** | Lua. Insetos voltam. |
| 36–38 | Cemitério, cova marcada | 5 | T | Melancolia > medo. |
| 38–41 | Casa de Zilá; **reviravolta** | 7 | T | O medo vira vergonha. Tema principal inteiro pela 1ª vez. |
| 41–42 | Chuva; **falso preparo 4** (o "terço" é um galho) | 6 | T | Mudança de mundo sonoro. |
| 42:30 | **SUSTO 4 — A mão no peito** | 10 | P | §3.4 — fuga com Lúcia. |
| 44–48 | Barro sob chuva, oratório de pedra, diálogo das irmãs | 3 | **R** | 4 min sem eventos. Contrato do oratório. |
| 48–52 | **Clímax — A cova** (pico ≈ 50:30) | 10 | P | §3.5 — confronto voluntário. |
| 52–54 | Aurora | 1 | **R** | Catarse. |
| 54–55 | Epílogo | 2 | — | Arrepio final suave. |

**Padrão:** cada pico é seguido de um respiro real (oratório, silêncio, insetos voltando). **Nunca dois picos a menos de 6 minutos** (o menor intervalo é Susto 1 → Susto 2: 7 min).

---

## 2. Regras de susto (contrato com o jogador)

1. **Quatro sustos grandes + o clímax.** Nenhum repete a técnica do outro (§3).
2. **Todo susto tem preparo:** pelo menos dois de { pista sonora, mudança de luz, silêncio súbito, algo fora do lugar }.
3. **Subversão:** quatro preparos que não levam a nada (§4), e um susto que vem *depois* que o jogador relaxou (Susto 3).
4. **Proibido:** grito alto sem contexto; imagem estática na tela; susto que mata sem chance; susto que quebra as regras da criatura; repetir truque.
5. **O rosto dela é guardado.** Ninguém vê o rosto inteiro antes do clímax — nem nas capturas.
6. **Mixagem:** stingers com pico a −3 dBFS antes do limiter master (−1 dBTP); no máximo +9 dB acima do ambiente. Nunca clipping.
7. **Mobile:** nada depende de olhar para um canto da tela; enquadramentos usam *soft-lock* curto (≤ 0,6 s, desligável) e som direcional. Vibração é reforço opcional (Android/gamepad): o iPhone não vibra pela web, então todo "peso" também existe no som (30–50 Hz) e na imagem (FOV fecha 3°).
8. **Gatilhos disparam uma vez**, ficam gravados no save (`firedEvents`) e os checkpoints são gravados **depois** do gatilho (§6.8). Nada se repete ao morrer.

---

## 3. Os sustos grandes (cada um com uma técnica)

### 3.0 Tutorial seguro de fôlego (Ato 1, venda, ≈ 11:30) — *não é susto*
Ao pegar a mochila, passos mancos atravessam o forro e **param bem em cima**. Respiração molhada pelas frestas. O caderno pisca uma linha na letra de Marta: *"Não respira."* (com o botão indicado discretamente). Se o jogador prende o fôlego, os passos seguem depois de 4 s. Se não, os passos seguem do mesmo jeito (a IA ainda está em modo roteirizado no Ato 1) — mas a respiração dela para por 1 s antes, e o jogador percebe que poderia ter dado errado.

### Susto 1 — "A silhueta" (técnica: *revelação à distância*)
- **Preparo:** na subida da torre, o vento cai e os sinos param de ranger; a lanterna de Lúcia está desligada no chão, apontada para a janela leste; a lanterna de Marta dá uma piscada.
- **Gatilho:** o jogador chega à janela leste (vista da Rua Direita).
- **Evento:** na cumeeira de uma casa geminada da Rua Direita, **a 35 m**, uma forma de quatro, recortada contra o brilho da lua no barro molhado e nas poças além dela; onde deveria estar a cabeça, uma corcova errada (a cabeça dobrada para trás). Silêncio total de 0,8 s; um estalo de telha.
  - **Se a lanterna estiver acesa:** ela para. Devagar, com micro-trancos, **vira de costas para a torre** e arqueia o tronco; por cima dos ombros aparece um borrão pálido de cabeça para baixo — ela está olhando. 1 s parada. Então **vem** pela cumeeira na direção da igreja, depressa e manca, até sumir atrás dos telhados geminados. Miro, no rádio: "Apaga essa luz, moça. Ela vê a luz."
  - **Se apagada:** ela fica 1,5 s, "escuta", e escorrega para trás da cumeeira. Miro, no rádio: "Isso, moça, deixa apagada. Ela vê a luz." (A regra 3 é ensinada nos dois ramos; falas em STORY §8.)
  - Em qualquer caso, a IA do Ato 1 é roteirizada: ela não alcança a torre. Ao descer, o jogador é levado ao oratório da praça (Miro: "Tem um oratório na praça. Acende a vela."), e ali a regra 5 é demonstrada.
- **Legibilidade:** a silhueta tem ≥ 40 px de altura numa tela de 360 px de largura; o soft-lock leve aponta para a casa ao chegar à janela.
- **Por que funciona:** o jogador vê o que vai enfrentar, mas não pode examinar; e aprende a regra 3 da pior forma — a luz que o protege a atrai.

### Susto 2 — "Paralisia, 1994" (técnica: *impotência*)
- **Preparo:** Fita 1 ("Você jurou que viu"); o quarto de infância; o chocalho do Davi debaixo da cama (o jogador se agacha para pegá-lo); a música some; o relógio de Marta pisca 00:00.
- **Evento:** fade para 1994. O jogador está deitado e **não pode andar**; só a câmera se move, devagar, ±25°. Abajur quente. O berço ao lado, **em silêncio** — nenhum som de bebê na cena inteira. O peso desce: ruído grave, FOV fecha, a respiração de Marta fica curta e alta. Uma forma comprida se ajoelha sobre o peito, a contraluz do abajur: ombros, cabelo, um braço longo demais que se apoia ao lado do travesseiro. O jogador pode segurar o fôlego — e isso não muda nada (a única vez: é memória). Corte no instante em que a cabeça entraria no quadro.
- **Leitura depois da reviravolta:** era a Pisadeira da escola, desenhada pelo medo de uma criança. Caderno, depois da reviravolta (STORY §10, 00h55): *"Ele não chorou aquela noite. Ele já não chorava."*

### Susto 3 — "O trinco" (técnica: *o susto que vem depois*)
- **Preparo enganoso:** o quartinho, Miro morto no catre. Tudo sinaliza susto (graves subindo, rangidos). **Nada acontece.** A música cai.
- **Gatilho:** sair do quartinho de volta à loja (com ou sem o caderninho do Miro).
- **Evento:** com a porta da rua já à vista, **dedos compridos de unha escura descem pela fresta do forro acima da porta**, empurram a folha até fechar, baixam o trinco e sobem de volta. O terço bate uma vez nas tábuas. Respiração molhada **acima** do jogador. Se ele olhar para cima: cabelo branco empapado pendendo da abertura do forro, a 1,5 m, e por trás dele, no escuro, a boca aberta — **o rosto coberto pelo cabelo**. Ela se derrama do forro.
- **Saídas justas:** armário a 4 m (onde o tutorial "Não respira." acontece de verdade, com a IA sistêmica ligada pela primeira vez) e janela quebrada para o barro (2ª rota).
- **Por que funciona:** o jogador "venceu" o susto óbvio e é pego no alívio.

### Susto 4 — "A mão no peito" (técnica: *o horror está sobre outra pessoa*)
- **Preparo:** chuva; relâmpagos pelas frestas das telhas; a respiração curta de Lúcia (viva!) audível do pé da escada; o jogador corre até ela.
- **Evento:** ao se ajoelhar ao lado de Lúcia, a lanterna mostra o rosto dela, olhos abertos e parados, uma lágrima. Ela move só os olhos — **para cima**. O jogador olha: **um braço comprido desce da escuridão das vigas e está apoiado no peito de Lúcia** o tempo todo; o corpo está colado nas telhas, logo acima. Relâmpago de 120 ms: corpo inteiro em recorte, o rosto um borrão escuro contra a claridade.
- **Fuga roteirizada** (§6.7) — sem esconderijo, só correr.
- **Por que funciona:** o jogador já sabe as regras; o susto não é ela aparecer, é perceber que ela estava ali o tempo todo.

### 3.5 Clímax — "A cova" (técnica: *confronto voluntário*)
Não é susto. O jogador **escolhe** se deitar (Interagir na beira da cova).
- ~25 s: ela vem por cima — telhado da capela, cerca, galho da mangueira morta — e para na beira da terra. Hesita. **Pisa.** A terra começa a puxá-la.
- ~35 s: o peso no peito; paralisia; o rosto inteiro, de cabeça para baixo, a centímetros — pela primeira vez.
- **Entradas:** o botão de fôlego vira **Respirar** (cada toque = uma inspiração curta e audível); **segurar Interagir** diz a próxima frase da confissão. Entre frases, é preciso respirar (sem ar, Marta não fala). Se o jogador ficar 10 s sem entrada, Marta pensa alto, em legenda: *"Fala, Marta. Fala logo."* Aos 20 s, o caderno mostra discretamente: *"Fala."*
- Não há falha nem morte possível aqui. Tentar se mexer: a câmera treme, Marta não sai.

---

## 4. Falsos preparos (subversões)

1. **Os sapos param** (Ato 1, leito seco): silêncio por 3 s. Nada. Os sapos voltam. *(Sapos são só sinal roteirizado — nunca sistêmico.)*
2. **Posto de saúde (opcional, Ato 2):** uma porta bate atrás do jogador. Vento. Nada.
3. **Quartinho do Miro:** tudo prepara um susto — que vem depois, em outro lugar (Susto 3).
4. **O "terço" (Ato 3, chuva, térreo da casa de Zilá):** cliques de sementes duras sobre a telha, bem em cima. O jogador congela. É um galho da mangueira morta batendo com o vento. *(Ela, nesse momento, está no sótão — em silêncio.)*

---

## 5. Eventos ambientais (o grosso do terror)

Nos trechos sistêmicos, disparados pelo **Diretor** (§6.1): no máximo 1 a cada 45–90 s, nunca durante um respiro. Nos trechos roteirizados (§6.1), os eventos amarrados a um beat (ex.: E8 e E11 ao acordar da memória) são fixos no roteiro e podem cair num respiro, desde que sejam leves (tensão ≤ 3).

| # | Evento | Onde | Ato |
|---|---|---|---|
| E1 | Passos mancos em cima de uma casa da Rua Direita enquanto o jogador está na rua | Rua Direita | 1 |
| E2 | Um poste de 1994 range e a fiação balança sem vento (ela atravessando). No Ato 1, só a fiação balançando, sem ninguém visível; no Ato 2, de relance, algo pendurado nela | Rua Direita | 1–2 |
| E3 | Uma porta que estava aberta agora está fechada (o jogador passou por ela 2 min antes) | Venda/Rua | 1–2 |
| E4 | As pegadas de lama no teto **continuam** para outro cômodo | Venda | 1 |
| E5 | O rádio liga sozinho: a última transmissão do Miro (STORY Ato 2.5) | Caminho para a venda | 2 |
| E6 | O sino da igreja toca uma vez, de leve, quando o jogador está longe | Leito/Rua | 1–2 |
| E7 | Água pingando do forro bem em cima da lanterna, chiando | Interiores | 1–3 |
| E8 | No corredor da casa dos Valadares, um casaco no cabide parece alguém (1ª passagem, ao sair do quarto). Na 2ª passagem (indo embora), o cabide está vazio e o casaco, no chão, molhado | Casa Valadares | 2 |
| E9 | A foto de família no mural: antes da memória, o rosto de Marta criança riscado a caneta (por Lúcia?); depois da memória, a mesma foto está virada para a parede | Casa Valadares | 2 |
| E10 | O berço de ferro range e balança 1 cm, uma vez | Quarto da infância | 2 |
| E11 | Sussurro "*Martinha… não dorme*" — **3 vezes no jogo, sempre de cima (HRTF com elevação)**: (a) pelo rádio, logo depois do "Tô descendo"; (b) de dentro do forro do quarto de infância, ao acordar da memória; (c) na casa de Zilá, logo depois dos áudios do celular. A 4ª versão é o "*Agora dorme*" do epílogo. | — | 2–3 |
| E12 | **Insetos param quando ela está a < 15 m** (sistêmico, sempre confiável) | Exterior | todos |
| E13 | Um cachorro do sítio da margem uiva — e para no meio | Exterior | 2 |
| E14 | Um copo na prateleira da venda está na beirada; na volta, está no chão, inteiro | Venda | 2 |
| E15 | A lanterna falha e, no escuro de 1 s, ouve-se o terço | Interiores | 2–3 |
| E16 | Marcas de mão de lama numa janela da casa de Zilá — **pelo lado de dentro** — vistas do cemitério, antes de entrar | Casa de Zilá | 2 |
| E17 | Perto de um oratório aceso: nada. Sempre nada. | Oratórios | — |

E3, E9 e E14 ficam deliberadamente ambíguos (vento? Lúcia? ela?). Todos os outros têm causa física dentro das regras.

---

## 6. Ameaça sistêmica — IA da Pisadeira

### 6.1 Dois cérebros (inspirado na arquitetura documentada de *Alien: Isolation*, sem copiar)
1. **Diretor** (macro): sabe onde o jogador está, mas **não conta** à criatura. Mantém um medidor de **Pressão** (0–100) que sobe com proximidade, linha de visão e tempo sem respiro, e desce com distância, esconderijo e barro. Pressão > 80 por 20 s → manda a criatura para longe **por uma rota real do grafo**, fora da vista do jogador, com tempo de viagem real. Pressão < 20 por 60 s numa zona de perigo → dá à criatura uma **dica de região** (nunca o ponto exato). Agenda eventos ambientais e respeita os respiros. **Desligado** nas perseguições roteirizadas e no clímax.
2. **Criatura** (micro): só sabe o que percebe.

**Ativação por ato:**
| Trecho | Modo |
|---|---|
| Ato 1 (0–15) | Roteirizado (tutorial seguro, Susto 1). Sem captura possível. |
| Ato 2, até o Susto 3 (15–32:30: oratório da praça, casa dos Valadares, caminho, posto opcional, quartinho do Miro) | Roteirizado (memória, eventos, falsos preparos). Sem captura. |
| Ato 2, do Susto 3 em diante (32:30–41), incluindo exploração opcional feita depois do Susto 3 | **Sistêmico** com Diretor. Capturas possíveis. |
| Ato 3 (41–54) | Roteirizado: falso preparo 4, fuga (§6.7), respiro no oratório e clímax. Sem IA sistêmica; captura só na fuga. |

### 6.2 Superfícies e navegação
**Tabela de pisos (regra 1):**
| Superfície | Ela anda? | Onde |
|---|---|---|
| Telhado, telha, cumeeira | sim | todas as casas com telhado |
| Forro, viga, sótão | sim | interiores |
| Assoalho de tábua | sim | venda, casa dos Valadares, sótão de Zilá |
| Ladrilho hidráulico, cimento | sim | igreja, casa de Zilá (térreo), posto |
| Poste, fiação, cerca de mourão, árvore encostada em construção | sim | ligações entre quadras |
| **Chão de terra batida (interior)** | **não** | 2 casas de pau a pique — aparência claramente diferente (terra seca rachada, sem lodo liso) |
| **Barro, terra, leito aberto** | **não** | exterior |

Lodo sobre piso conta como o piso de baixo. O paliteiro do meio do leito fica a mais de 25 m de qualquer construção: zona segura.

- **Grafo de superfícies elevadas** feito à mão: nós em cumeeiras, beirais, vigas, forros, alçapões, topos de poste, mourões e galhos; arestas tipadas (`roof`, `ceiling`, `wall_descend`, `hatch`, `wire`, `fence`, `tree`). As fileiras geminadas da Rua Direita formam telhados contínuos; a rua é atravessada pela fiação entre postes (E2 mostra isso ao jogador); a casa de Zilá liga-se à vila por uma cerca de mourão e pela mangueira morta.
- **Navmesh de pisos permitidos** (Recast) para quando ela desce. Pontos de descida ligam grafo e navmesh.
- *Nota de implementação (v1.0):* o jogo entregue não usa Recast nem `three-mesh-bvh`. Ela anda só pelo grafo (os pisos
  permitidos viram nós do próprio grafo), e a atenuação do som através de telhado/forro é uma regra por tipo de
  superfície em `src/game/creature.ts` (`occlusion()`), não um raycast.
- Ela **não atravessa paredes**. Fechar uma porta atrás de você a obriga a subir ao forro ou dar a volta (≈ 3–6 s ganhos).
- **Teste automático (QA):** a criatura percorre todas as arestas do grafo e todo o navmesh permitido sem ficar presa; todo interior jogável com piso permitido é alcançável.

### 6.3 Percepção
| Sentido | Regra |
|---|---|
| **Audição** | Cada som do jogador emite um evento com raio (tabela abaixo). Paredes e forros atenuam 50% (raycast com `three-mesh-bvh`). Inclui a **vibração do assoalho**: passos a ≤ 2,5 m dela são sempre ouvidos, mesmo agachado. |
| **Visão** | **Só luz.** Cone de 100° / 18 m **preso ao osso da cabeça**. **No teto**, aponta para baixo — vê o facho da lanterna e quem está iluminado. **No telhado**, o rosto fica para o céu: para ver, ela para, vira de costas para o alvo e arqueia (`roof_look_back`, ~1 s, telegrafado); só então o cone cobre o chão e as janelas. No escuro, não vê nada. **No assoalho**, a cabeça fica virada para o teto: não enxerga o jogador; segue só som e memória. |
| **Memória** | Última posição conhecida + tempo, decai em 25 s. Lembra esconderijos onde já encontrou o jogador: verifica-os primeiro e **demora mais** neles (até +1 s, sem que a janela da Busca passe de 4 s; nunca aumenta a chance de captura). |

**Raios de ruído (efetivos):**
| Ação do jogador | Raio | Através de forro/parede |
|---|---|---|
| Prendendo o fôlego, parado | 0 m | 0 m |
| Respiração calma | 1,5 m | 0,75 m |
| Respiração normal andando | 2 m | 1 m |
| Respiração ofegante (medo/cansaço) | 3–6 m | 1,5–3 m |
| Soltar o fôlego **devagar** (soltura controlada) | 1 m | 0,5 m |
| Soltar o fôlego **forçado** (acabou o ar) | 5 m | 2,5 m |
| Andar agachado | 1,5 m | 0,75 m |
| Andar | 4 m | 2 m |
| Correr | 12 m | 6 m |
| Porta aberta de uma vez | 8 m | 4 m |
| Objeto caindo / arremessado | 10–15 m | 5–7 m |

### 6.4 Estados
`Dormente → Patrulha (em cima) → Escuta → Investigação → Espreita → Descida → Perseguição → Busca → Retirada`
- **Patrulha:** percorre o grafo com destinos ponderados pelo Diretor; pausas de 0,5–4 s (imprevisível dentro de limites).
- **Escuta:** para, gira a cabeça (animação própria), 2–5 s.
- **Investigação:** vai pelo alto até a origem do som.
- **Espreita:** sabe que o jogador está no cômodo abaixo; para no forro e respira. **Duração máxima: 4–7 s se ela não ouvir nada, e sempre pelo menos 1 s menor que o fôlego máximo atual do jogador (cansado: no máximo 4 s)**; o fim é telegrafado (o terço estala e o passo manco se afasta). Como a Espreita nunca passa do fôlego disponível, ficar parado, agachado e prendendo a respiração sob ela **sempre** funciona, descansado ou cansado (teste de balanceamento obrigatório: 100% de sobrevivência nos dois casos).
- **Descida → Perseguição:** só se o jogador for ouvido/visto com confiança dentro de uma estrutura. Rajadas de 3–4 m e paradas para escutar (embaixo, ela é cega).
- **Busca (determinística):** ela encosta a cabeça na porta do armário, ou passa a mão por baixo da cama. A janela dura **2–4 s, sinalizada pela respiração dela**. Se o jogador estiver prendendo o fôlego, ela desiste. Se estiver respirando, ela o arranca do esconderijo e o derruba de costas → captura (regra 4: ela só pisa em peito virado para cima). **Nunca há captura por sorteio, nem dentro do esconderijo.**
- **Retirada:** volta ao forro.
- **Barro / chão de terra:** se o jogador sai para a terra, ela para na beira do telhado ou da janela, observa, respira e volta a patrulhar. Nunca pisa.
- **Oratório aceso:** ela não entra no raio de 8 m de um santo com vela acesa; se estava perseguindo, recua.

### 6.5 Mecânicas do jogador ligadas a ela
- **Prender o fôlego:** até 8 s descansado, 5 s cansado; recarrega em 6 s. **Soltura controlada:** manter o botão por mais 1,5 s ao soltar = raio de 1 m; soltar de uma vez ou acabar o ar = raio de 5 m.
  - **Retorno visual:** a mão livre vai à boca e treme mais conforme o ar acaba; nos últimos 3 s a vinheta fecha e as bordas escurecem; vibração leve no Android/gamepad.
  - **Desktop:** segurar `Espaço` (ou botão do gamepad).
  - **Mobile:** botão grande ao alcance do polegar direito, em modo **alternar** (toque prende, toque solta devagar) por padrão; modo **segurar** opcional, no qual o mesmo dedo que segura o botão pode arrastar para mover a câmera. Controles com `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` e `preventDefault` no `touchstart`.
- **Respiração dinâmica:** taxa = f(fôlego, medo). O medo sobe com a proximidade dela (o jogador não sabe a distância exata). Com fones, a própria respiração é o medidor; sem fones, a vinheta e o tremor da mão também.
- **Lanterna:** bateria escassa — **7 pilhas no jogo**: 3 no caminho principal (Miro dá 2 na guarita; 1 na mochila de Lúcia) e 4 opcionais (posto de saúde, S1, S2, S4), ~5 min cada; o modo foco gasta o dobro. Os exteriores são legíveis à luz da lua, então apagar a lanterna fora de casa é viável. Meta de balanceamento: luz disponível ≈ 50–60% do tempo em interiores; ajustar em playtest. Quando a lanterna falha, apertar o botão da lanterna de novo faz Marta bater nela (às vezes funciona). Modo foco: segurar o botão da lanterna (desktop: botão direito do mouse; gamepad: botão Y/triângulo, já que os gatilhos inclinam). Nos beats roteirizados (Susto 4, clímax), bater na lanterna sempre devolve luz fraca: nenhum beat obrigatório fica no escuro por falta de pilha.
- **Esconderijos:** armários, guarda-roupas, debaixo de camas, atrás de balcões; visão pela fresta.
- **Distração:** garrafas e latas no cenário (arremesso, raio 10–15 m). Raras.
- **Portas:** abrir devagar arrastando (silencioso) ou de uma vez (ruído 8 m).
- **Velas:** Miro dá 8 velas; acender uma num oratório salva o jogo e cria uma zona segura permanente.

### 6.6 Captura (morte) — rápida, marcante, sem gore, sem rosto
1. Ela cai do forro sobre o jogador (ou o arranca do esconderijo) e o derruba **de costas** (0,4 s).
2. Peso no peito: câmera presa olhando para cima. Ela arqueia o tronco por cima (pose de ponte) e o **cabelo molhado cai sobre a câmera**, cobrindo tudo; uma inspiração molhada longa a centímetros. **O rosto não aparece.**
3. A respiração de Marta corta. Escuro, com o coração desacelerando.
4. Página do caderno com uma linha de Marta que ensina uma regra: *"Não respira, Marta."*, *"Ela vê a luz."*, *"Fica no barro."*, *"Embaixo ela não enxerga."*, *"Acende o santo."*
5. Volta ao checkpoint em ≤ 3 s.

Total ≈ 4,5 s (≈ 1,5 s no modo "captura breve" da Acessibilidade).

### 6.7 Fuga com Lúcia (Ato 3) — roteirizada
- Sem esconderijo: com Lúcia ofegante, esconder não funciona, e o jogo deixa claro (Marta: "Não dá pra esconder com você assim. Corre.").
- A criatura segue um **trilho** com velocidade elástica: sempre 2–4 m atrás, nunca alcança — salvo se o jogador parar por mais de 3 s ou voltar no caminho. Diretor desligado.
- Rota fixa e iluminada por relâmpagos: sótão → escada do alçapão → corredor → janela dos fundos (a mesma por onde o jogador entrou) → trilha de tábuas → barro.
- **Checkpoints** no pé da escada e na janela dos fundos.

### 6.8 Checkpoints
- **Automáticos:** início de cada beat e **depois** de cada gatilho de susto (nunca antes). Ex.: Perseguição 1 → checkpoint gravado quando ela termina de descer do forro, com a porta já trancada; o recomeço é no balcão, ela a 6 m, em Perseguição, com 1,5 s de vantagem. Perseguição 2 → pé da escada. Nenhuma falha custa mais que 60 s de replay.
- **Oratórios** (salvamento manual diegético): capelinhas de pedra de beira de estrada com santo de louça. Acender a vela = salvar. **Seis no mapa.** Contrato: nada acontece perto de um santo aceso (regra 5).

---

## 7. Acessibilidade e conforto
- Aviso inicial de **conteúdo** (morte de bebê mencionada, linchamento, afogamento, paralisia do sono, sons intensos) e de **fotossensibilidade** (relâmpagos, lanterna falhando).
- **Reduzir luzes piscando:** relâmpagos viram fades de 300 ms a 40% de intensidade; flicker da lanterna vira escurecimento suave.
- **Fones de ouvido** recomendados. Jogável sem eles, com "legendas de som" opcionais: *[respiração molhada, acima]*, *[passos mancos, telhado, à esquerda]*.
- **Legendas sincronizadas** (ligadas por padrão): tempos por fala gerados por alinhamento forçado sobre o áudio final do TTS; nome do falante e fonte (*[RÁDIO] MIRO*, *[FITA] ADEMAR*, *[ÁUDIO] LÚCIA*); no máximo 2 linhas e 42 caracteres por linha; tamanho, fundo e contraste ajustáveis.
- Captura breve; head bob desligável; soft-lock de câmera desligável; FOV ajustável; modo alternar/segurar para fôlego, agachar e correr.
