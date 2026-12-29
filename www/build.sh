#!/usr/bin/env bash
# Builds the site into the directory of the first argument, by default www/dist. Needs Blood and
# `wasm-ld`, which `nix develop` has.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
out=${1:-$root/www/dist}

scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT

# The functions of the browser host are missing until the page provides them, which the linker
# refuses by default.
printf '#!/bin/sh\nexec wasm-ld --allow-undefined "$@"\n' > "$scratch/wasm-ld"
chmod +x "$scratch/wasm-ld"
(cd "$root" && BLOOD_WASM_LD="$scratch/wasm-ld" blood build gallery --cdylib \
  --target wasm32-unknown-unknown --opt z -o "$scratch/gallery.wasm")

rm -rf "$out"
mkdir -p "$out/web"
cp -r "$root"/www/public/. "$out/"
cp -r "$root"/web/{*.js,*.wgsl,licenses} "$out/web/"
cp "$root/lib/licenses/lucide.txt" "$out/web/licenses/"
install -m 644 "$scratch/gallery.wasm" "$out/gallery.wasm"
