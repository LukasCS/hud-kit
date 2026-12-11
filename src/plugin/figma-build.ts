// Everything the plugin does inside Figma: variables and modes from the tokens, text and effect
// styles, the components as component sets with variants, preview frames, and exporting the
// variables back to token files.
import core from "../../tokens/core.tokens.json" with { type: "json" };
import cyan from "../../tokens/theme.cyan.tokens.json" with { type: "json" };
import amber from "../../tokens/theme.amber.tokens.json" with { type: "json" };
import { COMPONENTS, variantName, variants, type ComponentDef, type Layer, type Variant } from "../components.ts";
import { fromFigmaName, hexToRgba, loadSet, px, rgbaToHex, toFigmaName, type Token, type TokenSet } from "../tokens.ts";

export const CORE_COLLECTION = "HUD Core";
export const THEME_COLLECTION = "HUD Theme";
export const PAGE_NAME = "HUD Kit";
const MARK = "hud-kit";

export function tokenSet(): TokenSet {
  return loadSet(core as Record<string, unknown>, { Cyan: cyan as Record<string, unknown>, Amber: amber as Record<string, unknown> });
}

const RESOLVED: Partial<Record<Token["type"], VariableResolvedDataType>> = {
  color: "COLOR", dimension: "FLOAT", fontFamily: "STRING", fontWeight: "FLOAT",
};

function scopesFor(t: Token): VariableScope[] {
  const p = t.path;
  if (p.startsWith("color.")) return [];                       // primitives: use the theme colors instead
  if (p.startsWith("radius.")) return ["CORNER_RADIUS"];
  if (p.startsWith("space.")) return ["GAP", "WIDTH_HEIGHT"];
  if (p.startsWith("stroke.")) return ["STROKE_FLOAT"];
  if (p.startsWith("font.size.")) return ["FONT_SIZE"];
  if (p.startsWith("font.family.")) return ["FONT_FAMILY"];
  if (p.startsWith("font.weight.")) return ["FONT_WEIGHT"];
  return ["ALL_SCOPES"];
}

function figmaValue(t: Token): VariableValue {
  if (t.type === "color") return hexToRgba(String(t.value));
  if (t.type === "dimension") return px(t.value);
  if (t.type === "fontWeight") return Number(t.value);
  return String(t.value);
}

export interface Vars {
  core: VariableCollection;
  theme: VariableCollection;
  byPath: Map<string, Variable>;      // "color.cyan.500" or "hud.accent" -> variable
  modes: Map<string, string>;         // theme name -> modeId
  created: number;
  updated: number;
  skipped: string[];                  // tokens Figma has no variable type for
  stale: string[];                    // variables in our collections that no token defines any more
  missingModes: string[];             // themes Figma would not add a mode for
}

async function collection(name: string): Promise<VariableCollection> {
  const all = await figma.variables.getLocalVariableCollectionsAsync();
  return all.find((c) => c.name === name) ?? figma.variables.createVariableCollection(name);
}

