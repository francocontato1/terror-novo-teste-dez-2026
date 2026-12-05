# VAZANTE — Fichas de Personagens e Direção de Arte

Princípios gerais:
- **Realismo sóbrio.** Nada de "herói de jogo". Gente do interior de Minas e de Belo Horizonte, roupa de verdade, gasta de verdade.
- **Uncanny controlado:** os humanos nunca podem parecer estranhos por defeito técnico. O estranho mora só na criatura, e ali é intencional e medido.
- **Exposição mínima, qualidade máxima:** cada humano aparece pouco e em condições de luz escolhidas (ver tabela no fim). Isso é direção, não desculpa: os modelos passam pelo protocolo de `CHARACTER_REVIEW.md` mesmo assim.
- **Paleta do mundo:** verde-lodo, cinza-cal, ocre de barro, azul-lua dessaturado, o amarelo quente e estreito da lanterna. Cores saturadas são raras e significam algo (as bandeirinhas da Copa, a fita laranja de Lúcia, o vermelho do botão REC do gravador).

---

## 1. Marta Valadares (protagonista, primeira pessoa)

| Campo | Definição |
|---|---|
| Papel | Protagonista jogável. Narradora não confiável. |
| Idade / origem | 39 anos. Nascida em Desterro (1985), vive em Belo Horizonte desde 1994. |
| O que se vê | **Mãos e antebraços** (lanterna, interação, rádio, caderno), reflexo rápido em espelho/vidro, e o corpo inteiro só no epílogo, de longe e de costas. |
| Silhueta | Média (1,66 m), ombros um pouco curvados de quem passa 12 h em pé. |
| Mãos | Unhas curtas, cutículas maltratadas de álcool em gel, pele ressecada nos nós dos dedos, marca clara de aliança no anelar esquerdo (divórcio recente), relógio digital barato de plantão (para contar respiração), elástico de cabelo no pulso. Tom de pele: pardo claro, com veias visíveis no dorso. |
| Roupa | Moletom cinza-chumbo com capuz (algodão, bolinhas de uso nos punhos, punho direito com fio puxado), por baixo a blusa do pijama cirúrgico verde-escuro (ela veio direto do plantão). Calça jeans escura, tênis branco de plantão que vai ficar marrom de lama até o fim do Ato 1. Crachá do hospital no bolso (aparece ao examinar o inventário). |
| Desgaste dinâmico | Lama sobe nas mangas conforme o jogo avança (máscara de sujeira com 3 estados); mãos molhadas (roughness menor) depois da chuva. |
| Paleta | Cinza-chumbo, verde-cirúrgico, branco sujo. |
| O que comunica | Cansaço profissional, competência, alguém que não dorme direito há anos. |
| Itens nas mãos | **Lanterna** de alumínio preta antiga (do pai — gravada "A.V."), **rádio HT** amarelo da concessionária, **caderno** de capa dura vermelho-escuro com elástico, **walkman** prata de Lúcia. |

Animação de mãos (first-person rig próprio, não de corpo inteiro): idle com respiração (subida/descida do antebraço sincronizada ao ciclo respiratório real do sistema de fôlego), tremor fino com medo alto, troca de pilha, bater na lanterna quando ela falha, segurar o fôlego (a mão livre vai à boca), empurrar porta com a palma, examinar objeto.

---

## 2. Lúcia Valadares (irmã)

| Campo | Definição |
|---|---|
| Papel | Motivo da busca; encontrada viva no Ato 3; voz em notas de áudio desde o Ato 1. |
| Idade / origem | 34 anos. Nascida em Desterro (1990), cresceu em BH. |
| Silhueta | 1,62 m, magra, cabelo **cacheado escuro curto** (na altura do queixo) — silhueta diferente da de Marta, legível no escuro. |
| Rosto | Sardas leves nas maçãs, sobrancelha esquerda com uma pequena cicatriz (queda de bicicleta, citada numa nota de voz), lábios rachados de desidratação (três dias lá embaixo), olheiras profundas. |
| Roupa | Jaqueta corta-vento verde-musgo com bolsos (nylon, manchas de lama secas em camadas — três dias), camiseta preta de banda nacional fictícia, calça cargo bege, bota de trilha. Fita laranja de marcação enrolada no pulso. Uma pulseira de fitinha do Bonfim desbotada. |
| Estado no Ato 3 | Deitada de barriga para cima, em paralisia: olhos abertos e úmidos, pupilas dilatadas, respiração curta (blendshape de peito + narinas), lágrima escorrendo para a têmpora. Depois, de pé, mancando, apoiada em Marta. |
| Paleta | Verde-musgo, bege, preto, o laranja da fita. |
| O que comunica | Curiosidade teimosa, coragem que a irmã nunca teve; a "repórter" que não deixa o assunto morrer. |
| Voz | Jovem adulta, rápida, irônica, calor na intimidade. TTS: voz feminina distinta da de Marta (mais aguda, mais velocidade). |

