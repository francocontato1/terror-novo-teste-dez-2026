# tools/chars — VAZANTE character pipeline

These scripts are reproducible and run in headless Blender. They build every character asset in `public/models/`
from free, license-clean sources. Sources and licences are listed in `docs/credits/characters.md`, and the visual
review protocol and scores are in `docs/CHARACTER_REVIEW.md`.

| output | script | budget (task) | content |
|---|---|---|---|
| `creature.glb` + `creature.rig.json` | `build_creature.py` (+ `creature_poses.py`, `zila_common.py`) | body+clothes ≤12k, hair ≤6k tris, ≤3 MB | Zilá's creature: 1.86 m, permanent neck/head fold, rotten nightgown, rotten black scarf, seed rosary, wet white hair cards, long dark nails, left leg shorter. Actions `stand_fold` (default), `ceiling`, `roof`, `floor`, `bridge`. |
| `lucia.glb` + `lucia.rig.json` | `build_lucia.py` (+ `retarget.py`) | ≤15k tris, ≤3 MB | Lúcia, 39 y: clips `idle`, `walk`, `run` (UAL1 CC0, retargeted), plus `sit_ground` and `lie_back` (procedural). |
| `miro.glb` + `miro.rig.json` | `build_miro.py` | ≤10k tris, ≤2 MB | Miro's corpse: the bind pose is the corpse pose (eyes open, hand on chest). Also has a static `cot` node. |
| `miro_seated.glb` + `miro_seated.rig.json` | `VZ_MIRO=seated build_miro.py` | ≤10k tris, ≤2 MB | Miro alive (Act 1): the bind pose is seated on the guard-hut chair (seat top 0.47 m), head down and turned away, faded navy cap. The game adds breathing and slow head turns. |
| `hands.glb` + `hands.rig.json` | `build_hands.py` | ≤6k tris, ≤1 MB | First-person arms. Nodes `arms_sweater` and `arms_bare`; the right hand grips a Ø38 mm flashlight. The socket empty is pruned by the compressor, so `hands.rig.json` carries `grip_cam`/`beam_cam` (camera space) and the game fits them onto its own flashlight. The game shows only the right hand. |
| `zila_photo.webp` | `build_zila_photo.py` + `halftone.py` | 512×640 | Halftone newspaper clipping from July 1994 showing Zilá alive. |

## Requirements

* Blender 4.5 LTS. Use the official linux-x64 tarball and set `BL=/path/to/blender`.
* MPFB 2.0.x extension: `blender --command extension install-file -r user_default mpfb-2.0.18.zip`.
* The MPFB asset packs with the `_cc0` suffix only, extracted into MPFB's user data dir
  (`~/.config/blender/4.5/extensions/.user/user_default/mpfb/data`). The packs used are `makehuman_system_assets`,
  `skins01`, `dress01`, `shirts01`, `pants01`, `shoes01` and `bodyparts04`.
* Quaternius Universal Animation Library (Standard, CC0) from OpenGameArt. Extract it so that
  `$VZ_DL/dl-chars-ual/ual1/Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb` exists,
  or point `VZ_UAL1` at that .glb directly.
* System `python3` with NumPy and Pillow. Texture work is done in `textex.py`, which Blender calls as
  `python3 -I textex.py <job> …`.
* `gltf-transform` CLI 4.x (`npm i @gltf-transform/cli`). Point `GLTF_TRANSFORM` at the binary if it is not on PATH.

**Run one Blender process at a time.** The builds take 1.5–3 GB of RAM.

## Build

Run build scripts *without* `--factory-startup`, because they need the MPFB extension. Run render scripts *with* it.

```bash
cd tools/chars
$BL -b -P build_creature.py                  # VZ_FROM=2|3|4 resumes from .build/creature_stage<N-1>.blend
$BL -b -P build_lucia.py                     # VZ_FROM=2|3 likewise
$BL -b -P build_miro.py
VZ_MIRO=seated $BL -b -P build_miro.py      # miro_seated (alive, Act 1)
$BL -b -P build_hands.py
$BL -b -P build_zila_photo.py                # writes public/models/zila_photo.webp directly (VZ_SAMPLES=64)

# compress the raw exports into public/models (meshopt geometry + WebP textures; no simplify/join/flatten)
./compress.sh .build/creature_raw.glb ../../public/models/creature.glb 1024
./compress.sh .build/lucia_raw.glb    ../../public/models/lucia.glb 1024
./compress.sh .build/miro_raw.glb     ../../public/models/miro.glb 1024
./compress.sh .build/miro_seated_raw.glb ../../public/models/miro_seated.glb 1024
./compress.sh .build/hands_raw.glb    ../../public/models/hands.glb 1024
```

