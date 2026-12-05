# VAZANTE — Design de Medo

> Medo > susto. O jogador deve passar 90% do tempo esperando algo que quase nunca chega — e, quando chega, sentir que deveria ter percebido.

![Curva de tensão](img/tension_curve.png)

---

## 1. Curva de tensão (playthrough de referência ≈ 48 min)

Escala 0–10. **T** = tensão de fundo (dread), **P** = pico, **R** = respiro.

| Min | Beat | Tensão | Tipo | O que acontece com o medo |
|---|---|---|---|---|
| 0:00 | Prólogo (estrada, mensagem da Lúcia) | 2 | T | Melancolia, pergunta: "você sabe por quê". |
| 1:30 | Guarita, Miro | 2→3 | T | Humano gentil que não olha nos olhos. |
| 2:40 | **Três piscadas na torre** | 4 | T | Incidente incitante. Estranho, não assustador. |
| 3–7 | Descida, paliteiro, leito seco | 3 | T | Beleza desolada. Primeira vez que os sapos param de cantar por 3 s (nada acontece). |
| 7–10 | Rua Direita, bandeirinhas | 4 | T | Passos em cima de uma casa sem que o jogador entre nela. |
| 10–12 | Venda, mochila, gravador | 5 | T | **Pegadas de lama no teto.** Nota de voz: "tô fingindo que é gato". |
| 12–14 | Igreja, subida da torre | 6 | T | Escada de madeira estreita, os sinos. Lanterna da Lúcia caída, sem pilha. |
| 14:30 | **SUSTO 1 — A silhueta na cumeeira** | 8 | P | Ver §3. |
| 15–17 | Descida da torre, chuvisco de poeira | 3 | **R** | Miro no rádio, assustado mas humano. Oratório (save). |
| 17–21 | Casa dos Valadares, fita do pai | 5 | T | Culpa, casa familiar. Objetos de infância. |
| 21–24 | **SUSTO 2 — Memória de 1994 (paralisia)** | 9 | P | Ver §3. |
| 24–26 | Acordar no presente, quarto molhado | 3 | **R** | Silêncio, chuva distante, caderno: "Ela matou o Davi. Eu vi." |
| 26–28 | Rádio do Miro: "Tô descendo." Depois, estática. | 5 | T | Primeira vez que o rádio fica mudo. |
| 28–30 | Posto de saúde: certidão do Davi | 4 | T | **Falso preparo:** porta que bate, nada acontece. |
| 30–32 | Venda, quartinho: Miro morto | 7 | T | Corpo deitado, olhos abertos. Nada ataca… |
| 32:30 | **SUSTO 3 — A porta da venda** (quando o jogador relaxa, saindo) | 9 | P | Primeira perseguição. Ver §3. |
| 34–36 | Escapou pelo barro, oratório | 2 | **R** | Respirar. Lua. Insetos voltam. |
| 36–39 | Cemitério, túmulo do João Batista | 5 | T | Covas vazias. Melancolia > medo. |
| 39–42 | Casa de Zilá: pregos, arranhões, **gravação de Marta** (reviravolta) | 7 | T | O medo vira vergonha. Música do tema principal pela 1ª vez inteira. |
| 42–43 | Chuva começa | 6 | T | Mudança de mundo sonoro. |
| 43:30 | **SUSTO 4 — O sótão: a mão no peito da Lúcia** | 10 | P | Ver §3. Perseguição 2. |
| 45–46 | No barro, com Lúcia | 4 | **R** | Diálogo das irmãs. |
| 46–48 | **Clímax — A cova** | 10 | P | Ver §3 (não é susto: é confronto). |
| 48–49 | Aurora, chuva fina | 1 | **R** | Catarse. |
| 49–50 | Epílogo "Dormi." / "Agora dorme, Martinha." | 2 | — | Arrepio final suave. |