---

## 3. Valdomiro "Miro" Batista (vigia)

| Campo | Definição |
|---|---|
| Papel | Mentor relutante pelo rádio; cúmplice; vítima no Ato 2. |
| Idade / origem | 66 anos, nascido em Desterro, mora em Nova Desterro. |
| Silhueta | 1,72 m, barriga de chope, ombros largos caídos, boné. Reconhecível em contraluz pela aba do boné e pela garrafa térmica. |
| Rosto | Pele morena curtida de sol, rugas fundas na testa e nos cantos dos olhos, barba branca de três dias, bigode grisalho amarelado de cigarro, olhos castanhos com esclera levemente amarelada, nariz largo com capilares. Dentes: um canino com coroa de metal (aparece ao falar). |
| Roupa | Camisa social azul-clara de manga curta da concessionária (logo fictício "Paraúna Energia" bordado), por cima um casaco de nylon azul-marinho surrado, calça de tergal marrom, botina de couro rachada, boné desbotado. Lanterna de cabeça desligada no pescoço. |
| Presença em cena | Guarita (Ato 1): **1 a 3 m**, iluminado pela lâmpada fluorescente amarelada da guarita (luz de baixo para cima do monitor CRT de vigilância desligado + lâmpada de teto). Ato 2: corpo no catre, **olhos abertos**, em penumbra (lanterna do jogador). |
| Idle | Mexe na garrafa térmica, coça a nuca, olha para o escuro da represa e desvia. Nunca encara Marta por muito tempo (culpa). |
| Paleta | Azul-claro desbotado, marrom, cinza. |
| O que comunica | Bondade cansada, medo antigo, vergonha. |
| Voz | Grave, rouca, lenta, sotaque do interior mineiro, pausas longas. No rádio: banda limitada (300–3000 Hz), compressão, estática e *squelch*. |

---

## 4. Ademar Valadares (pai, 1953–2024)

Aparece só em **fotos** (1994: 41 anos, bigode, camisa xadrez, braço forte de marceneiro, segurando Davi bebê) e **voz** (fitas). Na foto de família pendurada na casa da infância, o rosto de Marta criança está riscado com caneta — por ela mesma, aos 9 anos? Por Lúcia? (Não se explica. É um detalhe para o jogador sentir.)

Voz: 71 anos, fraca, catarro, oxigênio chiando por cânula ao fundo, gravador barato (hiss de fita, *wow & flutter*).

---

## 5. Dona Zilá Ferreira da Cruz (em vida)

Aparece em **fotos** (retrato 3x4 de documento, 1980; foto de jornal de julho de 1994, na porta de casa, de braços cruzados) e **voz** (reportagem de rádio).

| Campo | Definição |
|---|---|
| Silhueta | **1,80 m**, muito magra, ombros estreitos, braços longos, mãos grandes. Mancava da perna esquerda. Usava sempre um lenço na cabeça e um terço de contas de lágrima-de-nossa-senhora. |
| Rosto | Pele negra retinta, maçãs altas, olhos fundos e calmos, cabelo branco preso sob o lenço, boca firme. **Um rosto bonito e severo, nunca "assustador".** A foto deve fazer o jogador gostar dela. |
| Roupa | Vestido de chita desbotado, avental, chinelo de couro. À noite, camisola comprida de algodão branco (a mesma que a criatura veste, apodrecida). |

As fotos são renders do modelo humano de Zilá (MPFB2 refinado), tratados como fotografia analógica (grão, viragem, dobras do papel). **Não haverá rosto de pessoa real**.

---

## 6. A CRIATURA — "A Pisadeira de Desterro"

### Conceito em uma frase
**Uma mulher muito alta que morreu procurando ar com o rosto contra o telhado — e cujo corpo nunca desfez essa posição.**

