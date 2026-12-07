# Personagens — créditos e licenças

Os arquivos `public/models/creature.glb`, `lucia.glb`, `miro.glb`, `hands.glb` e `zila_photo.webp` são gerados
pelos scripts de `tools/chars/` (veja `tools/chars/README.md`). A modelagem é procedural e foi feita neste repositório:
proporções, poses, lenço, terço, cabelo em cascas e cards, catre, lanterna, texturas pintadas, retopologia e redução,
e o meio-tom de jornal. Por cima disso entram apenas os ativos de terceiros listados abaixo, **todos CC0**.

Não há escaneamento de pessoas reais, Mixamo nem nada com licença NC ou desconhecida. Os rostos são malhas paramétricas
do MakeHuman/MPFB2 ajustadas por *targets*. Nenhum rosto vem de uma pessoa real.

## Ferramentas (usadas fora do jogo; nenhum código delas vai para o build)

| ferramenta | versão | autor | licença | uso |
|---|---|---|---|---|
| Blender | 4.5.9 LTS (blender.org) | Blender Foundation | GPL-2.0-or-later | modelagem, bake, render de revisão, export glTF |
| MPFB2 (extensão do Blender) | 2.0.18 (extensions.blender.org / static.makehumancommunity.org) | MakeHuman Community (Joel Palmius et al.) | código GPL-3.0; ativos de sistema CC0 | gera o corpo base, o esqueleto `game_engine` e encaixa as roupas |
| glTF-Transform CLI | 4.5.1 (npm `@gltf-transform/cli`) | Don McCurdy | MIT | compressão meshopt + texturas WebP |
| Python, NumPy, Pillow | — | — | PSF / BSD / HPND | `tools/chars/textex.py`, `halftone.py` |

A saída de uma ferramenta GPL (os arquivos .glb/.webp) não herda a GPL. Os únicos conteúdos de terceiros dentro dos
arquivos são os ativos CC0 abaixo.

## Ativos MakeHuman / MPFB2 (todos CC0 1.0)

Fonte: pacotes oficiais em `static.makehumancommunity.org/mpfb/assetpacks` (sufixo `_cc0`). Cada pacote está marcado
como CC0 na página do pacote e no cabeçalho do próprio arquivo (`# license CC0`, ou "This asset was explicitly released
as CC0 in september 2020" nos ativos de sistema).

| ativo | pacote | autor | licença | usado em |
|---|---|---|---|---|
| malha base + targets (fenótipo, rosto, `mouth-open`, `stomach-pregnant`…) | makehuman_system_assets_cc0 | MakeHuman team | CC0 | todos |
| esqueleto `game_engine` | makehuman_system_assets_cc0 | MakeHuman team | CC0 | todos |
| olhos `high-poly` + textura `brown_eye` | makehuman_system_assets_cc0 | MakeHuman team | CC0 | criatura, Lúcia, Miro, foto |
| dentes `teeth_base` | makehuman_system_assets_cc0 | MakeHuman team | CC0 | criatura, Lúcia, Miro, foto |
| sobrancelhas `eyebrow001`, `eyebrow010` | makehuman_system_assets_cc0 | MakeHuman team | CC0 | Miro / criatura, Lúcia, foto |
| cílios `eyelashes01`, `eyelashes02` | makehuman_system_assets_cc0 | MakeHuman team | CC0 | Miro / criatura, Lúcia, foto |
| pele `old_african_female` (old_darkskinned_female_diffuse) | makehuman_system_assets_cc0 | MakeHuman team | CC0 | criatura, foto (Zilá) |
| pele `old_caucasian_male` + `middleage_african_male` (misturadas) | makehuman_system_assets_cc0 | MakeHuman team | CC0 | Miro |
| pele `middleage_caucasian_female` + `middleage_african_female` (misturadas) | makehuman_system_assets_cc0 | MakeHuman team | CC0 | mãos |
| pele `young_african_female` | makehuman_system_assets_cc0 | MakeHuman team | CC0 | Lúcia (mistura) |
| pele `toigo_light_skin_female_freckles` | skins01_cc0 | MargaretToigo | CC0 | Lúcia (mistura) |
| roupa `male_casualsuit05` (paletó + camisa + calça, recolorida) | makehuman_system_assets_cc0 | MakeHuman team | CC0 | Lúcia |
| roupa `toigo_shift_dress` (vira camisola podre / vestido de chita) | dress01_cc0 | MRT (Margaret Toigo) | CC0 | criatura, foto |
| roupa `namuhekam_male_polo_shirt` (recolorida) | shirts01_cc0 | Namuhekam | CC0 | Miro |
| roupa `toigo_wool_pants` | pants01_cc0 | MRT (Margaret Toigo) | CC0 | Miro |
| calçado `toigo_ankle_boots_female`, `toigo_ankle_boots_male` | shoes01_cc0 | MRT (Margaret Toigo) | CC0 | Lúcia, Miro |
| unhas `mindfront_nails_03_long` (escurecidas e quebradas) | bodyparts04_cc0 | Mindfront | CC0 | criatura |
| unhas `mindfront_nails_01_short` | bodyparts04_cc0 | Mindfront | CC0 | mãos |

Nenhum pacote CC-BY foi usado (todos os zips baixados têm sufixo `_cc0`). Os pacotes `skins02`, `hair01`, `hats01`, `eyebrows01`, `eyelashes01` e `hands01` também foram baixados para avaliação.
Nenhum ativo deles entrou nos arquivos finais.
Também foi evitada a pele `callharvey…`, porque o cabeçalho dela tem texto AGPL.

## Animação

| ativo | fonte | autor | licença | uso |
|---|---|---|---|---|
| Universal Animation Library (Standard): `Idle_Loop`, `Walk_Loop`, `Jog_Fwd_Loop` | opengameart.org/content/universal-animation-library | Quaternius | CC0 1.0 (`License.txt` do pacote) | retargeting para `idle`, `walk`, `run` de `lucia.glb` |
| Universal Animation Library 2 (Standard) | opengameart.org/content/universal-animation-library-2 | Quaternius | CC0 1.0 | baixada e mapeada (`retarget.py`), não usada nos clipes finais |

Os clipes `sit_ground` e `lie_back` de Lúcia, as poses da criatura (`stand_fold`, `ceiling`, `roof`, `floor`,
`bridge`), a pose de cadáver de Miro e a pegada da lanterna são keyframes procedurais deste repositório.

## Texturas

Todas as texturas são derivadas das texturas CC0 listadas acima (recoloração, mistura, máscaras, pintura procedural
em nós do Blender, bake) ou são inteiramente procedurais: tecido podre, lama, cabelo em clumps, cachos, chita,
lona do catre, alumínio. Nenhuma textura de Poly Haven ou ambientCG entrou nos personagens.

## Foto de jornal (`zila_photo.webp`)

É um render do modelo MPFB2 de Zilá, com a mesma identidade da criatura (`tools/chars/zila_common.py`) e com idade,
peso e pele ajustados para 1994. A pose, o lenço, o terço, o vestido de chita e a porta também são renderizados.
O meio-tom de jornal com fotocópia é feito por `tools/chars/halftone.py`. Nenhuma foto real foi usada.
