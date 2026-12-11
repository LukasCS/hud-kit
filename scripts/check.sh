#!/usr/bin/env bash
# Everything that can be checked without Figma: type check against Figma's own API typings,
# build, and the tests (tokens, SVG output, panel script, and the plugin run against a Figma stand-in).
set -euo pipefail
cd "$(dirname "$0")/.."
start=$(date +%s)
[ -d node_modules ] || npm ci --no-audit --no-fund
npx tsc -p .
echo "type check: ok (strict, @figma/plugin-typings $(node -p 'require("./node_modules/@figma/plugin-typings/package.json").version'))"
node scripts/build.mjs
node --test test/*.test.mjs 2>&1 | tail -8
node -e 'const m=require("./manifest.json"); for (const f of [m.main, m.ui]) require("fs").accessSync(f); if (m.documentAccess!=="dynamic-page") process.exit(1); console.log("manifest: ok")'
echo "all checks passed in $(( $(date +%s) - start )) s"