### A ideia central de silhueta: a cabeça virada para trás
Zilá morreu no sótão com a cabeça dobrada para trás, o rosto colado nas telhas, respirando o último bolsão de ar. A criatura **mantém essa posição**:
- **De pé ou de quatro no chão**, a cabeça fica **dobrada para trás sobre as costas**, o rosto virado para o céu, a boca aberta. Uma silhueta de corpo humano *sem cabeça na frente*, com algo pendurado atrás — errado à primeira vista, mesmo como sombra.
- **No teto** (de costas para o forro, barriga para baixo como uma aranha invertida), essa mesma cabeça fica **voltada para baixo — para você**. Ela só "olha direito" quando está em cima. É por isso que ela vive em cima.

Esse único traço anatômico responde à regra "quase humana, mas errada", é motivado pela história e não depende de dentes, gore ou olhos brilhando.

### Anatomia
| Parte | Definição | O que a torna errada |
|---|---|---|
| Altura | 1,80 m de Zilá + **alongamento de ~12%**: torso e úmero mais longos. De pé (raro), ~2,0 m. Esticada no teto, ~2,4 m de ponta a ponta. | O jogador sente, não mede. |
| Braços | Úmero +15%, antebraço +20%. Pontas dos dedos chegam abaixo do joelho de pé. | Comprimento. |
| Cotovelos | Dobram **para trás** quando ela anda no teto (hiperextensão de ~35°). | Articulação. |
| Mãos | Dedos longos e finos (+25%), juntas inchadas, **unhas quebradas e escuras de arranhar as tábuas** (motivo narrativo), pontas dos dedos em carne viva. | Detalhe que conta história. |
| Pernas | Perna esquerda mais curta (a manqueira de Zilá) → passo assimétrico. Pés grandes, dedos agarrando como mãos. | Ritmo de passo irregular reconhecível pelo som. |
| Pescoço | Alongado ~8%, com a pele esticada e pregas na nuca pela dobra permanente. | A dobra. |
| Rosto | **Rosto de Zilá reconhecível** (mesma topologia/proporção do modelo humano), mas: pele acinzentada de afogada com marmoreio venoso, lábios retraídos mostrando gengiva (sem dentes extras, dentes normais de idosa, alguns faltando), **olhos abertos com córnea leitosa e ainda úmidos** (nunca brilhantes, nunca vermelhos). Cílios e sobrancelhas ralos. Boca aberta o tempo todo, mandíbula um pouco baixa demais. | Ser *ela*. O jogador já viu a foto. |
| Pele | Seca e coriácea como couro de barro (fusão com o corpo-seco), mas com áreas ainda molhadas e lodosas (axilas, dobras, cabelo). Manchas de lodo verde-escuro até a "linha da cheia" no corpo. | Duas texturas na mesma pele. |
| Cabelo | Branco, longo (soltou-se do lenço), empapado e embolado com lodo, pendendo para baixo quando ela está no teto — e cobrindo parcialmente o rosto. Cards com alpha test + dithering, nada de halo. | Movimento pendular na física de cabelo. |
| Roupa | Restos da camisola de algodão branco, apodrecida, tingida de verde-lodo até a altura do peito, rasgada, colada ao corpo molhado. O **terço de lágrima-de-nossa-senhora** ainda no pescoço — pende quando ela está no teto e **bate de leve nas tábuas** (som-assinatura). | Humanidade restante. |

### Como se move
- **No teto (modo principal):** de barriga para baixo, membros abertos como aranha, mas com ritmo humano cansado: avança um membro de cada vez, **para**, escuta (cabeça gira devagar 90°+), avança de novo. Nunca contínua. Pausas imprevisíveis de 0,5 a 4 s.
- **No telhado (externo):** de quatro sobre as telhas, devagar, colando o corpo à cumeeira. Telhas estalam e deslizam.
- **Descendo:** pelas paredes, de cabeça para baixo, ou "derramando-se" do alçapão: primeiro o cabelo, depois um braço comprido demais, depois a cabeça.
- **No chão de madeira (perseguição):** de quatro, assimétrica, muito rápida em rajadas curtas (3–4 m), depois para e escuta. Nunca corre de pé.
- **Virar a cabeça:** rotações de 160° com micro-trancos (step interpolation em 3 a 5 quadros), nunca suave.
- **Animações próprias** (feitas no Blender por script + correções procedurais em runtime com IK para mãos/pés colarem nas superfícies): `ceiling_idle`, `ceiling_crawl`, `ceiling_listen`, `ceiling_turn_head`, `roof_crawl`, `wall_descend`, `hatch_pour`, `floor_burst`, `floor_stop_listen`, `pin_player` (captura), `sink_into_earth` (final). Nenhuma animação humana genérica.

