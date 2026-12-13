#!/usr/bin/env bash
# Builds the combined app as one static site in combined/site/:
#
#   /        openNutrition, the "phone only" build (its server runs in the browser, data in IndexedDB)
#   /gym/    openGym, the web app with no server behind it (guest mode, data in the browser)
#
# No server is needed: the folder can go to any static host (Cloudflare Pages here).
#   bash combined/build.sh            build everything
#   SKIP_NUTRITION=1 bash ...         reuse nutrition/.local-out from an earlier build
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/combined/site"

# openNutrition: worker (route handlers + PGlite), seeded catalogue, and the screens as static files
if [ -z "${SKIP_NUTRITION:-}" ]; then
  cd "$ROOT/nutrition"
  [ -d node_modules ] || npm ci --no-audit --no-fund
  # Next.js normally writes this file itself; the local build copies it, so it has to exist first
  [ -f next-env.d.ts ] || printf '/// <reference types="next" />\n/// <reference types="next/image-types/global" />\n' > next-env.d.ts
  node scripts/local/build.mjs
fi

# openGym: the normal web build. Its base is './', so it works under /gym/ as it is.
cd "$ROOT/frontend"
[ -d node_modules ] || npm ci --no-audit --no-fund
npm run build

rm -rf "$OUT"
mkdir -p "$OUT"
cp -R "$ROOT/nutrition/.local-out/." "$OUT/"
# The Android app serves app-index.html for "/"; a static host wants index.html
mv "$OUT/app-index.html" "$OUT/index.html"
rm -rf "$OUT/.seed-db" "$OUT/.app-src"

mkdir -p "$OUT/gym"
cp -R "$ROOT/frontend/dist/." "$OUT/gym/"
# The 180 px exercise stills and animations, next to the gym app (licence: catalogue/media/NOTICE.md)
node "$ROOT/scripts/catalogue/stage-media.mjs" "$OUT/gym"

cp "$ROOT/combined/_redirects" "$ROOT/combined/_headers" "$OUT/"

echo "files: $(find "$OUT" -type f | wc -l)  size: $(du -sh "$OUT" | cut -f1)"
