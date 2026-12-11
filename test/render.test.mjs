import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { COMPONENTS, variants } from "../src/components.ts";

const root = path.resolve(import.meta.dirname, "..");
const TOTAL = COMPONENTS.reduce((n, d) => n + variants(d).length, 0);
const LAYERS = COMPONENTS.reduce((n, d) => n + variants(d).reduce((k, v) => k + d.build(v).length, 0), 0);

/** Checks that tags open and close in order (enough to catch broken markup from string building). */
function wellFormed(xml) {
  const stack = [];
  for (const m of xml.matchAll(/<(\/?)([a-zA-Z][\w:-]*)[^>]*?(\/?)>/g)) {
    const [, close, name, self] = m;
    if (self) continue;
    if (!close) stack.push(name);
    else assert.equal(stack.pop(), name, `closing </${name}> does not match`);
  }
  assert.equal(stack.length, 0, `unclosed: ${stack.join(", ")}`);
}

test("component specs stay inside their frames and use whole variants", () => {
  for (const d of COMPONENTS) {
    assert.ok(variants(d).length >= 2, d.name);
    for (const v of variants(d)) for (const l of d.build(v)) {
      assert.ok(l.w > 0 && l.h > 0, `${d.name} ${l.name} has a size`);
      assert.ok(l.x >= 0 && l.y >= 0 && l.x + l.w <= d.size.w && l.y + l.h <= d.size.h, `${d.name} ${l.name} inside the frame`);
    }
  }
  assert.equal(TOTAL, 32);
});

for (const theme of ["cyan", "amber"]) {
  test(`docs/hud-kit-${theme}.svg draws every variant`, () => {
    const svg = fs.readFileSync(path.join(root, `docs/hud-kit-${theme}.svg`), "utf8");
    wellFormed(svg);
    assert.equal((svg.match(/data-component=/g) ?? []).length, TOTAL);
    assert.equal((svg.match(/data-layer=/g) ?? []).length, LAYERS);
    assert.doesNotMatch(svg, /undefined|NaN|var\(/);
  });
}

test("the two theme sheets differ only in color", () => {
  const strip = (s) => s.replace(/#[0-9a-f]{6}/gi, "#").replace(/(fill|stroke)-opacity="[\d.]+"/g, "").replace(/HUD Kit \/ \w+/, "");
  const [a, b] = ["cyan", "amber"].map((t) => fs.readFileSync(path.join(root, `docs/hud-kit-${t}.svg`), "utf8"));
  assert.notEqual(a, b);
  assert.equal(strip(a), strip(b));
});

test("the preview page switches themes with CSS variables only", () => {
  const html = fs.readFileSync(path.join(root, "site/index.html"), "utf8");
  wellFormed(html.replace(/<script>[\s\S]*?<\/script>/, "").replace(/<style>[\s\S]*?<\/style>/, "").replace(/<!doctype html>/i, "").replace(/<meta[^>]*>/g, ""));
  const used = new Set([...html.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]));
  const defined = new Set([...html.matchAll(/(--[\w-]+):/g)].map((m) => m[1]));
  for (const v of used) assert.ok(defined.has(v), `${v} is defined`);
  assert.ok(used.has("--hud-accent") && used.has("--hud-danger"));
  assert.match(html, /<button data-theme="amber" aria-pressed="false">Amber<\/button>/);
  assert.equal((html.match(/data-component=/g) ?? []).length, TOTAL);
});
