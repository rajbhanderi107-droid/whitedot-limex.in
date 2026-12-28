#!/bin/bash
# Pack raw Blender exports for the site: Draco geometry and WebP textures.
# usage: scripts/blender/pack.sh raw-dir name [name ...]
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd); raw=$1; shift
gt="$root/node_modules/.bin/gltf-transform"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
for name in "$@"; do
  "$gt" dedup "$raw/$name.glb" "$tmp/a.glb" >/dev/null
  "$gt" weld "$tmp/a.glb" "$tmp/b.glb" >/dev/null
  # Normal maps hold very faint relief; harder compression shows up as specks in reflections.
  "$gt" webp "$tmp/b.glb" "$tmp/b2.glb" --slots "normalTexture" --quality 96 >/dev/null
  "$gt" webp "$tmp/b2.glb" "$tmp/c.glb" --slots "!(normalTexture)" --quality 88 >/dev/null
  "$gt" draco "$tmp/c.glb" "$tmp/d.glb" --quantize-position 14 --quantize-normal 12 --quantize-color 10 --quantize-texcoord 14 >/dev/null
  mv "$tmp/d.glb" "$root/public/case-study/model/$name.glb"
  echo "$name $(stat -c %s "$root/public/case-study/model/$name.glb")"
done
