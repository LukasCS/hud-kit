// Runs the built plugin (dist/code.js) against the Figma stand-in in test/figma-mock.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createFigma, walk } from "./figma-mock.mjs";
import { COMPONENTS, variants, variantName } from "../src/components.ts";
import { flatten, resolve, loadSet, hexToRgba, px } from "../src/tokens.ts";

const code = fs.readFileSync(new URL("../dist/code.js", import.meta.url), "utf8");
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../tokens/${f}`, import.meta.url), "utf8"));
const SRC = loadSet(read("core.tokens.json"), { Cyan: read("theme.cyan.tokens.json"), Amber: read("theme.amber.tokens.json") });
const CORE_VARS = [...SRC.core.values()].filter((t) => t.type !== "duration").length;
const THEME_VARS = SRC.themes[0].tokens.size;
const TOTAL_VARIANTS = COMPONENTS.reduce((n, d) => n + variants(d).length, 0);

function start(opts = {}) {
  const m = createFigma(opts);
  vm.runInNewContext(code, { figma: m.figma, __html__: "<html>panel</html>", console });
  return m;
}
const send = (m, type) => m.figma.ui.onmessage({ type });
const lastStatus = (m) => m.log.posted.filter((p) => p.type === "status").at(-1);
const byName = (m, name) => [...m.collections.values()].find((c) => c.name === name);
const varsOf = (m, col) => [...m.variables.values()].filter((v) => v.variableCollectionId === col.id);
async function waitClosed(m) { for (let i = 0; i < 200 && m.log.closed === null; i++) await new Promise((r) => setTimeout(r, 5)); }

test("opens the panel", () => {
  const m = start();
  assert.equal(m.log.ui.html, "<html>panel</html>");
  assert.equal(m.log.ui.opts.width, 360);
  assert.equal(typeof m.figma.ui.onmessage, "function");
});

test("creates variables in two collections with Cyan and Amber modes", async () => {
  const m = start();
  await send(m, "variables");
  const st = lastStatus(m);
  assert.equal(st.error, false, st.text);
  assert.match(st.text, new RegExp(`${CORE_VARS + THEME_VARS} created, 0 updated, modes Cyan and Amber`));
  const core = byName(m, "HUD Core"), theme = byName(m, "HUD Theme");
  assert.deepEqual(core.modes.map((x) => x.name), ["Value"]);
  assert.deepEqual(theme.modes.map((x) => x.name), ["Cyan", "Amber"]);
  assert.equal(varsOf(m, core).length, CORE_VARS);
  assert.equal(varsOf(m, theme).length, THEME_VARS);
  const byVarName = new Map([...m.variables.values()].map((v) => [v.name, v]));
  // primitives hold the token values
  const c500 = byVarName.get("color/cyan/500");
  assert.deepEqual(c500.valuesByMode[core.modes[0].modeId], hexToRgba(String(SRC.core.get("color.cyan.500").value)));
  assert.equal(JSON.stringify(c500.scopes), "[]");
  assert.equal(c500.hiddenFromPublishing, true);
  assert.equal(byVarName.get("radius/sm").valuesByMode[core.modes[0].modeId], 2);
  assert.equal(JSON.stringify(byVarName.get("font/size/xl").scopes), '["FONT_SIZE"]');
  assert.equal(byVarName.get("font/family/value").valuesByMode[core.modes[0].modeId], "Roboto Mono");
  // theme colors are aliases to the primitive each theme names
  for (const th of SRC.themes) {
    const mode = theme.modes.find((x) => x.name === th.name).modeId;
    for (const t of th.tokens.values()) {
      const v = byVarName.get(t.path.split(".").join("/"));
      const val = v.valuesByMode[mode];
      assert.equal(val.type, "VARIABLE_ALIAS", t.path);
      assert.equal(m.variables.get(val.id).name, t.ref.split(".").join("/"), `${th.name} ${t.path}`);
    }
  }
  assert.equal(byVarName.get("hud/accent").description, "Main HUD color: bars, outlines, active states");
  // text styles and the glow style
  assert.ok(m.textStyles.length >= 8);
  for (const s of m.textStyles) assert.ok(s.boundVariables.fontSize, s.name);
  assert.equal(m.effectStyles.length, 1);
  assert.equal(m.effectStyles[0].effects[0].boundVariables.color.id, byVarName.get("hud/accent").id);
});

test("running it again updates in place and repairs edited values", async () => {
  const m = start();
  await send(m, "variables");
  const count = m.variables.size;
  const core = byName(m, "HUD Core");
  const radius = [...m.variables.values()].find((v) => v.name === "radius/md");
  radius.setValueForMode(core.modes[0].modeId, 99);               // someone edits it in Figma
  const extra = m.figma.variables.createVariable("color/pink/500", core, "COLOR");   // and adds one
  extra.setValueForMode(core.modes[0].modeId, { r: 1, g: 0.5, b: 0.7, a: 1 });
  await send(m, "variables");
  assert.match(lastStatus(m).text, new RegExp(`0 created, ${CORE_VARS + THEME_VARS} updated`));
  assert.match(lastStatus(m).text, /Not in the tokens any more: color\/pink\/500/);
  assert.equal(m.variables.size, count + 1, "extra variable is reported, not deleted");
  assert.equal(radius.valuesByMode[core.modes[0].modeId], 4);
  assert.equal(m.textStyles.length, new Set(m.textStyles.map((s) => s.name)).size, "no duplicate text styles");
  assert.equal(m.effectStyles.length, 1);
});

test("builds every component as a variant set bound to the variables", async () => {
  const m = start();
  await send(m, "components");
  assert.equal(lastStatus(m).error, false, lastStatus(m).text);
  assert.equal(lastStatus(m).text, `Built ${COMPONENTS.length} components with ${TOTAL_VARIANTS} variants on the HUD Kit page.`);
  const page = m.figma.root.children.find((p) => p.name === "HUD Kit");
  assert.equal(m.figma.currentPage, page);
  const sets = page.children.filter((n) => n.type === "COMPONENT_SET");
  assert.deepEqual(sets.map((s) => s.name), COMPONENTS.map((d) => d.name));
  const themeVarIds = new Set(varsOf(m, byName(m, "HUD Theme")).map((v) => v.id));
  const coreById = new Map(varsOf(m, byName(m, "HUD Core")).map((v) => [v.id, v.name]));
  let paints = 0;
  for (const [i, def] of COMPONENTS.entries()) {
    const set = sets[i];
    assert.equal(set.description, def.description);
    assert.deepEqual(Object.fromEntries(Object.entries(set.variantGroupProperties).map(([k, v]) => [k, v.values])), def.props);
    const vs = variants(def);
    assert.equal(set.children.length, vs.length);
    for (const [j, v] of vs.entries()) {
      const comp = set.children[j];
      assert.equal(comp.name, variantName(v));
      assert.deepEqual([comp.width, comp.height], [def.size.w, def.size.h]);
      const layers = def.build(v);
      assert.equal(comp.children.length, layers.length, `${def.name} ${comp.name}`);
      layers.forEach((l, k) => {
        const n = comp.children[k];
        const where = `${def.name} / ${comp.name} / ${l.name}`;
        assert.equal(n.name, l.name, where);
        assert.equal(n.type, { rect: "RECTANGLE", ellipse: "ELLIPSE", polygon: "POLYGON", text: "TEXT" }[l.kind], where);
        assert.deepEqual([n.x, n.y, n.width, n.height], [l.x, l.y, l.w, l.h], where);
        for (const p of [...n.fills, ...n.strokes]) {
          paints++;
          assert.ok(themeVarIds.has(p.boundVariables?.color?.id), `${where}: every color comes from a theme variable`);
        }
        if (l.kind === "text") {
          assert.equal(n.characters, l.text, where);
          assert.ok(n.textStyleId, where);
          assert.equal(n.fontSize, px(SRC.core.get(l.size).value), where);
          assert.equal(n.textAlignHorizontal, l.align ?? "LEFT", where);
        } else {
          assert.equal(n.fills.length, l.fill ? 1 : 0, where);
          assert.equal(n.strokes.length, l.stroke ? 1 : 0, where);
          if (l.strokeWidth && l.stroke) assert.equal(coreById.get(n.boundVariables.strokeWeight.id), l.strokeWidth.split(".").join("/"), where);
          if (l.radius && l.kind === "rect") assert.equal(coreById.get(n.boundVariables.topLeftRadius.id), l.radius.split(".").join("/"), where);
          if (l.kind === "polygon") assert.equal(n.pointCount, l.points, where);
          if (l.opacity !== undefined) assert.equal(n.opacity, l.opacity, where);
        }
      });
    }
  }
  const expected = COMPONENTS.flatMap((d) => variants(d).flatMap((v) => d.build(v)))
    .reduce((n, l) => n + (l.fill ? 1 : 0) + (l.kind !== "text" && l.stroke ? 1 : 0), 0);
  assert.equal(paints, expected, "every fill and stroke in the spec was checked");
  const button = sets.find((s) => s.name === "Button");
  const glowing = button.children.filter((c) => c.effectStyleId).map((c) => c.name);
  assert.deepEqual(glowing, ["Variant=Primary, State=Default", "Variant=Primary, State=Hover"]);
  // previews: one frame per theme, with that theme's mode and one instance of each component
  const previews = page.children.filter((n) => n.name.startsWith("Preview / "));
  assert.deepEqual(previews.map((p) => p.name), ["Preview / Cyan", "Preview / Amber"]);
  const theme = byName(m, "HUD Theme");
  previews.forEach((p, i) => {
    assert.equal(p.explicitVariableModes[theme.id], theme.modes[i].modeId);
    assert.deepEqual(p.children.map((c) => c.mainComponent.parent.name), COMPONENTS.map((d) => d.name));
  });
  // nothing left over on the first page
  assert.equal(m.figma.root.children[0].children.length, 0);
});

test("building twice replaces the earlier build", async () => {
  const m = start();
  await send(m, "components");
  await send(m, "components");
  const page = m.figma.root.children.find((p) => p.name === "HUD Kit");
  assert.equal(page.children.filter((n) => n.type === "COMPONENT_SET").length, COMPONENTS.length);
  assert.equal(page.children.filter((n) => n.name.startsWith("Preview")).length, 2);
  assert.equal(m.figma.root.children.filter((p) => p.name === "HUD Kit").length, 1);
});

test("export gives back the token files", async () => {
  const m = start();
  await send(m, "variables");
  await send(m, "export");
  const files = m.log.posted.find((p) => p.type === "exported").files;
  assert.deepEqual(Object.keys(files), ["core.tokens.json", "theme.cyan.tokens.json", "theme.amber.tokens.json"]);
  const core = resolve(flatten(files["core.tokens.json"]));
  const srcCore = [...SRC.core.values()].filter((t) => t.type !== "duration");
  assert.equal(core.size, srcCore.length);
  for (const t of srcCore) {
    const e = core.get(t.path);
    assert.equal(e.type, t.type, t.path);
    assert.equal(String(e.value).toLowerCase(), String(t.value).toLowerCase(), t.path);
  }
  for (const th of SRC.themes) {
    const tree = files[`theme.${th.name.toLowerCase()}.tokens.json`];
    const got = flatten(tree);
    for (const t of th.tokens.values()) {
      assert.equal(got.get(t.path).raw, t.raw, `${th.name} ${t.path} keeps the reference`);
      assert.equal(got.get(t.path).description, t.description);
    }
    assert.equal(got.size, th.tokens.size);
  }
});

test("a Figma plan that refuses a second mode still builds with the first theme", async () => {
  const m = start({ modeLimit: 1 });
  await send(m, "components");
  assert.match(lastStatus(m).text, /Themes without a mode: Amber/);
  const page = m.figma.root.children.find((p) => p.name === "HUD Kit");
  assert.deepEqual(page.children.filter((n) => n.name.startsWith("Preview")).map((n) => n.name), ["Preview / Cyan"]);
  await send(m, "variables");
  assert.match(lastStatus(m).text, /Figma did not allow more modes, so these themes are missing: Amber/);
});

test("menu commands run without the panel and close the plugin", async () => {
  const m = start({ command: "components" });
  await waitClosed(m);
  assert.equal(m.log.ui, undefined);
  assert.equal(m.log.closed, `Built ${COMPONENTS.length} components with ${TOTAL_VARIANTS} variants on the HUD Kit page.`);
  const v = start({ command: "variables" });
  await waitClosed(v);
  assert.match(v.log.closed, /Variables ready/);
});

test("export without variables gives a clear error", async () => {
  const m = start();
  await send(m, "export");
  assert.equal(lastStatus(m).error, true);
  assert.match(lastStatus(m).text, /Run Create variables first/);
});

// The stand-in must catch the mistakes it claims to catch, or the tests above prove little.
test("the Figma stand-in rejects the usual mistakes", async () => {
  const { figma } = createFigma();
  const t = figma.createText();
  assert.throws(() => { t.characters = "x"; }, /unloaded font/);
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  t.characters = "ok";
  assert.throws(() => { t.fontName = { family: "Inter", style: "Bold" }; }, /unloaded font/);
  await assert.rejects(figma.loadFontAsync({ family: "Comic Neue", style: "Regular" }), /could not be loaded/);
  assert.throws(() => figma.variables.getLocalVariables(), /dynamic-page/);
  assert.throws(() => { figma.currentPage = figma.root.children[0]; }, /setCurrentPageAsync/);
  const c = figma.variables.createVariableCollection("C");
  assert.throws(() => figma.variables.createVariable("color.red", c, "COLOR"), /invalid variable name/);
  assert.throws(() => figma.variables.createVariable("x", c.id, "COLOR"), /collection id/);
  const a = figma.variables.createVariable("a", c, "COLOR"), b = figma.variables.createVariable("b", c, "COLOR");
  const f = figma.variables.createVariable("f", c, "FLOAT");
  assert.throws(() => figma.variables.createVariable("a", c, "COLOR"), /duplicate/);
  assert.throws(() => a.setValueForMode("nope", { r: 0, g: 0, b: 0, a: 1 }), /not in collection/);
  assert.throws(() => a.setValueForMode(c.defaultModeId, { r: 2, g: 0, b: 0, a: 1 }), /0 to 1/);
  assert.throws(() => a.setValueForMode(c.defaultModeId, figma.variables.createVariableAlias(f)), /cannot alias COLOR to FLOAT/);
  a.setValueForMode(c.defaultModeId, figma.variables.createVariableAlias(b));
  assert.throws(() => b.setValueForMode(c.defaultModeId, figma.variables.createVariableAlias(a)), /cycle/);
  const r = figma.createRectangle();
  assert.throws(() => r.setBoundVariable("strokeWeight", a), /needs a FLOAT/);
  assert.throws(() => { r.fills = [{ type: "SOLID", color: { r: 0, g: 0, b: 0, a: 0.5 } }]; }, /no alpha/);
  assert.throws(() => r.resize(0, 10), />= 0.01/);
  const e = figma.createEllipse();
  assert.throws(() => e.setBoundVariable("topLeftRadius", f), /no corner radius/);
  const k1 = figma.createComponent(), k2 = figma.createComponent();
  k1.name = "State=On"; k2.name = "Mode=Off";
  assert.throws(() => figma.combineAsVariants([k1, k2], figma.currentPage), /different properties/);
  k2.name = "On";
  assert.throws(() => figma.combineAsVariants([k1, k2], figma.currentPage), /not a variant name/);
  const p = figma.createPage();
  p._loaded = false;
  assert.throws(() => p.children, /loadAsync/);
});

// Mutation checks: break the built plugin on purpose and make sure the run fails.
async function runMutated(from, to) {
  assert.ok(code.includes(from), `bundle contains ${from}`);
  const m = createFigma();
  vm.runInNewContext(code.split(from).join(to), { figma: m.figma, __html__: "", console });
  await send(m, "components");
  return lastStatus(m);
}

test("mutation: skipping font loading is caught", async () => {
  const st = await runMutated("await figma.loadFontAsync(fn);", "");
  assert.equal(st.error, true);
  assert.match(st.text, /unloaded font/);
});

test("mutation: a synchronous API call is caught", async () => {
  const st = await runMutated("getLocalVariableCollectionsAsync()", "getLocalVariableCollections()");
  assert.equal(st.error, true);
  assert.match(st.text, /dynamic-page/);
});
