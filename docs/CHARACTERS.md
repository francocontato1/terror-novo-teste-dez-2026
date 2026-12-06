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
| Roupa | Moletom cinza-chumbo com capuz (algodão, bolinhas de uso nos punhos, punho direito com fio puxado), por baixo a blusa do pijama cirúrgico verde-escuro (ela largou o plantão logo no começo, às 19h, quando o Miro ligou). Calça do pijama cirúrgico verde-escuro (algodão fino, vai encharcar e respingar de lama), tênis branco de plantão que vai ficar marrom de lama até o fim do Ato 1. Crachá do hospital no bolso (aparece ao examinar o inventário). |
| Desgaste dinâmico | Lama sobe nas mangas conforme o jogo avança (máscara de sujeira com 3 estados); mãos molhadas (roughness menor) depois da chuva. A partir do oratório de pedra (Ato 3, 44–48), Marta deu o moletom a Lúcia: antebraços nus, só a blusa do pijama cirúrgico (manga curta), pele molhada de chuva e barro até o fim — variante prevista no rig das mãos em primeira pessoa. |
| Paleta | Cinza-chumbo, verde-cirúrgico, branco sujo. |
| O que comunica | Cansaço profissional, competência, alguém que não dorme direito há anos. |
| Voz | Média-grave, contida, dicção de plantão, quase sem melodia. Com medo, frases no imperativo e respiração audível entre as palavras. Pouca fala: o jogador ouve mais a respiração dela do que a voz. TTS: voz feminina adulta, distinta da de Lúcia (mais grave e lenta). |
| Itens nas mãos | **Lanterna** de alumínio preta antiga (do pai — gravada "A.V."), **rádio HT** amarelo da concessionária, **caderno** de capa dura vermelho-escuro com elástico, **walkman** prata de Lúcia (a partir do Ato 2), **celular** (prólogo). |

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
| Cabelo | Cachos curtos e escuros: o caso mais difícil de cabelo em tempo real. Cards em camadas (base densa + cachos soltos), alpha-to-coverage com dithering, sombra de contato no couro cabeludo. Nada de halo claro na borda. Fallback: capuz da jaqueta levantado no Ato 3 (diegético: chuva). |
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

| Campo | Definição |
|---|---|
| Papel | A culpa da geração anterior. Fala só pelas fitas. |
| Idade / origem | 41 anos em 1994 (fotos); 71 ao morrer, em agosto de 2024. Nascido em Desterro. Capataz da obra da usina e marceneiro. |
| O que se vê | Fotos no mural de Lúcia (cópias): 1994, de pé na porta de casa com Davi no colo, Marta e Lúcia ao lado. |
| Silhueta | Atarracado, braços fortes de marceneiro, bigode grosso. |
| Roupa (foto) | Camisa xadrez de flanela com as mangas dobradas, calça de brim com pó de serragem, cinto de couro gasto. |
| Paleta | Xadrez vermelho-terra, brim azul desbotado, marrom. |
| O que comunica | Um homem bom que fez uma coisa monstruosa porque queria que a morte do filho tivesse um culpado. |
| Voz | 71 anos, fraca, catarro, oxigênio chiando por cânula ao fundo, gravador barato (hiss de fita, *wow & flutter*). |

---

## 5. Dona Zilá Ferreira da Cruz (em vida)

| Campo | Definição |
|---|---|
| Papel | A vítima. A pessoa por trás da criatura. |
| Idade / origem | 68 anos em 1994. Nascida em Desterro (1926). Viúva, benzedeira; perdeu o filho João Batista em 1971. |
| O que se vê | Recorte de jornal de julho de 1994 (cópia no mural): na porta de casa, braços cruzados, olhando a câmera. Retrato 3x4 de documento (1980) na carta do padre (S2). |
| Silhueta | **1,80 m**, muito magra, ombros estreitos, braços longos, mãos grandes. Mancava da perna esquerda. Sempre um lenço na cabeça e um terço de contas de lágrima-de-nossa-senhora. |
| Rosto | Pele negra retinta, maçãs altas, olhos fundos e calmos, cabelo branco preso sob o lenço, boca firme. **Um rosto bonito e severo, nunca "assustador".** A foto deve fazer o jogador gostar dela. |
| Roupa | Vestido de chita desbotado (ocre e azul), avental de algodão, chinelo de couro. À noite, camisola comprida de algodão (a mesma que a criatura veste, apodrecida). |
| Paleta | Chita ocre e azul desbotado, branco da camisola, preto do lenço. |
| O que comunica | Dignidade, fé prática, solidão. Alguém que não pede licença e não pede desculpa. |
| Voz | Firme, mineira, grave para mulher, ritmo lento e certo. Na reportagem: AM de 1994 (banda estreita, ruído, compressão de rádio). |

