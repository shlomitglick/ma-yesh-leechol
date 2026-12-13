#!/bin/sh
# builds the site into docs/ (served by GitHub Pages)
set -e
cd "$(dirname "$0")"
mkdir -p docs/icons
npx esbuild src/main.js --bundle --minify --format=esm --target=es2020,safari15 --outfile=docs/app.js
python3 - <<'PY'
s=open('index.html').read()
s=s.replace('<script type="module" src="app.js"></script>','<script type="module" src="app.js"></script>\n<script>if(\'serviceWorker\' in navigator&&location.protocol===\'https:\')navigator.serviceWorker.register(\'sw.js\').catch(()=>{})</script>')
open('docs/index.html','w').write(s)
PY
cp dist/manifest.webmanifest dist/sw.js docs/ && cp dist/icons/* docs/icons/
