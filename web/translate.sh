#!/usr/bin/env bash
# Translates the shaders for WebGL2 with `naga`. Run it after a change to a .wgsl file.
set -euo pipefail
cd "$(dirname "$0")"

scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
cat textures.wgsl ui.wgsl blur.wgsl > "$scratch/all.wgsl"

{
  echo '// Written by translate.sh from textures.wgsl, ui.wgsl and blur.wgsl. Do not edit.'
  for entry in {quad,tri,image,stroke,glyph,cover,frost}_vs \
    {quad,tri,image,stroke,glyph,copy,blur_x,blur_y,frost,present}_fs; do
    case $entry in
      *_vs) stage=vert ;;
      *) stage=frag ;;
    esac
    naga "$scratch/all.wgsl" "$scratch/$entry.$stage" \
      --profile es300 --entry-point "$entry" --shader-stage "$stage" --compact > /dev/null
    printf '\nexport const %s = `' "$entry"
    sed 's/^ *//; /^$/d' "$scratch/$entry.$stage"
    echo '`'
  done
} > "$scratch/shaders.js"
mv "$scratch/shaders.js" webgl-shaders.js