As fotos são renders do modelo humano de Zilá (MPFB2 refinado), tratados como fotografia analógica fotocopiada (grão, viragem, toner). **Nenhum rosto de pessoa real.**

---

## 6. A CRIATURA — "A Pisadeira de Desterro"

### Conceito em uma frase
**Uma mulher muito alta que morreu procurando ar com o rosto contra o telhado — e cujo corpo nunca desfez essa posição.**

### A ideia central de silhueta: a cabeça dobrada para trás
Zilá morreu no sótão com a cabeça dobrada para trás, o rosto colado nas telhas, respirando o último bolsão de ar. A criatura **nunca desfez essa dobra**: a cabeça fica permanentemente caída sobre as costas, **de cabeça para baixo, com o rosto voltado para trás.** Disso decorre tudo:

| Postura | Corpo | Para onde o rosto aponta | Consequência |
|---|---|---|---|
| **No teto** (modo principal, interiores) | Peito e barriga colados ao forro, mãos e pés agarrando as tábuas | **Para baixo — para você** | Ela só "olha direito" quando está em cima. É por isso que ela vive em cima. |
| **No telhado** (exteriores) | De quatro sobre as telhas, peito para baixo | Para o céu | Para olhar alguma coisa, ela **se vira de costas para ela** e arqueia o tronco: o rosto invertido aparece por cima dos próprios ombros. *Ela olha de costas.* |
| **No assoalho** (perseguição) | De quatro, peito para baixo | Para o teto | Embaixo, ela é cega: segue o som (regra 3). |
| **Captura / clímax** | Ajoelhada sobre o peito da vítima, **de costas para o rosto dela**, arqueando o tronco para trás (ponte) | A cabeça desce, invertida, até o rosto da vítima | Primeiro chega o cabelo; o rosto só no clímax. |

Silhueta: um corpo humano comprido **sem cabeça na frente**, com uma corcova errada nas costas — e, quando ela olha, um rosto pálido de cabeça para baixo saindo de trás dos ombros. Reconhecível como sombra, motivado pela história, sem depender de dentes, gore ou olhos brilhando.

**Validação antes da modelagem (Etapa 5):** blockout do rig com as quatro posturas acima e render de silhueta preta sobre fundo claro em cada uma; teste de leitura a 35 m numa tela de 360 px.

### Anatomia
| Parte | Definição | O que a torna errada |
|---|---|---|
| Altura | 1,80 m de Zilá + **alongamento de ~12%**: torso e úmero mais longos. De pé (raro), ~2,0 m. Esticada no teto, ~2,4 m de ponta a ponta. | O jogador sente, não mede. |
| Braços | Úmero +15%, antebraço +20%. Pontas dos dedos chegam abaixo do joelho de pé. | Comprimento. |
| Cotovelos e joelhos | Hiperextensão de ~35° **na descida pela parede** (de cabeça para baixo) e na pose de ponte da captura. No teto, articulações normais, mas com amplitude grande demais. | Articulação. |
| Mãos | Dedos longos e finos (+25%), juntas inchadas, **unhas quebradas e escuras de arranhar as tábuas** (motivo narrativo), pontas dos dedos em carne viva. | Detalhe que conta história. |
| Pernas | Perna esquerda mais curta (a manqueira de Zilá) → passo assimétrico. Pés grandes, dedos agarrando como mãos. | Ritmo de passo irregular reconhecível pelo som. |
| Pescoço | Alongado ~8%, com a pele esticada e pregas na nuca pela dobra permanente. | A dobra. |
| Rosto | **Rosto de Zilá reconhecível** (mesma topologia/proporção do modelo humano), mas: pele acinzentada de afogada com marmoreio venoso, lábios retraídos mostrando gengiva (sem dentes extras, dentes normais de idosa, alguns faltando), **olhos abertos com córnea leitosa e ainda úmidos** (nunca brilhantes, nunca vermelhos). Cílios e sobrancelhas ralos. Boca aberta o tempo todo, mandíbula um pouco baixa demais. | Ser *ela*. O jogador já viu a foto. |
| Pele | Seca e coriácea como couro de barro (fusão com o corpo-seco), mas com áreas ainda molhadas e lodosas (axilas, dobras, cabelo). Manchas de lodo verde-escuro até a "linha da cheia" no corpo. | Duas texturas na mesma pele. |
| Cabelo | Branco, longo, empapado e embolado com lodo; **metade ainda presa pelo lenço preto apodrecido**, metade solta, pendendo quando ela está no teto e cobrindo o rosto. Cards com alpha test + dithering, nada de halo. | Movimento pendular; o lenço quebra a leitura "cabelo de fantasma japonês". |
| Roupa | Restos da camisola de algodão, apodrecida, **tingida de verde-lodo e ocre de barro quase inteira** (o branco só sobrevive em retalhos), rasgada, colada ao corpo molhado. O **terço de lágrima-de-nossa-senhora** ainda no pescoço — pende quando ela está no teto e **bate de leve nas tábuas** (som-assinatura). | Humanidade restante. |

