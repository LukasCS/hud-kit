import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { flatten, resolve, loadSet, contrast, hexToRgba, rgbaToHex, TokenError, toCssVar } from "../src/tokens.ts";

const root = path.resolve(import.meta.dirname, "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, "tokens", f), "utf8"));

test("the token files load: every reference resolves, both themes match", () => {
  const set = loadSet(read("core.tokens.json"), { Cyan: read("theme.cyan.tokens.json"), Amber: read("theme.amber.tokens.json") });
  assert.equal(set.core.size, 45);
  assert.equal(set.themes.length, 2);
  for (const th of set.themes) for (const t of th.tokens.values()) assert.match(String(t.value), /^#[0-9a-f]{6,8}$/i, t.path);
});

test("group $type is inherited and values are checked", () => {
  const m = resolve(flatten({ c: { $type: "color", a: { $value: "#112233" }, b: { $value: "{c.a}" } } }));
  assert.equal(m.get("c.b").value, "#112233");
  assert.equal(m.get("c.b").ref, "c.a");
  assert.throws(() => resolve(flatten({ c: { $type: "color", a: { $value: "red" } } })), /not a valid color/);
  assert.throws(() => resolve(flatten({ d: { $type: "dimension", a: { $value: "4" } } })), /not a valid dimension/);
  assert.throws(() => flatten({ a: { $value: 1 } }), /no known \$type/);
  assert.throws(() => flatten({ c: { $type: "color", "Bad Name": { $value: "#000000" } } }), /bad token name/);
});

test("broken references are errors", () => {
  assert.throws(() => resolve(flatten({ c: { $type: "color", a: { $value: "{c.nope}" } } })), /unknown reference \{c.nope\}/);
  assert.throws(() => resolve(flatten({ c: { $type: "color", a: { $value: "{c.b}" }, b: { $value: "{c.a}" } } })), /reference cycle: c.a -> c.b -> c.a/);
  assert.throws(() => resolve(flatten({ c: { $type: "color", a: { $value: "{d.x}" } }, d: { $type: "dimension", x: { $value: "2px" } } })), /refers to d.x \(dimension\)/);
});

test("themes must define the same tokens", () => {
  const core = { c: { $type: "color", a: { $value: "#000000" } } };
  assert.throws(() => loadSet(core, { A: { h: { $type: "color", x: { $value: "{c.a}" } } }, B: { h: { $type: "color", y: { $value: "{c.a}" } } } }),
    /does not define the same tokens/);
  assert.throws(() => loadSet(core, { A: { c: { $type: "color", a: { $value: "#ffffff" } } } }), /redefines core token c.a/);
});

test("color helpers", () => {
  assert.deepEqual(hexToRgba("#ff000080"), { r: 1, g: 0, b: 0, a: 128 / 255 });
  assert.equal(rgbaToHex(hexToRgba("#0a0e14e0")), "#0a0e14e0");
  assert.equal(rgbaToHex({ r: 1, g: 1, b: 1, a: 1 }), "#ffffff");
  assert.equal(Math.round(contrast(hexToRgba("#000000"), hexToRgba("#ffffff")) * 100) / 100, 21);
  assert.equal(toCssVar("hud.accent-dim"), "--hud-accent-dim");
});

test("text colors keep readable contrast on a panel over a black or a white scene", () => {
  const rows = JSON.parse(fs.readFileSync(path.join(root, "dist/contrast.json"), "utf8"));
  assert.ok(rows.length >= 16);
  for (const r of rows) {
    const min = r.token === "hud.disabled-text" ? 3 : 4.5;   // WCAG AA for text; disabled text is exempt, kept above 3
    assert.ok(r.ratio >= min, `${r.theme} ${r.token} ${r.ratio} < ${min}`);
  }
});

test("the CSS defines every token for every theme", () => {
  const css = fs.readFileSync(path.join(root, "dist/tokens.css"), "utf8");
  const set = loadSet(read("core.tokens.json"), { Cyan: read("theme.cyan.tokens.json"), Amber: read("theme.amber.tokens.json") });
  for (const t of set.core.values()) assert.ok(css.includes(`${toCssVar(t.path)}:`), t.path);
  assert.match(css, /:root, \[data-theme="cyan"\] \{[^}]*--hud-accent: var\(--color-cyan-500\);/);
  assert.match(css, /\[data-theme="amber"\] \{[^}]*--hud-accent: var\(--color-amber-500\);/);
  assert.match(css, /--font-family-value: "Roboto Mono";/);
});

test("the build stops on a broken token file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hud-tokens-"));
  for (const f of fs.readdirSync(path.join(root, "tokens"))) fs.copyFileSync(path.join(root, "tokens", f), path.join(dir, f));
  const theme = path.join(dir, "theme.amber.tokens.json");
  fs.writeFileSync(theme, fs.readFileSync(theme, "utf8").replace("{color.amber.500}", "{color.amber.550}"));
  const r = spawnSync(process.execPath, ["scripts/build.mjs"], { cwd: root, env: { ...process.env, HUD_TOKENS_DIR: dir }, encoding: "utf8" });
  fs.rmSync(dir, { recursive: true });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /token error: unknown reference \{color.amber.550\} from hud.accent/);
});
