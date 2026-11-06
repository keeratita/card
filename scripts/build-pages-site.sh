#!/usr/bin/env bash
# Assemble the GitHub Pages site from BUILT artifacts only.
#
# Every file copied here is build output — nothing is compiled in this
# script:
#   dist/                                          <- npm run build
#   examples/react/dist/                           <- npm run build -w @keeratita/card-react-examples
#   examples/angular/dist/angular-examples/browser/ <- npm run build -w @keeratita/card-angular-examples -- --base-href ./
#
# The guard below makes a missing/stale build a hard failure instead of a
# site that half-works, so the Pages deploy can never ship an unbuilt
# example. Run the three builds first, then either this script or the
# Pages workflow step that calls it.
set -euo pipefail
cd "$(dirname "$0")/.."

for required in \
  dist/index.mjs \
  dist/vanilla/index.mjs \
  dist/vanilla/styles.css \
  examples/react/dist/index.html \
  examples/angular/dist/angular-examples/browser/index.html
do
  if [ ! -e "$required" ]; then
    echo "missing $required — run the library and example builds first" >&2
    exit 1
  fi
done

rm -rf site
mkdir -p site/examples/react site/examples/angular

# Library build — the vanilla page loads it through ../../dist paths, so
# dist/ must sit at the site root.
cp -R dist site/dist
# Shared shell styles + the vanilla example (static, no bundler).
cp -R examples/shared site/examples/shared
cp -R examples/vanilla site/examples/vanilla
# Framework hub page linking the three demos.
cp examples/index.html site/examples/index.html
# React: Vite production build (base './') — index.html + hashed assets.
cp -R examples/react/dist/. site/examples/react/
# Angular: application builder writes under dist/<project>/browser/.
cp -R examples/angular/dist/angular-examples/browser/. site/examples/angular/

cat > site/index.html <<'HTML'
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="refresh" content="0; url=examples/index.html" />
    <title>Card Form Examples</title>
  </head>
  <body>
    <a href="examples/index.html">Open the examples</a>
  </body>
</html>
HTML

echo "site/ assembled from build output — serve it under /<repo>/ to mirror GitHub Pages"
