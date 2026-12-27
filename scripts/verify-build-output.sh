#!/usr/bin/env bash
# Asserts the adapter-vercel Build Output API v3 artifact exists, so a wrong
# framework preset or adapter swap fails in CI instead of on a production upload.
set -euo pipefail
cfg=.vercel/output/config.json
test -f "$cfg" || { echo "missing $cfg (adapter-vercel did not run)"; exit 1; }
node -e 'const c=require(process.argv[1]); if (c.version!==3) { console.error("Build Output API version", c.version); process.exit(1) }' "$PWD/$cfg"
test -d .vercel/output/static || { echo "missing .vercel/output/static"; exit 1; }
test -f .vercel/output/static/robots.txt || { echo "robots.txt not in static output"; exit 1; }
echo "build output OK"
