// Runs the built Penpot plugin (dist/penpot/plugin.js) against the Penpot stand-in in test/penpot-mock.mjs.
// The real run in a local Penpot is tools/penpot_run.py; these tests cover the same commands without Docker.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createPenpot, walk } from "./penpot-mock.mjs";
import { COMPONENTS, variants } from "../src/components.ts";
import { loadSet } from "../src/tokens.ts";

const code = fs.readFileSync(new URL("../dist/penpot/plugin.js", import.meta.url), "utf8");
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../tokens/${f}`, import.meta.url), "utf8"));
const SRC = loadSet(read("core.tokens.json"), { Cyan: read("theme.cyan.tokens.json"), Amber: read("theme.amber.tokens.json") });
const DURATIONS = [...SRC.core.values()].filter((t) => t.type === "duration").map((t) => t.path);
const TOKENS = SRC.core.size - DURATIONS.length + SRC.themes.reduce((n, th) => n + th.tokens.size, 0) + 1;   // + the glow
const VARIANTS = COMPONENTS.reduce((n, d) => n + variants(d).length, 0);
const LAYERS = COMPONENTS.reduce((n, d) => n + variants(d).reduce((m, v) => m + d.build(v).length, 0), 0);

function start(opts) {
  const m = createPenpot(opts);
  const lines = [];
  vm.runInNewContext(code, { penpot: m.penpot, console: { log: (s) => lines.push(String(s)), error: () => {}, warn: () => {} } });
  m.lines = lines;
  return m;
}
const status = (m) => m.log.ui.filter((x) => x.type === "status").at(-1);
async function run(m, type, extra = {}) {
  await m.send({ type, ...extra });
  return status(m);
}
const hudPage = (m) => m.pages.find((p) => p.name === "HUD Kit");
const containers = (m) => hudPage(m).root.children.filter((s) => s.isVariantContainer());
const variantBoard = (m, comp, key) => containers(m).find((c) => c.name === comp).children
  .find((b) => Object.values(b.component().variantProps).join(", ") === key);
const layer = (board, name) => board.children.find((s) => s.name === name);

test("opens the panel and logs to the console with a prefix", () => {
  const m = start({ theme: "dark" });
  assert.equal(m.log.opened.url, "ui.html?theme=dark");
  assert.equal(m.log.opened.opts.width, 360);
  assert.deepEqual(m.lines, [`[HUD Kit] Penpot 2.20.0, HUD Kit with ${COMPONENTS.length} components.`]);
});

test("creates the token sets and the Cyan and Amber themes, and says what has no Penpot type", async () => {
  const m = start();
  const st = await run(m, "tokens");
  assert.equal(st.error, false, st.text);
  assert.match(st.text, new RegExp(`^Tokens ready: ${TOKENS} created, 0 updated, 0 unchanged; themes Cyan and Amber, Cyan active; 9 typographies\\.`));
  assert.match(st.text, new RegExp(`No Penpot token type for: ${DURATIONS.join(", ")}\\.`));
  assert.deepEqual(m.sets.map((s) => s.name), ["HUD/Core", "HUD/Cyan", "HUD/Amber", "HUD/Effects"]);
  assert.deepEqual(m.themes.map((t) => [t.group, t.name, t.activeSets.map((s) => s.name).sort()]), [
    ["HUD", "Cyan", ["HUD/Core", "HUD/Cyan", "HUD/Effects"]],
    ["HUD", "Amber", ["HUD/Amber", "HUD/Core", "HUD/Effects"]],
  ]);
  assert.equal(m.resolveToken("hud.accent"), SRC.themes[0].tokens.get("hud.accent").value);
  const core = m.sets[0].tokens;
  assert.equal(core.find((t) => t.name === "radius.sm").type, "borderRadius");
  assert.equal(core.find((t) => t.name === "stroke.thin").type, "borderWidth");
  assert.deepEqual(core.find((t) => t.name === "font.family.label").value, ["Inter"]);
});

test("a second tokens run changes nothing, and a token changed in Penpot is put back", async () => {
  const m = start();
  await run(m, "tokens");
  let st = await run(m, "tokens");
  assert.match(st.text, new RegExp(`0 created, 0 updated, ${TOKENS} unchanged`));
  const accent = m.sets[1].tokens.find((t) => t.name === "hud.accent");
  const want = accent.value;
  accent.value = "#ff00ff";
  st = await run(m, "tokens");
  assert.match(st.text, /0 created, 1 updated/);
  assert.ok(m.lines.some((l) => l.includes('Updated hud.accent: "#ff00ff" ->')), m.lines.join("\n"));
  assert.equal(accent.value, want);
});

test("keeps the theme the designer chose when tokens run again", async () => {
  const m = start();
  await run(m, "tokens");
  await run(m, "theme", { name: "Amber" });
  const st = await run(m, "tokens");
  assert.match(st.text, /Amber active/);
});

test("Penpot refuses a token that refers to a token no set has yet, so the effects set comes last", () => {
  const m = createPenpot();
  const s = m.penpot.library.local.tokens.addSet({ name: "HUD/Effects" });
  assert.throws(() => s.addToken({ type: "shadow", name: "effect.glow", value: [{ color: "{hud.accent}", offsetX: "0", offsetY: "0", blur: "8", spread: "0", inset: "false" }] }),
    /missing-reference/);
});

test("builds 8 components as variant components with every layer in place and bound to its tokens", async () => {
  const m = start();
  const st = await run(m, "components");
  assert.equal(st.error, false, st.text);
  assert.equal(st.text, `Built ${COMPONENTS.length} components with ${VARIANTS} variants (${LAYERS} layers) on the HUD Kit page, and a preview.`);
  assert.deepEqual(containers(m).map((c) => c.name).sort(), COMPONENTS.map((d) => d.name).sort());
  for (const def of COMPONENTS) {
    const c = containers(m).find((x) => x.name === def.name);
    assert.deepEqual(c.variants.properties, Object.keys(def.props), def.name);
    assert.equal(c.children.length, variants(def).length, def.name);
    const anno = c.variants.variantComponents()[0].annotation;
    assert.equal(anno, def.description);
  }
  // The data lists layers bottom first; in Penpot the first layer must be at the bottom of the stack.
  const health = COMPONENTS.find((d) => d.name === "Health Bar");
  const full = variantBoard(m, "Health Bar", "Full");
  const layers = health.build(variants(health)[0]);
  assert.deepEqual([...full.children].sort((a, b) => a.parentIndex - b.parentIndex).map((s) => s.name), layers.map((l) => l.name));
  const st2 = await run(m, "check");
  assert.equal(st2.text, "Check: 6 of 6 passed.", m.lines.filter((l) => l.includes("FAIL")).join("\n"));
});

test("text layers use the typography and the font tokens, with the exact font (not Inter Tight)", async () => {
  const m = start();
  await run(m, "components");
  const texts = [...walk(hudPage(m).root)].filter((s) => s.type === "text");
  assert.ok(texts.length > 0);
  for (const t of texts) {
    assert.ok(["Inter", "Roboto Mono"].includes(t.fontFamily), t.fontFamily);
    assert.ok(t.tokens.fontFamilies && t.tokens.fontWeight && t.tokens.fontSize && t.tokens.fill, t.name);
  }
  assert.deepEqual(m.typographies.map((t) => t.name).sort(), [...new Set(m.typographies.map((t) => t.name))].sort());
  assert.equal(m.typographies.length, 9);
});

test("the glow is on the primary buttons except Disabled", async () => {
  const m = start();
  await run(m, "components");
  const button = containers(m).find((c) => c.name === "Button");
  const glowing = button.children.filter((b) => b.tokens.shadow === "effect.glow").map((b) => Object.values(b.component().variantProps).join(", ")).sort();
  assert.deepEqual(glowing, ["Primary, Default", "Primary, Hover"]);
});

test("switching the theme changes the colors of the components", async () => {
  const m = start();
  await run(m, "components");
  const colorsNow = () => [...walk(hudPage(m).root)].filter((s) => s.tokens.fill).map((s) => s.resolve("fill")).join();
  const cyan = colorsNow();
  await run(m, "theme", { name: "Amber" });
  const amber = colorsNow();
  assert.notEqual(amber, cyan);
  assert.equal(m.resolveToken("hud.accent"), SRC.themes[1].tokens.get("hud.accent").value);
  await run(m, "theme", { name: "Cyan" });
  assert.equal(colorsNow(), cyan);
  const st = await run(m, "theme", { name: "Magenta" });
  assert.equal(st.error, true);
  assert.match(st.text, /No HUD theme called Magenta/);
});

test("building again replaces the earlier build instead of adding a second one", async () => {
  const m = start();
  await run(m, "components");
  const first = hudPage(m).root.children.length;
  await run(m, "components");
  assert.equal(hudPage(m).root.children.length, first);
  assert.equal(m.components.filter((c) => c.mainInstance()).length, m.components.length);
  assert.ok(m.lines.some((l) => l === `[HUD Kit] Removed ${COMPONENTS.length + 1} boards of an earlier build.`));
  assert.equal((await run(m, "check")).text, "Check: 6 of 6 passed.");
});

// The check has to notice when the file no longer matches the data. Each case breaks one thing.
const BREAKS = [
  ["a token value", "token sets", (m) => { m.sets[0].tokens.find((t) => t.name === "radius.sm").value = "9px"; }],
  ["a missing theme set", "themes", (m) => { const t = m.themes[1]; t.removeSet(t.activeSets[0]); }],
  ["a typography size", "typographies", (m) => { m.typographies[0].fontSize = "99"; }],
  ["a moved layer", "components", (m) => { const b = variantBoard(m, "Button", "Primary, Default"); b.children[0].parentX += 3; }],
  ["two layers in the wrong order", "components", (m) => { const b = variantBoard(m, "Health Bar", "Full"); b.children.at(-1).bringToFront(); }],
  ["a token binding removed", "components", (m) => { const b = variantBoard(m, "Notification", "Info"); delete b.children.find((s) => s.tokens.fill)._tokens.fill; }],
  ["a changed text", "components", (m) => { const t = [...walk(variantBoard(m, "Button", "Primary, Default"))].find((s) => s.type === "text"); t.characters = "GO"; }],
  ["a removed variant", "components", (m) => { variantBoard(m, "Crosshair", Object.values(variants(COMPONENTS.find((d) => d.name === "Crosshair"))[0]).join(", ")).remove(); }],
  ["the glow on a disabled button", "glow", (m) => { const b = variantBoard(m, "Button", "Primary, Disabled"); b._tokens.shadow = "effect.glow"; }],
  ["a preview missing one component", "preview", (m) => { hudPage(m).root.children.find((s) => s.name === "Preview").children[0].remove(); }],
];
for (const [what, check, breakIt] of BREAKS) {
  test(`the check finds ${what}`, async () => {
    const m = start();
    await run(m, "components");
    breakIt(m);
    const st = await run(m, "check");
    assert.equal(st.error, true);
    assert.match(st.text, /Check: 5 of 6 passed/, m.lines.filter((l) => l.includes("FAIL")).join("\n"));
    assert.ok(m.lines.some((l) => l.startsWith(`[HUD Kit] FAIL ${check}:`)), m.lines.filter((l) => l.includes("FAIL")).join("\n"));
  });
}

test("exports the tokens back to token files equal to the source files without the durations", async () => {
  const m = start();
  await run(m, "tokens");
  await run(m, "export");
  const files = m.log.ui.find((x) => x.type === "exported").files;
  assert.deepEqual(Object.keys(files), ["core.tokens.json", "theme.cyan.tokens.json", "theme.amber.tokens.json"]);
  const back = loadSet(files["core.tokens.json"], { Cyan: files["theme.cyan.tokens.json"], Amber: files["theme.amber.tokens.json"] });
  const flat = (map) => [...map.values()].filter((t) => t.type !== "duration").map((t) => [t.path, t.type, t.raw, t.description ?? null]).sort();
  assert.deepEqual(flat(back.core), flat(SRC.core));
  for (const i of [0, 1]) assert.deepEqual(flat(back.themes[i].tokens), flat(SRC.themes[i].tokens));
});

test("commands that need tokens say so when there are none", async () => {
  const m = start();
  let st = await run(m, "theme", { name: "Cyan" });
  assert.match(st.text, /Run Create tokens first/);
  st = await run(m, "export");
  assert.match(st.text, /Run Create tokens first/);
  st = await run(m, "check");
  assert.equal(st.error, true);
});

test("the panel sends each button's command and shows log, status and exported files", () => {
  const html = fs.readFileSync(new URL("../penpot/ui.html", import.meta.url), "utf8");
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const els = {};
  const el = (id) => (els[id] ??= { id, value: "", textContent: "", className: "", children: [], scrollTop: 0, scrollHeight: 10,
    classList: { set: new Set(["hidden"]), add(c) { this.set.add(c); }, remove(c) { this.set.delete(c); }, contains(c) { return this.set.has(c); } },
    appendChild(c) { this.children.push(c); if (!this.value) this.value = c.value; } });
  const sent = [];
  let listener = null;
  const ctx = { document: { getElementById: el, createElement: () => ({ value: "", textContent: "" }), body: el("body") },
    location: { search: "", hash: "#/?theme=dark" }, URLSearchParams, JSON,
    parent: { postMessage: (msg, origin) => sent.push([msg, origin]) },
    window: { addEventListener: (type, fn) => { if (type === "message") listener = fn; } } };
  vm.runInNewContext(script, ctx);
  assert.ok(els.body.classList.contains("dark"));
  for (const id of ["tokens", "components", "cyan", "amber", "check", "export"]) els[id].onclick();
  assert.deepEqual(JSON.parse(JSON.stringify(sent.map(([msg]) => msg))), [{ type: "tokens" }, { type: "components" }, { type: "theme", name: "Cyan" },
    { type: "theme", name: "Amber" }, { type: "check" }, { type: "export" }]);
  assert.equal(sent[0][1], "*");
  listener({ data: { type: "log", line: "Command: tokens" } });
  assert.equal(els.log.textContent, "Command: tokens\n");
  listener({ data: { type: "status", text: "HUD Kit: broken", error: true } });
  assert.equal(els.status.className, "error");
  listener({ data: { type: "exported", files: { "core.tokens.json": { a: 1 } } } });
  assert.equal(els.json.value, '{\n  "a": 1\n}\n');
  assert.ok(!els.out.classList.contains("hidden"));
  listener({ data: "not an object" });
});
