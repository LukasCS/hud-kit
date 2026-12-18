#!/usr/bin/env bash
# Everything that can be checked without Figma or Penpot: type checks against Figma's and Penpot's own API typings,
# build, and the tests (tokens, SVG output, panel scripts, and both plugins run against a Figma and a Penpot stand-in).
# The run in a real local Penpot is tools/penpot_run.py.
set -euo pipefail
cd "$(dirname "$0")/.."
start=$(date +%s)
[ -d node_modules ] || npm ci --no-audit --no-fund
npx tsc -p .
echo "type check: ok (strict, @figma/plugin-typings $(node -p 'require("./node_modules/@figma/plugin-typings/package.json").version'))"
npx tsc -p tsconfig.penpot.json
echo "type check: ok (strict, @penpot/plugin-types $(node -p 'require("./node_modules/@penpot/plugin-types/package.json").version'))"
node scripts/build.mjs
node --test test/*.test.mjs 2>&1 | tail -8
node -e 'const m=require("./manifest.json"); for (const f of [m.main, m.ui]) require("fs").accessSync(f); if (m.documentAccess!=="dynamic-page") process.exit(1); console.log("manifest: ok")'
node -e 'const fs=require("fs"); const m=JSON.parse(fs.readFileSync("penpot/manifest.json","utf8")); for (const f of [m.code, m.icon, "ui.html"]) fs.accessSync("dist/penpot/"+f); if (m.version!==2 || !m.permissions.includes("library:write")) process.exit(1); console.log("penpot manifest: ok")'
echo "all checks passed in $(( $(date +%s) - start )) s"