**Padrão:** cada pico é seguido de um respiro *real* (oratório/save, música calma, insetos voltando). Nunca dois picos em menos de 6 minutos.

---

## 2. Regras de susto (contrato com o jogador)

1. **No máximo 5 sustos grandes** (4 + clímax). Nenhum repete a técnica do outro.
2. **Todo susto tem preparo:** pelo menos dois de { pista sonora, mudança de luz, silêncio súbito, algo fora do lugar }.
3. **Subversão:** pelo menos 3 preparos completos que não levam a nada (§4), e um susto que vem *depois* que o jogador relaxou (Susto 3).
4. **Proibido:** grito alto sem contexto; imagem estática na tela; susto que mata sem chance; susto que quebra as regras da criatura; repetir truque.
5. **Mixagem dos stingers:** pico a −3 dBFS *antes* do limiter master (−1 dBTP). Nunca clipping. Stinger ≤ +9 dB acima do ambiente, não +20.
6. **Todo susto funciona no celular:** nada depende de olhar para um canto específico da tela; enquadramentos são forçados por *soft-lock* de câmera curto (≤ 0,6 s, desligável em Acessibilidade) ou por som direcional.
7. **Gatilhos disparam uma única vez**, gravados no save (`firedEvents`), e são reavaliados ao carregar um checkpoint (nunca duplicam, nunca ficam "presos").

---

## 3. Os sustos grandes (cada um diferente)

### Susto 1 — "A silhueta na cumeeira" (técnica: *revelação à distância*)
- **Preparo:** na subida da torre, os sapos lá fora param. A lanterna de Lúcia caída aponta para uma janela. Ao pegar a lanterna dela, a sua pisca uma vez.
- **Gatilho:** o jogador chega à janela oeste da torre (a única com vista para a Rua Direita).
- **Evento:** contra a lua, na cumeeira da casa de Zilá (~40 m), a silhueta de quatro, com a cabeça dobrada para trás. Ela **gira a cabeça devagar na direção da torre** (com os micro-trancos). Corte de som (silêncio total 0,8 s), depois um único estalo de telha. Se a lanterna estiver apontada para ela, ela desaparece para trás da cumeeira em 0,5 s; se não, ela fica 1,5 s e escorrega para trás.
- **Por que funciona:** o jogador vê o que vai enfrentar, mas não pode examinar. Não há ataque, há promessa.
- **Mobile:** soft-lock leve da câmera para a direção da casa ao chegar à janela.

### Susto 2 — "Paralisia, 1994" (técnica: *impotência*)
- **Preparo:** fita do pai ("A Martinha jurou que viu"); o quarto de infância; o jogador precisa se agachar ao lado da cama para pegar o walkman que caiu debaixo dela; música desaparece; o relógio digital de Marta pisca 00:00.
- **Evento:** fade para 1994. O jogador está deitado. **Não pode andar.** Só a câmera se move, devagar, em ângulo limitado (±25°). Abajur quente. Davi chorando baixinho no berço. O choro para. Peso no peito (vibração no gamepad/celular, ruído grave), a respiração de Marta fica curta e audível. Uma forma comprida se ajoelha sobre o peito, a contraluz do abajur: cabelo, ombros, um braço longo demais que se apoia ao lado da sua cabeça. O jogador consegue segurar o fôlego — e isso não muda nada (a única vez que o fôlego não salva: é memória). Corte no exato instante em que a cabeça começaria a aparecer.
- **Por que funciona:** inverte a mecânica principal (não há fuga), cria a imagem que o jogador vai reconhecer depois e planta a dúvida sobre o que Marta "viu".