/** Creates or updates the variables. Running it twice changes nothing the second time. */
export async function syncVariables(set: TokenSet = tokenSet()): Promise<Vars> {
  const coreCol = await collection(CORE_COLLECTION);
  const themeCol = await collection(THEME_COLLECTION);
  coreCol.renameMode(coreCol.modes[0]!.modeId, "Value");
  const modes = new Map<string, string>();
  const missingModes: string[] = [];
  set.themes.forEach((t, i) => {
    const found = themeCol.modes.find((m) => m.name === t.name);
    if (found) modes.set(t.name, found.modeId);
    else if (i === 0) { themeCol.renameMode(themeCol.modes[0]!.modeId, t.name); modes.set(t.name, themeCol.modes[0]!.modeId); }
    else {
      try { modes.set(t.name, themeCol.addMode(t.name)); }
      catch { missingModes.push(t.name); }   // Figma plans limit how many modes a collection may have
    }
  });

  const existing = new Map<string, Variable>();
  for (const v of await figma.variables.getLocalVariablesAsync()) existing.set(`${v.variableCollectionId}|${v.name}`, v);
  const out: Vars = { core: coreCol, theme: themeCol, byPath: new Map(), modes, created: 0, updated: 0, skipped: [], stale: [], missingModes };
  const want = new Set<string>();

  const get = (col: VariableCollection, t: Token, type: VariableResolvedDataType): Variable => {
    const name = toFigmaName(t.path);
    want.add(`${col.id}|${name}`);
    const old = existing.get(`${col.id}|${name}`);
    if (old && old.resolvedType !== type) throw new Error(`variable ${name} exists with type ${old.resolvedType}, the token needs ${type}`);
    if (old) { out.updated++; return old; }
    out.created++;
    return figma.variables.createVariable(name, col, type);
  };

  const coreMode = coreCol.modes[0]!.modeId;
  for (const t of set.core.values()) {
    const type = RESOLVED[t.type];
    if (!type) { out.skipped.push(t.path); continue; }
    const v = get(coreCol, t, type);
    v.setValueForMode(coreMode, figmaValue(t));
    v.scopes = scopesFor(t);
    v.hiddenFromPublishing = t.path.startsWith("color.");
    if (t.description) v.description = t.description;
    out.byPath.set(t.path, v);
  }
  const first = set.themes[0]!;
  for (const t of first.tokens.values()) {
    const v = get(themeCol, t, RESOLVED[t.type]!);
    v.scopes = ["ALL_FILLS", "STROKE_COLOR", "EFFECT_COLOR"];
    if (t.description) v.description = t.description;
    for (const theme of set.themes) {
      if (!modes.has(theme.name)) continue;
      const tt = theme.tokens.get(t.path)!;
      const target = tt.ref ? out.byPath.get(tt.ref) : undefined;
      v.setValueForMode(modes.get(theme.name)!, target ? figma.variables.createVariableAlias(target) : figmaValue(tt));
    }
    out.byPath.set(t.path, v);
  }
  for (const [key, v] of existing) {
    if ((key.startsWith(`${coreCol.id}|`) || key.startsWith(`${themeCol.id}|`)) && !want.has(key)) out.stale.push(v.name);
  }
  return out;
}

const STYLE_NAME: Record<string, string> = { regular: "Regular", bold: "Bold" };
const fontName = (set: TokenSet, font: "label" | "value", weight: "regular" | "bold"): FontName => ({
  family: String(set.core.get(`font.family.${font}`)!.value),
  style: STYLE_NAME[weight] ?? (Number(set.core.get(`font.weight.${weight}`)!.value) >= 600 ? "Bold" : "Regular"),
});

/** Text styles for every font, weight and size the components use, and one glow effect style. */
export async function syncStyles(vars: Vars, set: TokenSet = tokenSet()) {
  const combos = new Map<string, { font: "label" | "value"; weight: "regular" | "bold"; size: string }>();
  for (const def of COMPONENTS) for (const v of variants(def)) for (const l of def.build(v)) {
    if (l.kind === "text") combos.set(textStyleName(l.font, l.weight, l.size), { font: l.font, weight: l.weight, size: l.size });
  }
  const texts = new Map((await figma.getLocalTextStylesAsync()).map((s) => [s.name, s]));
  const styles = new Map<string, TextStyle>();
  for (const [name, c] of combos) {
    const fn = fontName(set, c.font, c.weight);
    await figma.loadFontAsync(fn);
    const s = texts.get(name) ?? figma.createTextStyle();
    s.name = name;
    s.fontName = fn;
    s.fontSize = px(set.core.get(c.size)!.value);
    s.setBoundVariable("fontSize", vars.byPath.get(c.size)!);
    styles.set(name, s);
  }
  const effects = await figma.getLocalEffectStylesAsync();
  const glow = effects.find((s) => s.name === "HUD/Glow") ?? figma.createEffectStyle();
  glow.name = "HUD/Glow";
  glow.description = "Soft light in the accent color around active elements.";
  const base: DropShadowEffect = { type: "DROP_SHADOW", color: { r: 0, g: 0.85, b: 0.94, a: 0.6 }, offset: { x: 0, y: 0 },
    radius: 8, spread: 0, visible: true, blendMode: "NORMAL" };
  glow.effects = [figma.variables.setBoundVariableForEffect(base, "color", vars.byPath.get("hud.accent")!)];
  return { text: styles, glow };
}

