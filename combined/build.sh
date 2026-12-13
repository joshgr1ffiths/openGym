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
  # the UK food table (CoFID) in place of the US one, see nutrition/scripts/local/seed.ts
  LOCAL_FOODS=uk SEED_SKIP_USDA=1 node scripts/local/build.mjs
fi

# openGym: the normal web build. Its base is './', so it works under /gym/ as it is.
cd "$ROOT/frontend"
[ -d node_modules ] || npm ci --no-audit --no-fund
VITE_STANDALONE=1 npm run build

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

# One home-screen app for the whole site: the same manifest (scope "/") from either side, so the
# app keeps its own window when moving between /gym/ and the food pages.
cp "$ROOT/combined/manifest.webmanifest" "$OUT/manifest.webmanifest"
cp "$ROOT/combined/manifest.webmanifest" "$OUT/gym/manifest.json"
# The food pages' static export has no manifest link (the server build had a route for it)
find "$OUT" -path "$OUT/gym" -prune -o -name '*.html' -print0 | xargs -0 sed -i 's#<head>#<head><link rel="manifest" href="/manifest.webmanifest"/>#'
# iOS names the home-screen icon from this tag over the manifest: one name for both sides
find "$OUT" -path "$OUT/gym/exercise-media" -prune -o -name '*.html' -print0 | xargs -0 sed -i -E 's#(apple-mobile-web-app-title" content=")[^"]*#\1Gym \&amp; Food#'

# The mailbox client (combined/inbox-client.js) on both halves: the food pages and the gym app.
cp "$ROOT/combined/inbox-client.js" "$OUT/inbox-client.js"
find "$OUT" -path "$OUT/gym/exercise-media" -prune -o -name '*.html' -print0 | xargs -0 sed -i 's#</head>#<script src="/inbox-client.js" defer></script></head>#'

# The food side opens offline: its service worker caches every file of it (combined/make-sw.mjs).
# combined/sw-register.js registers it and reloads the app once a new deploy has taken over.
cp "$ROOT/combined/sw-register.js" "$OUT/sw-register.js"
find "$OUT" -path "$OUT/gym" -prune -o -name '*.html' -print0 | xargs -0 sed -i 's#</head>#<script src="/sw-register.js" defer></script></head>#'
node "$ROOT/combined/make-sw.mjs" "$OUT"

echo "files: $(find "$OUT" -type f | wc -l)  size: $(du -sh "$OUT" | cut -f1)"