### Susto 3 — "A porta da venda" (técnica: *o susto que vem depois*)
- **Preparo enganoso:** quartinho dos fundos, Miro morto no catre. Tudo sinaliza susto (música grave subindo, rangidos). **Nada acontece.** A música cai. O jogador pega o caderninho do Miro, relaxa, volta para a loja.
- **Evento:** ao cruzar o balcão da loja, já vendo a rua pela porta, **a porta da frente se fecha devagar sozinha** (não bate: fecha, e o trinco cai). Respiração molhada logo **acima** do jogador. Se ele olhar para cima: a cabeça dela, de cabeça para baixo, na abertura do forro, a 1,5 m. Se não olhar: o terço bate nas tábuas acima dele. Ela se derrama do forro. Começa a primeira perseguição — com saída lateral visível (janela quebrada para o barro) e um armário a 4 m.
- **Por que funciona:** o jogador "venceu" o susto óbvio e é pego no alívio. A saída é justa: há sempre 2 rotas.

### Susto 4 — "A mão no peito" (técnica: *o horror está sobre outra pessoa*)
- **Preparo:** a chuva começa; relâmpagos iluminam o sótão pelas frestas das telhas; a escada do alçapão; o jogador ouve a respiração curta de Lúcia (viva!) e corre até ela.
- **Evento:** ao se ajoelhar ao lado de Lúcia, a lanterna mostra o rosto dela de olhos abertos, parados, uma lágrima. Ela move só os olhos — **para cima**. O jogador olha para cima: **um braço comprido desce da escuridão das vigas e está apoiado no peito de Lúcia** o tempo todo; o corpo está acima, colado nas telhas, rosto para baixo, a 60 cm do rosto de Marta. Relâmpago: o jogador vê tudo por 120 ms. Perseguição 2 no sótão → escada → casa → barro, carregando Lúcia pela mão (mais lento).
- **Por que funciona:** o jogador já sabe as regras; o susto não é a criatura aparecer, é perceber que ela estava ali o tempo todo.

### Clímax — "A cova" (técnica: *confronto voluntário*)
Não é susto. O jogador **escolhe** se deitar. A tensão é sustentada por ~60 s em que a criatura desce, hesita na beira da terra, e pisa. O jogador só pode respirar e falar (segurar Interagir a cada frase). Se ele tentar sair da cova, Marta não consegue (paralisia) — a câmera treme, mas não há falha nem morte possível aqui. É o contrário de uma perseguição.

---

## 4. Falsos preparos (subversões)

1. **Os sapos param** (Ato 1, leito seco): silêncio total por 3 s. Nada. Os sapos voltam.
2. **Posto de saúde:** porta bate atrás do jogador. Era o vento da chuva que vem. Nada.
3. **Quartinho do Miro:** tudo prepara o susto — que vem *depois*, em outro lugar (Susto 3).
4. **O rádio chia** no Ato 3 indicando presença; ela não está lá. Está em silêncio, no forro da sala seguinte (o rádio está "enganado" porque a chuva interfere — o jogador aprende a desconfiar do próprio aviso).

---

## 5. Eventos ambientais (sustos sutis — o grosso do terror)

Disparo controlado pelo **Diretor** (§6): no máximo 1 evento a cada 45–90 s, nunca durante um respiro.