export const textStyleName = (font: string, weight: string, size: string) =>
  `HUD/${font === "label" ? "Label" : "Number"} ${weight === "bold" ? "Bold" : "Regular"} ${size.split(".").pop()!.toUpperCase()}`;

function solid(vars: Vars, path: string): SolidPaint {
  const v = vars.byPath.get(path);
  if (!v) throw new Error(`no variable for ${path}`);
  return figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", v);
}

async function drawLayer(l: Layer, vars: Vars, styles: Map<string, TextStyle>, set: TokenSet): Promise<SceneNode> {
  if (l.kind === "text") {
    const t = figma.createText();
    t.name = l.name;
    t.fontName = fontName(set, l.font, l.weight);
    t.characters = l.text;
    t.textAutoResize = "NONE";
    t.resize(l.w, l.h);
    t.x = l.x; t.y = l.y;
    t.textAlignHorizontal = l.align ?? "LEFT";
    t.textAlignVertical = "CENTER";
    await t.setTextStyleIdAsync(styles.get(textStyleName(l.font, l.weight, l.size))!.id);
    t.fills = [solid(vars, l.fill)];
    if (l.opacity !== undefined) t.opacity = l.opacity;
    return t;
  }
  const node = l.kind === "rect" ? figma.createRectangle() : l.kind === "ellipse" ? figma.createEllipse() : figma.createPolygon();
  if (node.type === "POLYGON") node.pointCount = l.points ?? 4;
  node.name = l.name;
  node.resize(l.w, l.h);
  node.x = l.x; node.y = l.y;
  node.fills = l.fill ? [solid(vars, l.fill)] : [];
  node.strokes = l.stroke ? [solid(vars, l.stroke)] : [];
  if (l.stroke && l.strokeWidth) {
    node.strokeAlign = "CENTER";
    node.strokeWeight = px(set.core.get(l.strokeWidth)!.value);
    node.setBoundVariable("strokeWeight", vars.byPath.get(l.strokeWidth)!);
  }
  if (l.radius && node.type === "RECTANGLE") {
    for (const corner of ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"] as const) {
      node.setBoundVariable(corner, vars.byPath.get(l.radius)!);
    }
  }
  if (l.opacity !== undefined) node.opacity = l.opacity;
  return node;
}

async function drawVariant(def: ComponentDef, v: Variant, vars: Vars, styles: Map<string, TextStyle>, set: TokenSet): Promise<ComponentNode> {
  const c = figma.createComponent();
  c.name = variantName(v);
  c.resize(def.size.w, def.size.h);
  c.fills = [];
  c.clipsContent = false;
  for (const l of def.build(v)) c.appendChild(await drawLayer(l, vars, styles, set));
  return c;
}

export interface BuildResult { sets: ComponentSetNode[]; variants: number; previews: FrameNode[] }

/** Builds every component as a component set on the "HUD Kit" page, replacing an earlier build. */
export async function buildComponents(set: TokenSet = tokenSet()): Promise<BuildResult & { vars: Vars }> {
  const vars = await syncVariables(set);
  const { text: styles, glow } = await syncStyles(vars, set);
  let page = figma.root.children.find((p) => p.name === PAGE_NAME);
  if (!page) { page = figma.createPage(); page.name = PAGE_NAME; }
  await page.loadAsync();
  await figma.setCurrentPageAsync(page);
  for (const n of [...page.children]) if (n.getPluginData(MARK) === "1") n.remove();

  const sets: ComponentSetNode[] = [];
  let y = 0, count = 0;
  for (const def of COMPONENTS) {
    const comps: ComponentNode[] = [];
    for (const v of variants(def)) comps.push(await drawVariant(def, v, vars, styles, set));
    const cs = figma.combineAsVariants(comps, page);
    cs.name = def.name;
    cs.description = def.description;
    const gap = 16, perRow = Math.max(1, Math.floor(1000 / (def.size.w + gap)));
    comps.forEach((c, i) => { c.x = gap + (i % perRow) * (def.size.w + gap); c.y = gap + Math.floor(i / perRow) * (def.size.h + gap); });
    const rows = Math.ceil(comps.length / perRow), cols = Math.min(perRow, comps.length);
    cs.resizeWithoutConstraints(gap + cols * (def.size.w + gap), gap + rows * (def.size.h + gap));
    cs.x = 0; cs.y = y;
    cs.setPluginData(MARK, "1");
    if (def.name === "Button") {
      for (const c of comps) if (c.name.startsWith("Variant=Primary") && !c.name.endsWith("Disabled")) await c.setEffectStyleIdAsync(glow.id);
    }
    y += cs.height + 40;
    count += comps.length;
    sets.push(cs);
  }

  const previews: FrameNode[] = [];
  let x = 1100;
  for (const theme of set.themes.filter((t) => vars.modes.has(t.name))) {
    const f = figma.createFrame();
    f.name = `Preview / ${theme.name}`;
    f.fills = [solid(vars, "hud.surface-solid")];
    f.layoutMode = "VERTICAL";
    f.itemSpacing = 16;
    f.paddingTop = f.paddingBottom = f.paddingLeft = f.paddingRight = 24;
    f.primaryAxisSizingMode = "AUTO";
    f.counterAxisSizingMode = "AUTO";
    for (const cs of sets) f.appendChild(cs.defaultVariant.createInstance());
    f.setExplicitVariableModeForCollection(vars.theme, vars.modes.get(theme.name)!);
    f.x = x; f.y = 0;
    f.setPluginData(MARK, "1");
    page.appendChild(f);
    previews.push(f);
    x += 400;
  }
  return { sets, variants: count, previews, vars };
}