### Como se move
- **No teto (modo principal):** peito colado ao forro, membros abertos, mas com ritmo humano cansado e **manco**: avança um membro de cada vez, **para**, escuta (cabeça gira devagar 90°+), avança de novo. Nunca contínua. Pausas imprevisíveis de 0,5 a 4 s.
- **No telhado (externo):** de quatro sobre as telhas, devagar, colando o corpo à cumeeira. Telhas estalam e deslizam. Para olhar, vira de costas e arqueia.
- **Entre construções:** pelos postes e pela fiação (pendurada pelas mãos, o corpo balançando), pelas cercas de mourão, pelos galhos de árvores mortas encostadas nas casas.
- **Descendo:** pelas paredes, de cabeça para baixo, ou "derramando-se" do alçapão: primeiro o cabelo, depois um braço comprido demais, depois a cabeça.
- **No chão de madeira (perseguição):** de quatro, assimétrica, muito rápida em rajadas curtas (3–4 m), depois para e escuta. Nunca corre de pé.
- **Virar a cabeça:** rotações de 160° com micro-trancos (step interpolation em 3 a 5 quadros), nunca suave.
- **Animações próprias** (feitas no Blender por script + correções procedurais em runtime com IK para mãos/pés colarem nas superfícies): `ceiling_idle`, `ceiling_crawl`, `ceiling_listen`, `ceiling_turn_head`, `roof_crawl`, `roof_look_back` (virar de costas e arquear), `wire_hang_traverse`, `wall_descend`, `hatch_pour`, `floor_burst`, `floor_stop_listen`, `pin_player` (captura), `sink_into_earth` (final). Nenhuma animação humana genérica.

### Como soa (o som anuncia antes da imagem)
| Som | Descrição | Uso |
|---|---|---|
| **Respiração de afogamento** | Inspirações longas, molhadas, desesperadas, com borbulho, sem expiração clara. | Assinatura. Indica posição 3D (HRTF). |
| **Contas do terço** | Clique de sementes duras batendo na madeira. | Assinatura secundária, só quando está no teto. |
| **Passo manco** | Dois apoios — um mais pesado — sobre telhas/forro: *tóc… tóc-tóc… tóc*. | Ritmo reconhecível. |
| **Estalos de junta** | Estalos secos (aipo/madeira verde processados) quando gira a cabeça ou dobra o cotovelo. | Close. |
| **Sussurro** | "*Martinha… não dorme*" — a voz de Zilá processada (pitch levemente abaixo, reverb de cômodo pequeno, como dita por dentro do forro). Sempre **de cima**. | 3 vezes no jogo + o "*Agora dorme*" do epílogo (SCARE E11). |
| **Silêncio** | Um instante antes do perigo (antes de decidir descer, ou no fim da janela da Busca), ela **prende a respiração por ~1 s**. Os insetos param. Na Espreita e na Busca, a respiração dela continua audível: é ela que marca a janela de perigo (SCARE §6.4). | O silêncio súbito é o aviso mais forte. |

### O que a torna perturbadora
1. É **uma pessoa que o jogador aprendeu a respeitar** (foto, voz na rádio) — e é ela.
2. A cabeça para trás: o cérebro procura um rosto e não acha — até que ela está acima de você, ou de costas para você, e aí acha, de cabeça para baixo.
3. Ela não ruge, não grita, não corre de pé. Ela **respira** e **escuta**. O jogador tem que segurar a própria respiração para sobreviver.
4. Os motivos de cada detalhe são descobertos aos poucos (unhas → tábuas pregadas; cabeça → bolsão de ar; terço → benzedeira).

