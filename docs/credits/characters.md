# Personagens — créditos e licenças

Os arquivos `public/models/creature.glb`, `lucia.glb`, `miro.glb`, `miro_seated.glb`, `hands.glb` e `zila_photo.webp` são gerados
pelos scripts de `tools/chars/` (veja `tools/chars/README.md`). A modelagem é procedural e foi feita neste repositório:
proporções, poses, lenço, terço, cabelo em cascas e cards, boné do Miro, catre, texturas pintadas, retopologia e redução,
e o meio-tom de jornal. Por cima disso entram apenas os ativos de terceiros listados abaixo, **todos CC0**.

Não há escaneamento de pessoas reais, Mixamo nem nada com licença NC ou desconhecida. Os rostos são malhas paramétricas
do MakeHuman/MPFB2 ajustadas por *targets*. Nenhum rosto vem de uma pessoa real.

## Ferramentas (usadas fora do jogo; nenhum código delas vai para o build)

| ferramenta | versão | autor | licença | uso |
|---|---|---|---|---|
| Blender | 4.5.9 LTS (blender.org) | Blender Foundation | GPL-2.0-or-later | modelagem, bake, render de revisão, export glTF |
| MPFB2 (extensão do Blender) | 2.0.18 (extensions.blender.org / static.makehumancommunity.org) | MakeHuman Community (Joel Palmius et al.) | código GPL-3.0; ativos de sistema CC0 | gera o corpo base, o esqueleto `game_engine` e encaixa as roupas |
| glTF-Transform CLI | 4.5.1 (npm `@gltf-transform/cli`) | Don McCurdy | MIT | compressão meshopt + texturas WebP |
| Python, NumPy, Pillow | 3.13 / 2.5 / 13.0 | PSF / NumPy devs / Pillow devs | PSF-2.0 / BSD-3-Clause / MIT-CMU (HPND) | `tools/chars/textex.py`, `halftone.py` |
| Playwright + Chromium headless | (dependência de QA do repositório) | Microsoft / Chromium authors | Apache-2.0 / BSD-3-Clause | capturas de QA no jogo (`tools/qa/chars.mjs`); não vai para o build |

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
| pele `old_caucasian_male` + `middleage_african_male` (misturadas) | makehuman_system_assets_cc0 | MakeHuman team | CC0 | Miro (corpo e sentado) |
| pele `middleage_caucasian_female` + `middleage_african_female` (misturadas) | makehuman_system_assets_cc0 | MakeHuman team | CC0 | mãos |
| pele `young_african_female` | makehuman_system_assets_cc0 | MakeHuman team | CC0 | Lúcia (mistura) |
| pele `toigo_light_skin_female_freckles` | skins01_cc0 | MargaretToigo | CC0 | Lúcia (mistura) |
| roupa `male_casualsuit05` (paletó + camisa + calça, recolorida) | makehuman_system_assets_cc0 | MakeHuman team | CC0 | Lúcia |
| roupa `toigo_shift_dress` (vira camisola podre / vestido de chita) | dress01_cc0 | MRT (Margaret Toigo) | CC0 | criatura, foto |
| roupa `namuhekam_male_polo_shirt` (recolorida) | shirts01_cc0 | Namuhekam | CC0 | Miro (corpo e sentado) |
| roupa `toigo_wool_pants` (recolorida, marrom escuro) | pants01_cc0 | MRT (Margaret Toigo) | CC0 | Miro (corpo e sentado) |
| calçado `toigo_ankle_boots_female`, `toigo_ankle_boots_male` | shoes01_cc0 | MRT (Margaret Toigo) | CC0 | Lúcia, Miro |
| unhas `mindfront_nails_03_long` (escurecidas e quebradas) | bodyparts04_cc0 | Mindfront | CC0 | criatura |
| unhas `mindfront_nails_01_short` | bodyparts04_cc0 | Mindfront | CC0 | mãos |

Nenhum pacote CC-BY foi usado (todos os zips baixados têm sufixo `_cc0`). Os pacotes `skins02`, `hair01`, `hats01`, `eyebrows01`, `eyelashes01` e `hands01` também foram baixados para avaliação.
Nenhum ativo deles entrou nos arquivos finais.
Também foi evitada a pele `callharvey…`, porque o cabeçalho dela tem texto AGPL. Pelo mesmo motivo o boné do Miro **não** usa
`jujube_newsboy_cap` nem `grinsegold_uncle_joshis_hat` (cabeçalho `# license AGPL3`, apesar de virem num pacote `_cc0`):
o boné é uma casca + aba gerada por `build_miro.py` (procedural, deste repositório).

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

## O que é gerado proceduralmente (deste repositório, mesma licença do projeto)

- Todas as **poses**: as cinco posturas da criatura, `sit_ground` e `lie_back` de Lúcia, o cadáver do Miro, o Miro sentado
  (`miro_seated.glb`) e a pegada da lanterna. No jogo, a respiração e os giros de cabeça do Miro sentado e todo o movimento
  da criatura (IK) são calculados em `src/game/actors.ts` / `creature.ts`.
- **Geometria própria:** lenço podre, terço de sementes, cabelo em cards (criatura) e em casca + cachos (Lúcia, Miro),
  boné do Miro, catre, fita laranja, fitinha do Bonfim, relógio e elástico de cabelo das mãos.
- **Texturas:** graduação de pele (palidez de afogada, marmoreio, olheiras, barba por fazer, cicatriz), lama/lodo, tecido
  podre, camisola de chita, recolorações dos tecidos CC0, cabelo (`textex.py hair2/curly`), meio-tom de jornal.
- Nenhum asset CC-BY entrou nos personagens, então não há atribuição obrigatória; os autores CC0 estão creditados acima por cortesia.

## Versões

Blender 4.5.9 LTS (linux-x64, blender.org), MPFB 2.0.18 (`mpfb-2.0.18.zip`), pacotes de ativos MPFB baixados de
`static.makehumancommunity.org/mpfb/assetpacks` (sufixo `_cc0`), Quaternius Universal Animation Library (Standard),
glTF-Transform CLI 4.5.1. Revisão e correções descritas em `docs/CHARACTER_REVIEW.md`.