### Como soa (o som anuncia antes da imagem)
| Som | Descrição | Uso |
|---|---|---|
| **Respiração de afogamento** | Inspirações longas, molhadas, desesperadas, com borbulho, sem expiração clara. | Assinatura. Indica posição 3D (HRTF). |
| **Contas do terço** | Clique de sementes duras batendo na madeira. | Assinatura secundária, só quando está no teto. |
| **Passo manco** | Dois apoios — um mais pesado — sobre telhas/forro: *tóc… tóc-tóc… tóc*. | Ritmo reconhecível. |
| **Estalos de junta** | Estalos secos (aipo/madeira verde processados) quando gira a cabeça ou dobra o cotovelo. | Close. |
| **Sussurro** | "*Martinha… não dorme*" — a voz de Zilá processada (pitch levemente abaixo, reverb de cômodo pequeno, como dita por dentro do forro). | Raro, máximo 5 vezes no jogo. |
| **Silêncio** | Quando ela caça de verdade, **para de respirar alto**. Os insetos param. | O silêncio é o aviso mais forte. |

### O que a torna perturbadora
1. É **uma pessoa que o jogador aprendeu a respeitar** (foto, voz na rádio) — e é ela.
2. A cabeça para trás: o cérebro procura um rosto e não acha, até que ela está acima de você — e aí acha.
3. Ela não ruge, não grita, não corre de pé. Ela **respira** e **escuta**. O jogador tem que segurar a própria respiração para sobreviver.
4. Os motivos de cada detalhe são descobertos aos poucos (unhas → tábuas pregadas; cabeça → bolsão de ar; terço → benzedeira).

### Clichês proibidos (checklist)
- [x] Sem rosto derretido genérico.
- [x] Sem "slender" (ela não é lisa nem sem rosto; tem rosto humano reconhecível).
- [x] Sem olhos vermelhos ou brilhantes.
- [x] Sem bocarra cheia de dentes, sem mandíbula partida.
- [x] Sem grito de banshee.
- [x] Sem gore gratuito (a captura é peso, ar e rosto — não sangue).

### Exposição planejada
| Momento | Distância | Luz | O que se vê |
|---|---|---|---|
| Fim Ato 1 (torre) | ~40 m | Contraluz de lua | Silhueta completa por ~1,5 s |
| Ato 2 (memória 1994) | 0,5 m | Abajur quente atrás dela | Ombros, cabelo, mãos; rosto cortado pelo enquadramento |
| Ato 2 (perseguição 1) | 3–8 m | Lanterna, de relance | Movimento, braços, cabelo |
| Ato 3 (sótão) | 1–3 m | Relâmpago entre telhas (flashes de 80–150 ms) + lanterna | Corpo inteiro, rosto parcial |
| Clímax (cova) | 0,3 m | Lanterna caída de lado + relâmpagos | Rosto inteiro, por vários segundos |

---

## 7. Orçamento técnico por personagem

| Personagem | Triângulos (LOD0 / LOD1 / LOD2) | Texturas (desktop / mobile) | Ossos | Blendshapes |
|---|---|---|---|---|
| Mãos FP de Marta | 18k / — / — | 2K / 1K (albedo, normal, ORM, SSS mask) | 2×(braço + 15 dedos) | — |
| Lúcia | 40k / 15k / 5k | 4K corpo-rosto / 2K | 65 (MPFB "game engine") | piscar ×2, respirar, boca aberta, chorar (sobrancelha) |
| Miro | 40k / 15k / 5k | 4K / 2K | 65 | piscar, falar (visemas A/E/O/M/F), respirar |
| Zilá (fotos) | render offline (alto poli) | — | — | — |
| Criatura | 55k / 20k / 6k | 4K pele + 2K roupa/cabelo / 2K + 1K | 80 (rig próprio: cotovelos invertíveis, pescoço com 4 vértebras, IK de 4 membros) | boca, olhos (pálpebras), respiração de peito, narinas |

Materiais de pele: `MeshPhysicalMaterial`/nó TSL com *sheen* sutil, *subsurface* aproximado (wrap lighting + mapa de espessura), normal de detalhe de poros em tile (2ª UV), especular de umidade em lábios/olhos. Olhos: esfera de córnea separada com transmissão/IOR 1.376, menisco lacrimal (mesh fina com roughness ~0.05), oclusão de canto (mesh de sombra com alpha).
