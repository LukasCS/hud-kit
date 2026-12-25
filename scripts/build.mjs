// Builds everything from the token files and the component data:
//   dist/code.js, dist/ui.html   the Figma plugin
//   dist/penpot/, site/penpot/   the Penpot plugin (manifest.json, plugin.js, ui.html, icon.svg)
//   dist/tokens.css              CSS variables (core + one block per theme)
//   dist/tokens.resolved.json    every token with its final value, per theme
//   docs/hud-kit-<theme>.svg     component sheets with concrete colors
//   site/index.html              preview page that switches themes with CSS variables
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { loadSet, toCssVar, hexToRgba, over, contrast, TokenError } from "../src/tokens.ts";
import { renderSheet, resolvedLook, cssVarLook } from "../src/render-svg.ts";
import { COMPONENTS, variants } from "../src/components.ts";

const root = path.resolve(import.meta.dirname, "..");
const read = (f) => JSON.parse(fs.readFileSync(path.resolve(root, f), "utf8"));
const tokensDir = process.env.HUD_TOKENS_DIR ?? "tokens";
const out = (f, s) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), s); };

let set;
try {
  set = loadSet(read(`${tokensDir}/core.tokens.json`), {
    Cyan: read(`${tokensDir}/theme.cyan.tokens.json`), Amber: read(`${tokensDir}/theme.amber.tokens.json`),
  });
} catch (e) {
  if (e instanceof TokenError) { console.error(`token error: ${e.message}`); process.exit(1); }
  throw e;
}

// Every token a component uses must exist (checked by drawing every variant).
for (const t of set.themes) {
  const look = resolvedLook(set, t.name);
  for (const def of COMPONENTS) for (const v of variants(def)) for (const l of def.build(v)) {
    if (l.fill) look.color(l.fill);
    if ("stroke" in l && l.stroke) look.color(l.stroke);
    if ("radius" in l && l.radius) look.dim(l.radius);
    if ("strokeWidth" in l && l.strokeWidth) look.dim(l.strokeWidth);
    if (l.kind === "text") look.dim(l.size);
  }
}

// CSS
const cssVal = (t) => (t.type === "fontFamily" ? `"${t.value}"` : String(t.value));
let css = `/* Generated from tokens/ by scripts/build.mjs. */\n:root {\n`;
for (const t of set.core.values()) css += `  ${toCssVar(t.path)}: ${t.ref ? `var(${toCssVar(t.ref)})` : cssVal(t)};\n`;
css += "}\n";
set.themes.forEach((th, i) => {
  css += `${i === 0 ? ":root, " : ""}[data-theme="${th.name.toLowerCase()}"] {\n`;
  for (const t of th.tokens.values()) css += `  ${toCssVar(t.path)}: ${t.ref ? `var(${toCssVar(t.ref)})` : cssVal(t)};\n`;
  css += "}\n";
});
out("dist/tokens.css", css);
out("dist/tokens.resolved.json", JSON.stringify({
  core: Object.fromEntries([...set.core.values()].map((t) => [t.path, { type: t.type, value: t.value }])),
  themes: Object.fromEntries(set.themes.map((th) => [th.name.toLowerCase(),
    Object.fromEntries([...th.tokens.values()].map((t) => [t.path, { type: t.type, value: t.value, ref: t.ref }]))])),
}, null, 2) + "\n");

// Contrast of each HUD color on a panel, worst case over a black and over a white game scene.
const contrastRows = [];
for (const th of set.themes) {
  const panel = hexToRgba(String(th.tokens.get("hud.surface").value));
  const scenes = { black: { r: 0, g: 0, b: 0, a: 1 }, white: { r: 1, g: 1, b: 1, a: 1 } };
  for (const t of th.tokens.values()) {
    if (["hud.surface", "hud.surface-solid", "hud.text-on-accent", "hud.accent-deep", "hud.disabled", "hud.outline", "hud.accent-dim"].includes(t.path)) continue;
    const c = hexToRgba(String(t.value));
    const worst = Math.min(...Object.values(scenes).map((s) => contrast(c, over(panel, s))));
    contrastRows.push({ theme: th.name, token: t.path, ratio: Math.round(worst * 100) / 100 });
  }
  const onAccent = contrast(hexToRgba(String(th.tokens.get("hud.text-on-accent").value)), hexToRgba(String(th.tokens.get("hud.accent").value)));
  contrastRows.push({ theme: th.name, token: "hud.text-on-accent on hud.accent", ratio: Math.round(onAccent * 100) / 100 });
}
out("dist/contrast.json", JSON.stringify(contrastRows, null, 2) + "\n");

// Plugin
await build({
  entryPoints: [path.join(root, "src/plugin/code.ts")], bundle: true, format: "iife", target: "es2017",
  outfile: path.join(root, "dist/code.js"), logLevel: "warning", legalComments: "none",
});
fs.copyFileSync(path.join(root, "src/plugin/ui.html"), path.join(root, "dist/ui.html"));