| # | Evento | Onde | Ato |
|---|---|---|---|
| E1 | Passos em cima de uma casa da Rua Direita enquanto o jogador está na rua | Rua Direita | 1 |
| E2 | Telha escorrega de um telhado e quebra no barro atrás do jogador | Rua Direita | 1 |
| E3 | Uma porta que estava aberta agora está fechada (o jogador passou por ela 2 min antes) | Venda/Rua | 1–2 |
| E4 | Pegadas de lama no teto que **continuam** para outro cômodo | Venda | 1 |
| E5 | O rádio liga sozinho, só estática e uma inspiração molhada | Qualquer | 1–2 |
| E6 | Os sinos da igreja tocam uma vez, de leve (vento?), quando o jogador está longe | Leito/Rua | 1–2 |
| E7 | Água pingando do forro bem em cima da lanterna, chiando | Interiores | 1–3 |
| E8 | Uma silhueta no fim de um corredor que some quando a lanterna aponta (é um casaco no cabide — da segunda vez, não é) | Casa Valadares | 2 |
| E9 | A foto de família: na 1ª visita, o rosto de Marta criança riscado; na 2ª, o de Zilá numa foto de jornal na casa dela está **sem os riscos** que tinha | Casa Valadares / Zilá | 2 |
| E10 | O berço range e balança 1 cm, uma vez | Quarto da infância | 2 |
| E11 | Sussurro "Martinha… não dorme" atrás do jogador, ao fechar o caderno | Qualquer | 1–3 (máx. 5×) |
| E12 | Insetos param de cantar quando ela está a < 15 m (sistêmico) | Exterior | todos |
| E13 | Um cachorro lá em cima, em Nova Desterro, uiva — e para no meio | Exterior | 2 |
| E14 | Um copo na prateleira da venda está na beirada; na volta, está no chão, inteiro | Venda | 2 |
| E15 | A lanterna falha e, no escuro de 1 s, ouve-se o terço | Interiores | 2–3 |
| E16 | Marcas de mão de lama numa janela — **pelo lado de dentro** de uma casa que o jogador ainda não abriu | Casa de Zilá | 2 |
| E17 | Durante o respiro no oratório: nada. Sempre nada. (O oratório é um contrato de segurança — nunca quebrado.) | Oratórios | — |

---

## 6. Ameaça sistêmica — IA da Pisadeira

### Dois cérebros (inspirado na arquitetura documentada de *Alien: Isolation*, sem copiar)
1. **Diretor** (macro): conhece a posição do jogador, mas **não a dá** à criatura. Controla um medidor de **Pressão** (0–100) que sobe com proximidade, linha de visão e tempo sem respiro; desce com distância e com o jogador escondido/no barro. Quando Pressão > 80 por 20 s, o Diretor manda a criatura "para longe" (outra quadra, outro telhado). Quando Pressão < 20 por 60 s em zona de perigo, o Diretor dá à criatura uma **dica** de região (nunca o ponto exato). Também agenda eventos ambientais (§5) e respeita os respiros roteirizados.
2. **Criatura** (micro): só sabe o que percebe.

### Locomoção e navegação
- **Grafo de superfícies elevadas** (feito à mão no editor de níveis): nós em cumeeiras, beirais, vigas, forros e alçapões; arestas com tipo (`roof`, `ceiling`, `wall_descend`, `hatch`). Ela anda **só** sobre esse grafo e sobre o **navmesh de assoalhos de madeira** (Recast), nunca sobre o navmesh de terra/barro.
- **Pontos de descida** (alçapões, vãos de forro, bordas de parede) conectam os dois.
- Ela **não atravessa paredes**. Para mudar de cômodo, sobe ao forro ou dá a volta pelo telhado. Fechar uma porta atrás de você força esse desvio (≈ 3–6 s ganhos).
- Teste automático: a criatura percorre todas as arestas do grafo e do navmesh de madeira sem ficar presa (QA).

### Percepção
| Sentido | Regra |
|---|---|
| **Audição** | Cada som do jogador emite um evento com raio: andar 4 m, agachado 1,5 m, correr 12 m, objeto caindo 10–15 m, porta 8 m, **respiração ofegante 3–6 m** (proporcional ao fôlego/medo), segurar o fôlego 0 m. Paredes atenuam (−50% por parede, raycast com `three-mesh-bvh`). Chuva reduz todos os raios em 30% no Ato 3. |
| **Visão** | Cone de 100° / 18 m **apenas para luz**: vê o facho da lanterna e o jogador iluminado. No escuro, vê o jogador só a ≤ 2,5 m e em movimento. |
| **Memória** | Última posição conhecida + tempo; decai em 25 s. Lembra esconderijos onde **já encontrou** o jogador (verifica-os primeiro da próxima vez — o jogador é forçado a variar). |

