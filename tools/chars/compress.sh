#!/usr/bin/env bash
# Compress a raw Blender GLB for the web: meshopt geometry/animation + WebP textures (<= $3 px, default 1024).
# usage: compress.sh in.glb out.glb [max_texture_px]
# gltf-transform: `npm i -g @gltf-transform/cli` (MIT) or set GLTF_TRANSFORM=/path/to/gltf-transform
set -euo pipefail
GT=${GLTF_TRANSFORM:-gltf-transform}
SIZE=${3:-1024}
"$GT" optimize "$1" "$2" --compress meshopt --texture-compress webp --texture-size "$SIZE" \
  --simplify false --flatten false --join false --instance false --palette false --prune-solid-textures false
ls -l "$2"