Intermediate files go to `.build/` (git-ignored; override with `VZ_BUILD`). That includes the `.blend` stages,
`*_raw.glb`, baked textures and `<name>_views.json` (camera targets for the review renders).

## Review renders (docs/img/review/)

Render the `*_raw.glb` files. Blender's importer cannot read meshopt.

```bash
$BL -b --factory-startup -P render_review.py -- .build/creature_raw.glb creature .build/creature_views.json stand_fold 1 32
$BL -b --factory-startup -P render_review.py -- .build/lucia_raw.glb lucia .build/lucia_views.json idle 1 32
$BL -b --factory-startup -P render_review.py -- .build/miro_raw.glb miro .build/miro_views.json - 1 32
$BL -b --factory-startup -P render_review.py -- .build/miro_seated_raw.glb miro_seated .build/miro_seated_views.json - 1 32
$BL -b --factory-startup -P render_hands.py  -- .build/hands_raw.glb 16
$BL -b --factory-startup -P render_clips.py  -- .build/lucia_raw.glb lucia idle,walk,run,sit_ground,lie_back 4
$BL -b -P creature_silhouettes.py            # 4 postures in silhouette + read-at-distance strip
```

`render_review.py` writes `<name>_{front,side,back,face,hands}_{neutral,game}.png` at 1024 px plus `<name>_sheet.png`.
Only the sheets, the silhouettes and the in-game captures are kept in the repository (see `docs/CHARACTER_REVIEW.md`);
delete the single shots after a render. In-game captures: `node tools/qa/chars.mjs <url> <outdir> <poses.json>`
(each pose is a JS snippet; `__qa.aim(object, {dist, az, ty, eye})` frames a character).
"neutral" is a 3-point studio light on a grey floor. "game" is a near-black night with a cold moon rim and a warm
flashlight cone from the camera on dark wet ground. `VZ_ONLY=<tag>` renders a single shot.

## Environment variables

| var | default | meaning |
|---|---|---|
| `VZ_FROM` | 1 | stage to resume from (creature: 1–4; lucia: 1–3) |
| `VZ_BUILD` | `tools/chars/.build` | intermediate directory |
| `VZ_DL` | scratchpad path | directory containing `dl-chars-ual/` |
| `VZ_UAL1` | `$VZ_DL/dl-chars-ual/ual1/…/AnimationLibrary_Godot_Standard.glb` | UAL1 source animations |
| `VZ_ONLY` | — | render only shots whose tag contains this string |
| `VZ_SAMPLES` | 64 | Cycles samples for the newspaper photo |
| `VZ_LAB`, `VZ_GF` | — | hands: quick lab render / grip offset along the forearm |
| `GLTF_TRANSFORM` | `gltf-transform` | CLI binary used by `compress.sh` |

## Modules

* `vzlib.py` builds the MPFB human (`build_human(spec)` rescales to the target height). It also handles
  hide-under-cloth, decimation, materials, joins and glTF export.
* `vzparts.py` has bone utilities (aim, rotate, split, chains), UV repack, emission/normal bakes, card hair,
  the parametric headscarf and the BVH helpers.
* `vzhuman.py` has helpers shared by the human characters. They cover face masks, glossy eyes, analytic 2-bone IK,
  finger curls, the `curly_bob` hair shell, `fuzz_cards`, review views and `rigmap()` (writes `<name>.rig.json`).
* `vzrender.py` sets up the Cycles review scenes (neutral and game light rigs).
* `textex.py` does NumPy texture jobs: `grade` (skin grading, pallor, marbling, normal and roughness from luminance),
  `recolor`, `eye` (milky corneas / iris tint), `blend`, `suit`, `curly`, `hair2`.
* `retarget.py` retargets UAL1/UAL2 clips onto the MPFB `game_engine` skeleton, with rest-direction alignment and
  hip-height scaling.
* `zila_common.py` holds Zilá's identity (phenotype + face targets), which the creature and the photo share.
* `lab_face.py` and `lab/` are quick identity-lab renders used while tuning faces.

## Conventions (rig.json)

The glTF files are +Y up, and characters face +Z. Each GLB has a `<name>.rig.json` that maps canonical names
(`hips, spine, chest, neck, head, shoulder_l/r, upperarm_l/r, forearm_l/r, hand_l/r, thigh_l/r, shin_l/r, foot_l/r`
and the finger roots) to bone names. It also records `rest_height_m`, `forward_axis`, triangle counts, node names
and notes, for example the creature's fold bones `neck_01`–`neck_03` + `head`, and the hands' socket.