### Estados
`Dormente → Patrulha (em cima) → Escuta → Investigação → Espreita → Caça → Descida → Perseguição → Busca → Retirada`
- **Patrulha:** percorre o grafo com destinos ponderados pelo Diretor. Pausas aleatórias de 0,5–4 s (imprevisível dentro de limites).
- **Escuta:** para, gira a cabeça (animação própria), 2–5 s.
- **Investigação:** vai até a origem do som, pelo alto.
- **Espreita:** sabe que o jogador está no cômodo abaixo; fica parada no forro, respirando. *É o estado mais assustador e o mais comum.*
- **Descida → Perseguição:** só se o jogador for visto/ouvido com confiança dentro de uma estrutura. Rajadas de 3–4 m e paradas.
- **Busca:** verifica esconderijos próximos (abre armário com 30% de chance se já pegou o jogador ali antes; caso contrário, 10%). Embaixo da cama: passa a mão por baixo — se o jogador segurar o fôlego, ela desiste.
- **Retirada:** volta ao forro.
- **Barro:** se o jogador sai para a terra a céu aberto, ela **para na beira** do telhado/janela, observa, respira, e volta a patrulhar. Nunca pisa.

### Mecânicas do jogador ligadas a ela
- **Segurar o fôlego** (botão dedicado / segurar ícone no celular): até 8 s (menos se cansado), depois Marta solta o ar com ruído (raio 5 m). Recarrega em 6 s.
- **Respiração dinâmica:** taxa de respiração = f(fôlego, medo). Medo sobe com proximidade (sem o jogador saber a distância exata) — o som da própria respiração é o "medidor".
- **Lanterna:** liga/desliga; bateria escassa (≈ 6–8 min por pilha; ~7 pilhas no jogo inteiro). Bater na lanterna quando falha (às vezes funciona).
- **Esconderijos:** armários, guarda-roupas, debaixo de camas, atrás de balcões. Animação de entrada/saída, visão pela fresta.
- **Distração:** jogar garrafa/lata/pedra (raio 12 m de ruído). Itens raros.
- **Portas:** abrir devagar (silencioso, arrastando o mouse/dedo) ou de uma vez (barulho). Fechar atrás de si atrasa a criatura.

### Captura (morte) — rápida, marcante, sem gore
1. Ela derruba o jogador de costas (câmera cai, 0,4 s).
2. Peso no peito: câmera presa olhando para cima, o rosto dela desce de cabeça para baixo até 30 cm (1,5 s), uma inspiração molhada longa.
3. A respiração de Marta corta. Tela escurece com o som do coração desacelerando.
4. Tela do caderno com uma linha de Marta ("Não respira, Marta.", "Fica no barro.", "Ela vê a luz.") — **dica contextual de regra**, não "Game Over".
5. Volta ao último checkpoint em ≤ 3 s (sem carregamento visível).

Total: ≈ 4,5 s. Desligável para "captura breve" (1,5 s) em Acessibilidade.

### Checkpoints
- **Automáticos:** início de cada beat, antes de cada perseguição (≤ 60 s de replay em qualquer falha).
- **Oratórios** (salvamento manual diegético): capelinhas de beira de estrada com vela. Acender a vela = salvar. Contrato: **nada acontece perto de um oratório aceso.** Há 6 no mapa.

---

## 7. Acessibilidade e conforto
- Aviso inicial de **conteúdo** (morte de criança mencionada, linchamento, afogamento, paralisia do sono, sons intensos) e **fotossensibilidade** (relâmpagos).
- **Reduzir luzes piscando:** relâmpagos viram fades de 300 ms com intensidade 40%; flicker da lanterna vira "dim".
- Recomendação de **fones de ouvido** (o jogo é jogável sem, com indicador visual opcional de direção de sons importantes — "legendas de som": *[respiração molhada, acima]*).
- Captura breve; head-bob desligável; soft-lock de câmera desligável; FOV ajustável; legendas com tamanho e fundo ajustáveis.