### Clichês proibidos (checklist)
- [x] Sem rosto derretido genérico.
- [x] Sem "slender" (ela não é lisa nem sem rosto; tem rosto humano reconhecível).
- [x] Sem olhos vermelhos ou brilhantes.
- [x] Sem bocarra cheia de dentes, sem mandíbula partida.
- [x] Sem grito de banshee.
- [x] Sem gore gratuito (a captura é peso, ar e cabelo — não sangue).
- [x] **Sem arquétipo J-horror** (Sadako/Kayako: mulher pálida de camisola branca, cabelo preto molhado cobrindo o rosto, *spider-walk*). Diferenças deliberadas: pele negra acinzentada de afogada, cabelo **branco** meio preso pelo lenço, camisola dominada por lodo e barro, andar **manco e cansado** (nunca rápido e fluido no teto), e a leitura principal da silhueta é a **cabeça dobrada para trás**, não o cabelo.

### Paleta
Cinza-azulado de pele afogada, verde-lodo, ocre de barro, preto do lenço, retalhos de branco sujo, o marrom-avermelhado das contas do terço. **Nenhuma cor saturada.** Sob a lanterna, a pele molhada brilha; seca, parece barro rachado.

### Exposição planejada
| Momento | Distância | Luz | O que se vê |
|---|---|---|---|
| Fim Ato 1 (torre) | 35 m | Contraluz do luar refletido no barro molhado | Silhueta completa por 1,5–3 s; se olhar para a luz, o borrão pálido do rosto invertido por cima dos ombros (ilegível a essa distância) |
| Ato 2 (E2, depois do Susto 1) | 10–20 m | Lua | Algo pendurado na fiação, balançando; de relance |
| Ato 2 (memória 1994) | 0,5 m | Abajur quente atrás dela | Ombros, cabelo, um braço longo demais; corte antes da cabeça |
| Ato 2 (Susto 3, trinco) | 1,5 m | Lanterna | Dedos de unha escura; depois cabelo pendendo do forro e a boca aberta atrás dele — **rosto coberto** |
| Ato 2 (perseguição 1) | 3–8 m | Lanterna, de relance | Movimento manco, braços, cabelo |
| Capturas | 0,3 m | Escuro | Cabelo caindo sobre a câmera; respiração — **sem rosto** |
| Ato 3 (sótão) | 0,6–3 m | Relâmpago entre telhas (80–150 ms) + lanterna | Braço sobre o peito de Lúcia; corpo inteiro em recorte; rosto como borrão escuro |
| Clímax (cova) | 0,3 m | Lanterna caída de lado + relâmpagos | **Rosto inteiro, pela primeira vez**, por vários segundos |

---

## 7. Orçamento técnico por personagem

| Personagem | Triângulos (LOD0 / LOD1 / LOD2) | Texturas (desktop / mobile) | Ossos | Blendshapes |
|---|---|---|---|---|
| Mãos FP de Marta | 18k / — / — | 2K / 1K (albedo, normal, ORM, SSS mask) | 2×(braço + 15 dedos) | — |
| Lúcia | 40k / 15k / 5k | 4K corpo-rosto / 2K | 65 (MPFB "game engine") | piscar ×2, respirar, boca aberta, chorar (sobrancelha) |
| Miro | 40k / 15k / 5k | 4K / 2K | 65 | piscar, falar (visemas A/E/O/M/F), respirar |
| Zilá (fotos) | render offline (alto poli) | — | — | — |
| Criatura | 55k / 20k / 6k | 4K pele + 2K roupa/cabelo / 2K + 1K | 80 (rig próprio: cotovelos invertíveis, pescoço com 4 vértebras, IK de 4 membros) | boca, olhos (pálpebras), respiração de peito, narinas |

**Cabelo humano:** cards em camadas com alpha-to-coverage/dithering, sem halo (atenção especial aos cachos curtos de Lúcia e ao cabelo branco molhado da criatura). **Roupas:** dobras esculpidas e assadas em normal map, rugas de tensão nas articulações, sujeira por máscara (lama, lodo, umidade) com estados.

Materiais de pele: `MeshPhysicalMaterial`/nó TSL com *sheen* sutil, *subsurface* aproximado (wrap lighting + mapa de espessura), normal de detalhe de poros em tile (2ª UV), especular de umidade em lábios/olhos. Olhos: esfera de córnea separada com transmissão/IOR 1.376, menisco lacrimal (mesh fina com roughness ~0.05), oclusão de canto (mesh de sombra com alpha).