/** Reads the variables back into token files (DTCG), so edits made in Figma can go back to code. */
export async function exportTokens(): Promise<{ core: Record<string, unknown>; themes: Record<string, Record<string, unknown>> }> {
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const coreCol = cols.find((c) => c.name === CORE_COLLECTION);
  const themeCol = cols.find((c) => c.name === THEME_COLLECTION);
  if (!coreCol || !themeCol) throw new Error("No HUD Kit variables in this file. Run Create variables first.");
  const put = (tree: Record<string, unknown>, path: string, leaf: Record<string, unknown>) => {
    const parts = path.split(".");
    let node = tree;
    for (const p of parts.slice(0, -1)) node = (node[p] ??= {}) as Record<string, unknown>;
    node[parts.at(-1)!] = leaf;
  };
  const toToken = async (v: Variable, value: VariableValue): Promise<Record<string, unknown>> => {
    const path = fromFigmaName(v.name);
    if (typeof value === "object" && value !== null && "type" in value && value.type === "VARIABLE_ALIAS") {
      const target = await figma.variables.getVariableByIdAsync(value.id);
      if (!target) throw new Error(`${v.name} points to a missing variable`);
      return { $type: typeOf(target), $value: `{${fromFigmaName(target.name)}}` };
    }
    if (v.resolvedType === "COLOR") return { $type: "color", $value: rgbaToHex(value as RGBA) };
    if (v.resolvedType === "STRING") return { $type: "fontFamily", $value: value };
    if (path.startsWith("font.weight.")) return { $type: "fontWeight", $value: value };
    return { $type: "dimension", $value: `${value}px` };
  };
  const typeOf = (v: Variable) => v.resolvedType === "COLOR" ? "color" : v.resolvedType === "STRING" ? "fontFamily"
    : fromFigmaName(v.name).startsWith("font.weight.") ? "fontWeight" : "dimension";
  const out = { core: {} as Record<string, unknown>, themes: {} as Record<string, Record<string, unknown>> };
  const vars = await figma.variables.getLocalVariablesAsync();
  for (const v of vars.filter((x) => x.variableCollectionId === coreCol.id)) {
    const leaf = await toToken(v, v.valuesByMode[coreCol.modes[0]!.modeId]!);
    if (v.description) leaf.$description = v.description;
    put(out.core, fromFigmaName(v.name), leaf);
  }
  for (const m of themeCol.modes) {
    const tree: Record<string, unknown> = {};
    for (const v of vars.filter((x) => x.variableCollectionId === themeCol.id)) {
      const leaf = await toToken(v, v.valuesByMode[m.modeId]!);
      if (v.description) leaf.$description = v.description;
      put(tree, fromFigmaName(v.name), leaf);
    }
    out.themes[m.name.toLowerCase()] = tree;
  }
  return out;
}