// Penpot plugin: the same files in dist/penpot and in site/penpot, so it installs from the Pages site too
await build({
  entryPoints: [path.join(root, "penpot/src/plugin.ts")], bundle: true, format: "iife", target: "es2020",
  outfile: path.join(root, "dist/penpot/plugin.js"), logLevel: "warning", legalComments: "none",
});
for (const f of ["manifest.json", "ui.html", "icon.svg"]) fs.copyFileSync(path.join(root, "penpot", f), path.join(root, "dist/penpot", f));
fs.mkdirSync(path.join(root, "site/penpot"), { recursive: true });
for (const f of fs.readdirSync(path.join(root, "dist/penpot"))) fs.copyFileSync(path.join(root, "dist/penpot", f), path.join(root, "site/penpot", f));

// Docs and site
for (const th of set.themes) out(`docs/hud-kit-${th.name.toLowerCase()}.svg`, renderSheet(resolvedLook(set, th.name), `HUD Kit / ${th.name}`));
const sheet = renderSheet(cssVarLook(set), "HUD Kit", { background: "var(--color-slate-850)" });
const tokenRows = [...set.themes[0].tokens.values()].map((t) => {
  const vals = set.themes.map((th) => th.tokens.get(t.path));
  return `<tr><td><code>${t.path}</code></td>${vals.map((v) => `<td><span class="sw" style="background:${v.value}"></span><code>${v.ref ? `{${v.ref}}` : v.value}</code></td>`).join("")}<td>${t.description ?? ""}</td></tr>`;
}).join("\n");
const page = `<!doctype html>
<html lang="en" data-theme="cyan">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>HUD Kit</title>
<style>
${css}
body { margin: 0; font: 15px/1.5 system-ui, sans-serif; background: #0b0f16; color: #e6edf5; }
header { display: flex; gap: 16px; align-items: center; padding: 14px 24px; border-bottom: 1px solid #222b38; flex-wrap: wrap; }
h1 { font-size: 20px; margin: 0; } h2 { font-size: 16px; margin: 28px 0 10px; }
main { max-width: 1160px; margin: 0 auto; padding: 0 16px 40px; }
.themes button { background: #161c26; color: inherit; border: 1px solid #2a3342; border-radius: 6px; padding: 6px 14px; font: inherit; cursor: pointer; }
.themes button[aria-pressed="true"] { border-color: var(--hud-accent); color: var(--hud-accent); }
svg { max-width: 100%; height: auto; display: block; border-radius: 8px; }
table { border-collapse: collapse; width: 100%; font-size: 13px; }
td, th { text-align: left; padding: 6px 8px; border-bottom: 1px solid #222b38; vertical-align: middle; }
@media (max-width: 640px) { table { display: block; overflow-x: auto; } }
.sw { display: inline-block; width: 14px; height: 14px; border-radius: 3px; margin-right: 6px; vertical-align: -2px; border: 1px solid #ffffff33; }
p.note { color: #8592a6; }
a { color: var(--hud-accent); }
</style>
</head>
<body>
<header>
  <h1>HUD Kit</h1>
  <div class="themes" role="group" aria-label="Theme">
    ${set.themes.map((t, i) => `<button data-theme="${t.name.toLowerCase()}" aria-pressed="${i === 0}">${t.name}</button>`).join("\n    ")}
  </div>
</header>
<main>
<p class="note">A game HUD design system: ${set.core.size} core tokens, ${set.themes[0].tokens.size} theme tokens in ${set.themes.length} themes, ${COMPONENTS.length} components with ${COMPONENTS.reduce((n, d) => n + variants(d).length, 0)} variants. The same data builds the components in Figma through the Figma plugin, and in Penpot through the Penpot plugin: <a href="penpot-run/">replay of a recorded run in a local Penpot</a>.</p>
<div id="sheet">${sheet}</div>
<h2>Theme tokens</h2>
<table><thead><tr><th>Token</th>${set.themes.map((t) => `<th>${t.name}</th>`).join("")}<th>Use</th></tr></thead><tbody>
${tokenRows}
</tbody></table>
</main>
<script>
for (const b of document.querySelectorAll(".themes button")) b.onclick = () => {
  document.documentElement.dataset.theme = b.dataset.theme;
  for (const o of document.querySelectorAll(".themes button")) o.setAttribute("aria-pressed", String(o === b));
};
</script>
</body>
</html>
`;
out("site/index.html", page);
console.log(`built: ${set.core.size} core tokens, ${set.themes.length} themes x ${set.themes[0].tokens.size} tokens, ` +
  `${COMPONENTS.length} components, ${COMPONENTS.reduce((n, d) => n + variants(d).length, 0)} variants`);
