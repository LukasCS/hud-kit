// Everything the Penpot plugin does inside Penpot: token sets and themes from the token files,
// typographies, the components as variant components, a preview board, a check that reads the
// file back, and exporting the tokens back to token files. It reuses the token files and the
// component descriptions of the Figma plugin unchanged (../../tokens, ../../src).
import core from "../../tokens/core.tokens.json" with { type: "json" };
import cyan from "../../tokens/theme.cyan.tokens.json" with { type: "json" };
import amber from "../../tokens/theme.amber.tokens.json" with { type: "json" };
import { COMPONENTS, variants, type ComponentDef, type Layer, type Variant } from "../../src/components.ts";
import { loadSet, px, type Token, type TokenSet } from "../../src/tokens.ts";
import type { Board, Ellipse, LibraryComponent, LibraryTypography, Path, Rectangle, Shape, Text, Token as PToken,
  TokenSet as PTokenSet, VariantContainer } from "@penpot/plugin-types";

export const PAGE_NAME = "HUD Kit";
export const THEME_GROUP = "HUD";
export const SET_CORE = "HUD/Core";
export const SET_EFFECTS = "HUD/Effects";
export const setOfTheme = (theme: string) => `HUD/${theme}`;
export const TYPO_PATH = "HUD";
export const GLOW_TOKEN = "effect.glow";
const MARK = "hud-kit";

export function tokenSet(): TokenSet {
  return loadSet(core as Record<string, unknown>, { Cyan: cyan as Record<string, unknown>, Amber: amber as Record<string, unknown> });
}

type PType = "color" | "borderRadius" | "borderWidth" | "spacing" | "fontSizes" | "fontFamilies" | "fontWeights" | "shadow";
export interface TokenSpec { type: PType; name: string; value: string | ShadowSpec[]; description?: string }
interface ShadowSpec { color: string; offsetX: string; offsetY: string; blur: string; spread: string; inset: string }
export interface Plan {
  sets: { name: string; tokens: TokenSpec[] }[];
  themes: { name: string; sets: string[] }[];
  skipped: string[];                       // tokens Penpot has no token type for
}

/** The Penpot token type for one of our tokens, or null when Penpot has none (durations). */
export function penpotType(t: Token): PType | null {
  if (t.type === "color") return "color";
  if (t.type === "fontFamily") return "fontFamilies";
  if (t.type === "fontWeight") return "fontWeights";
  if (t.type === "duration") return null;
  if (t.path.startsWith("radius.")) return "borderRadius";
  if (t.path.startsWith("stroke.")) return "borderWidth";
  if (t.path.startsWith("space.")) return "spacing";
  if (t.path.startsWith("font.size.")) return "fontSizes";
  throw new Error(`${t.path}: no Penpot token type for this dimension`);
}

const spec = (t: Token, type: PType): TokenSpec => ({
  type, name: t.path, value: String(t.raw), ...(t.description ? { description: t.description } : {}),
});

/** What the plugin puts in Penpot: one set for the core tokens, one for effects, one per theme, and a theme per theme. */
export function plan(set: TokenSet = tokenSet()): Plan {
  const skipped: string[] = [];
  const coreTokens: TokenSpec[] = [];
  for (const t of set.core.values()) {
    const type = penpotType(t);
    if (type) coreTokens.push(spec(t, type)); else skipped.push(t.path);
  }
  const glow: TokenSpec = {
    type: "shadow", name: GLOW_TOKEN, description: "Soft light in the accent color around active elements.",
    value: [{ color: "{hud.accent}", offsetX: "0", offsetY: "0", blur: "8", spread: "0", inset: "false" }],
  };
  return {
    sets: [
      { name: SET_CORE, tokens: coreTokens },
      ...set.themes.map((th) => ({ name: setOfTheme(th.name), tokens: [...th.tokens.values()].map((t) => spec(t, penpotType(t)!)) })),
      // Last, because Penpot refuses a reference to a token that no set has yet (the glow uses hud.accent).
      { name: SET_EFFECTS, tokens: [glow] },
    ],
    themes: set.themes.map((th) => ({ name: th.name, sets: [SET_CORE, SET_EFFECTS, setOfTheme(th.name)] })),
    skipped,
  };
}

const same = (a: unknown, b: unknown) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
// Penpot keeps a font family as a list of one name, and gives a shadow back with its keys in another
// order and inset as a boolean; compare without those differences.
const norm = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 && typeof v[0] === "string" ? v[0] : v);
const canon = (v: unknown): unknown => {
  v = norm(v);
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, canon(x)]));
  return typeof v === "boolean" || typeof v === "number" ? String(v) : v;
};

export interface TokensResult { created: number; updated: number; changed: string[]; unchanged: number; stale: string[]; skipped: string[]; activeTheme: string }

/** Creates or updates the token sets and themes. Running it twice changes nothing the second time. */
export function syncTokens(p: Plan = plan()): TokensResult {
  const cat = penpot.library.local.tokens;
  const r: TokensResult = { created: 0, updated: 0, changed: [], unchanged: 0, stale: [], skipped: p.skipped, activeTheme: "" };
  for (const s of p.sets) {
    const set = cat.sets.find((x) => x.name === s.name) ?? cat.addSet({ name: s.name, active: s.name === SET_CORE });
    const wanted = new Set(s.tokens.map((t) => t.name));
    for (const t of s.tokens) {
      let tok = set.tokens.find((x) => x.name === t.name);
      if (tok && tok.type !== t.type) { tok.remove(); tok = undefined; }
      if (!tok) {
        tok = set.addToken({ type: t.type, name: t.name, value: t.value as string });
        r.created++;
      } else if (!same(tok.value, t.value) || (tok.description || "") !== (t.description ?? "")) {
        r.changed.push(`${t.name}: ${JSON.stringify(tok.value)} -> ${JSON.stringify(t.value)}`);
        tok.value = t.value as never;
        r.updated++;
      } else { r.unchanged++; continue; }
      tok.description = t.description ?? "";
    }
    for (const tok of set.tokens) if (!wanted.has(tok.name)) r.stale.push(`${s.name} ${tok.name}`);
  }
  const before = cat.themes.find((t) => t.group === THEME_GROUP && t.active)?.name;
  for (const th of p.themes) {
    const theme = cat.themes.find((t) => t.group === THEME_GROUP && t.name === th.name) ?? cat.addTheme({ group: THEME_GROUP, name: th.name });
    const has = new Set(theme.activeSets.map((s) => s.name));
    for (const name of th.sets) if (!has.has(name)) theme.addSet(cat.sets.find((x) => x.name === name)!);
    for (const s of theme.activeSets) if (!th.sets.includes(s.name)) theme.removeSet(s);
  }
  r.activeTheme = p.themes.some((t) => t.name === before) ? before! : p.themes[0]!.name;
  setTheme(r.activeTheme);
  return r;
}

/** Makes one theme of the HUD group the active one (Penpot themes apply to the whole file). */
export function setTheme(name: string) {
  const theme = penpot.library.local.tokens.themes.find((t) => t.group === THEME_GROUP && t.name === name);
  if (!theme) throw new Error(`No HUD theme called ${name}. Run Create tokens first.`);
  if (!theme.active) theme.active = true;
}

// ---- typographies ------------------------------------------------------------------------------

type TextLayer = Extract<Layer, { kind: "text" }>;
export const typographyName = (l: Pick<TextLayer, "font" | "weight" | "size">) =>
  `${l.font === "label" ? "Label" : "Number"} ${l.weight === "bold" ? "Bold" : "Regular"} ${l.size.split(".").pop()!.toUpperCase()}`;

function findFont(set: TokenSet, l: Pick<TextLayer, "font" | "weight">) {
  const family = String(set.core.get(`font.family.${l.font}`)!.value);
  const weight = String(set.core.get(`font.weight.${l.weight}`)!.value);
  // fonts.findByName matches loosely ("Inter" can give "Inter Tight"), so match the name exactly.
  const font = penpot.fonts.all.find((f) => f.name === family);
  if (!font) throw new Error(`Penpot has no font called ${family}`);
  const variant = font.variants.find((v) => v.fontWeight === weight && v.fontStyle === "normal");
  if (!variant) throw new Error(`${family} has no weight ${weight}`);
  return { font, variant };
}

/** One library typography for every font, weight and size the components use. */
export function syncTypographies(set: TokenSet = tokenSet()): Map<string, LibraryTypography> {
  const combos = new Map<string, TextLayer>();
  for (const def of COMPONENTS) for (const v of variants(def)) for (const l of def.build(v)) {
    if (l.kind === "text") combos.set(typographyName(l), l);
  }
  const lib = penpot.library.local;
  const out = new Map<string, LibraryTypography>();
  for (const [name, l] of [...combos].sort(([a], [b]) => a.localeCompare(b))) {
    const t = lib.typographies.find((x) => x.path === TYPO_PATH && x.name === name) ?? lib.createTypography();
    t.name = name;
    t.path = TYPO_PATH;
    const { font, variant } = findFont(set, l);
    t.setFont(font, variant);
    t.fontSize = String(px(set.core.get(l.size)!.value));
    out.set(name, t);
  }
  return out;
}

// ---- components --------------------------------------------------------------------------------

/** A polygon from the component data as an SVG path, relative to its own box. */
export function polygonPath(points: 3 | 4, w: number, h: number): string {
  if (points === 3) return `M ${w / 2} 0 L ${w} ${h} L 0 ${h} Z`;
  return `M ${w / 2} 0 L ${w} ${h / 2} L ${w / 2} ${h} L 0 ${h / 2} Z`;
}

interface Ctx { tokens: Map<string, PToken>; typos: Map<string, LibraryTypography>; set: TokenSet }

function tokenByName(ctx: Ctx, name: string) {
  const t = ctx.tokens.get(name);
  if (!t) throw new Error(`No token ${name} in the HUD sets. Run Create tokens first.`);
  return t;
}

function placeIn(board: Board, s: Shape, l: Layer) {
  board.appendChild(s);
  s.bringToFront();          // the component data lists layers bottom first; each new layer goes on top
  s.parentX = l.x;
  s.parentY = l.y;
}

function drawLayer(ctx: Ctx, board: Board, l: Layer): Shape {
  if (l.kind === "text") {
    const t = penpot.createText(l.text);
    if (!t) throw new Error(`Penpot did not create the text ${l.name}`);
    t.name = l.name;
    t.growType = "fixed";
    placeIn(board, t, l);
    t.resize(l.w, l.h);
    t.align = (l.align ?? "LEFT").toLowerCase() as "left" | "center" | "right";
    t.verticalAlign = "center";
    ctx.typos.get(typographyName(l))!.applyToText(t);
    t.applyToken(tokenByName(ctx, `font.family.${l.font}`), ["fontFamilies"]);
    t.applyToken(tokenByName(ctx, `font.weight.${l.weight}`), ["fontWeight"]);
    t.applyToken(tokenByName(ctx, l.size), ["fontSize"]);
    t.fills = [{ fillColor: "#000000", fillOpacity: 1 }];
    t.applyToken(tokenByName(ctx, l.fill), ["fill"]);
    if (l.opacity !== undefined) t.opacity = l.opacity;
    return t;
  }
  const s: Rectangle | Ellipse | Path =
    l.kind === "rect" ? penpot.createRectangle() : l.kind === "ellipse" ? penpot.createEllipse() : penpot.createPath();
  s.name = l.name;
  if (l.kind === "polygon") (s as Path).d = polygonPath(l.points ?? 4, l.w, l.h);
  placeIn(board, s, l);
  if (l.kind !== "polygon") s.resize(l.w, l.h);
  s.fills = l.fill ? [{ fillColor: "#000000", fillOpacity: 1 }] : [];
  s.strokes = l.stroke ? [{ strokeColor: "#000000", strokeOpacity: 1, strokeStyle: "solid", strokeAlignment: "center",
    strokeWidth: l.strokeWidth ? px(ctx.set.core.get(l.strokeWidth)!.value) : 1 }] : [];
  if (l.fill) s.applyToken(tokenByName(ctx, l.fill), ["fill"]);
  if (l.stroke) {
    s.applyToken(tokenByName(ctx, l.stroke), ["strokeColor"]);
    if (l.strokeWidth) s.applyToken(tokenByName(ctx, l.strokeWidth), ["strokeWidth"]);
  }
  if (l.radius && l.kind === "rect") {
    s.applyToken(tokenByName(ctx, l.radius), ["borderRadiusTopLeft", "borderRadiusTopRight", "borderRadiusBottomRight", "borderRadiusBottomLeft"]);
  }
  if (l.opacity !== undefined) s.opacity = l.opacity;
  return s;
}

function drawVariant(ctx: Ctx, def: ComponentDef, v: Variant, x: number, y: number): Board {
  const b = penpot.createBoard();
  b.name = Object.values(v).join(", ");
  b.x = x; b.y = y;
  b.resize(def.size.w, def.size.h);
  b.fills = [];
  b.clipContent = false;
  for (const l of def.build(v)) drawLayer(ctx, b, l);
  return b;
}

export interface BuildResult { containers: number; variants: number; layers: number; previews: number; tokens: TokensResult }

/** Builds every component as a component with variants on the "HUD Kit" page, replacing an earlier build. */
export async function buildComponents(set: TokenSet = tokenSet(), log: (s: string) => void = () => {}): Promise<BuildResult> {
  const tokens = syncTokens(plan(set));
  const typos = syncTypographies(set);
  const ctx: Ctx = { set, typos, tokens: new Map() };
  for (const s of penpot.library.local.tokens.sets) {
    if (s.name.startsWith("HUD/")) for (const t of s.tokens) if (!ctx.tokens.has(t.name)) ctx.tokens.set(t.name, t);
  }
  let page = penpot.currentFile?.pages.find((p) => p.name === PAGE_NAME);
  if (!page) { page = penpot.createPage(); page.name = PAGE_NAME; }
  await penpot.openPage(page);
  const old = (page.root as Board).children.filter((s) => s.getPluginData(MARK) === "1");
  for (const s of old) s.remove();
  for (const c of penpot.library.local.components) if (c.getPluginData(MARK) === "1" && !c.mainInstance()) c.remove();
  if (old.length) log(`Removed ${old.length} boards of an earlier build.`);

  const r: BuildResult = { containers: 0, variants: 0, layers: 0, previews: 0, tokens };
  const glow = tokenByName(ctx, GLOW_TOKEN);
  const defaults: LibraryComponent[] = [];
  let y = 0;
  for (const def of COMPONENTS) {
    const gap = 16, perRow = Math.max(1, Math.floor(1000 / (def.size.w + gap)));
    const vs = variants(def);
    const boards = vs.map((v, i) => drawVariant(ctx, def, v, gap + (i % perRow) * (def.size.w + gap), y + gap + Math.floor(i / perRow) * (def.size.h + gap)));
    r.layers += boards.reduce((n, b) => n + b.children.length, 0);
    const comps = boards.map((b) => { const c = penpot.library.local.createComponent([b]); c.setPluginData(MARK, "1"); return c; });
    const container = penpot.createVariantFromComponents(boards);
    container.name = def.name;
    container.setPluginData(MARK, "1");
    const props = Object.keys(def.props);
    const vinfo = container.variants;
    if (!vinfo) throw new Error(`${def.name}: Penpot did not make a variant container`);
    vinfo.renameProperty(0, props[0]!);
    for (let i = 1; i < props.length; i++) { vinfo.addProperty(); vinfo.renameProperty(i, props[i]!); }
    const byBoard = new Map(vinfo.variantComponents().map((c) => [c.mainInstance().id, c]));
    boards.forEach((b, i) => {
      const comp = byBoard.get(b.id);
      if (!comp || !comp.isVariant()) throw new Error(`${def.name}: variant ${b.name} is not in the container`);
      props.forEach((p, k) => comp.setVariantProperty(k, vs[i]![p]!));
      comp.annotation = def.description;
    });
    if (def.name === "Button") {
      boards.forEach((b, i) => { if (vs[i]!.Variant === "Primary" && vs[i]!.State !== "Disabled") b.applyToken(glow, ["shadow"]); });
    }
    defaults.push(byBoard.get(boards[0]!.id) ?? comps[0]!);
    // Penpot lays the variants out inside the container; place the container below the previous one.
    container.x = 0; container.y = y;
    y += container.height + 56;
    r.containers++;
    r.variants += boards.length;
    log(`${def.name}: ${boards.length} variants, properties ${props.join(", ")}.`);
  }

  // One preview with the default variant of each component. Penpot themes apply to the whole
  // file, so there is one preview and the theme switch changes it (Figma had one frame per mode).
  const preview = penpot.createBoard();
  preview.name = "Preview";
  preview.setPluginData(MARK, "1");
  preview.x = 1100; preview.y = 0;
  preview.fills = [{ fillColor: "#000000", fillOpacity: 1 }];
  preview.applyToken(tokenByName(ctx, "hud.surface-solid"), ["fill"]);
  let py = 24, pw = 0;
  for (const c of defaults) {
    const inst = c.instance();
    preview.appendChild(inst);
    inst.bringToFront();
    inst.parentX = 24; inst.parentY = py;
    py += inst.height + 16;
    pw = Math.max(pw, inst.width);
  }
  preview.resize(pw + 48, py + 8);
  r.previews = 1;
  return r;
}

// ---- reading the file back ---------------------------------------------------------------------

export interface Check { name: string; ok: boolean; detail: string }

/** Reads the Penpot file back and compares it with the token files and the component data. */
export async function checkBuild(set: TokenSet = tokenSet()): Promise<{ checks: Check[]; bound: number }> {
  const checks: Check[] = [];
  const add = (name: string, problems: string[], okDetail: string) =>
    checks.push({ name, ok: problems.length === 0, detail: problems.length ? problems.slice(0, 5).join("; ") + (problems.length > 5 ? ` (+${problems.length - 5} more)` : "") : okDetail });
  const p = plan(set);
  const cat = penpot.library.local.tokens;

  const tokenProblems: string[] = [];
  let tokenCount = 0;
  for (const s of p.sets) {
    const got = cat.sets.find((x) => x.name === s.name);
    if (!got) { tokenProblems.push(`no set ${s.name}`); continue; }
    for (const t of s.tokens) {
      tokenCount++;
      const g = got.tokens.find((x) => x.name === t.name);
      if (!g) tokenProblems.push(`${s.name}: no ${t.name}`);
      else if (g.type !== t.type) tokenProblems.push(`${t.name}: type ${g.type}, expected ${t.type}`);
      else if (!same(g.value, t.value)) tokenProblems.push(`${t.name}: value ${JSON.stringify(g.value)}, expected ${JSON.stringify(t.value)}`);
    }
  }
  add("token sets", tokenProblems, `${p.sets.length} sets, ${tokenCount} tokens, values as in the token files (${p.skipped.length} durations have no Penpot type)`);

  const themeProblems: string[] = [];
  for (const th of p.themes) {
    const got = cat.themes.find((t) => t.group === THEME_GROUP && t.name === th.name);
    if (!got) { themeProblems.push(`no theme ${th.name}`); continue; }
    const names = got.activeSets.map((s) => s.name).sort();
    if (JSON.stringify(names) !== JSON.stringify([...th.sets].sort())) themeProblems.push(`${th.name} uses ${names.join(", ")}`);
  }
  add("themes", themeProblems, `${p.themes.map((t) => t.name).join(" and ")} in group ${THEME_GROUP}`);

  const typoProblems: string[] = [];
  const typos = penpot.library.local.typographies.filter((t) => t.path === TYPO_PATH);
  const wantTypos = new Map<string, TextLayer>();
  for (const def of COMPONENTS) for (const v of variants(def)) for (const l of def.build(v)) if (l.kind === "text") wantTypos.set(typographyName(l), l);
  for (const [name, l] of wantTypos) {
    const t = typos.find((x) => x.name === name);
    if (!t) { typoProblems.push(`no typography ${name}`); continue; }
    const fam = String(set.core.get(`font.family.${l.font}`)!.value);
    if (t.fontFamily !== fam) typoProblems.push(`${name}: font ${t.fontFamily}`);
    if (Number(t.fontWeight) !== Number(set.core.get(`font.weight.${l.weight}`)!.value)) typoProblems.push(`${name}: weight ${t.fontWeight}`);
    if (Number(t.fontSize) !== px(set.core.get(l.size)!.value)) typoProblems.push(`${name}: size ${t.fontSize}`);
  }
  add("typographies", typoProblems, `${wantTypos.size} typographies with the right font, weight and size`);

  const page = penpot.currentFile?.pages.find((x) => x.name === PAGE_NAME);
  if (!page) { add("components", ["no HUD Kit page"], ""); return { checks, bound: 0 }; }
  await penpot.openPage(page);
  const compProblems: string[] = [];
  let bound = 0, variantCount = 0, layerCount = 0;
  const root = page.root as Board;
  const containers = root.children.filter((s): s is VariantContainer => s.type === "board" && (s as Board).isVariantContainer());
  if (containers.length !== COMPONENTS.length) compProblems.push(`${containers.length} variant containers, expected ${COMPONENTS.length}`);
  for (const def of COMPONENTS) {
    const c = containers.find((x) => x.name === def.name);
    if (!c) { compProblems.push(`no ${def.name}`); continue; }
    const props = Object.keys(def.props);
    if (JSON.stringify(c.variants?.properties) !== JSON.stringify(props)) compProblems.push(`${def.name}: properties ${c.variants?.properties}`);
    // Penpot names every variant board after the component; the property values say which variant it is.
    const keyOf = (x: Shape) => { const comp = x.component(); return comp?.isVariant() ? props.map((k) => comp.variantProps[k]).join(", ") : ""; };
    for (const v of variants(def)) {
      const vname = props.map((k) => v[k]).join(", ");
      const b = c.children.find((x) => keyOf(x) === vname) as Board | undefined;
      if (!b) { compProblems.push(`${def.name}: no variant ${vname}`); continue; }
      variantCount++;
      if (Math.round(b.width) !== def.size.w || Math.round(b.height) !== def.size.h) compProblems.push(`${def.name} ${vname}: size ${b.width}x${b.height}`);
      const layers = def.build(v);
      // Order by stacking position, bottom layer first, as the component data lists them.
      const kids = [...b.children].sort((x, y) => x.parentIndex - y.parentIndex);
      if (kids.length !== layers.length) { compProblems.push(`${def.name} ${vname}: ${kids.length} layers, expected ${layers.length}`); continue; }
      layers.forEach((l, i) => {
        const n = kids[i]!;
        const where = `${def.name} ${vname} ${l.name}`;
        layerCount++;
        if (n.name !== l.name) compProblems.push(`${where}: named ${n.name}`);
        const type = { rect: "rectangle", ellipse: "ellipse", polygon: "path", text: "text" }[l.kind];
        if (n.type !== type) compProblems.push(`${where}: ${n.type}, expected ${type}`);
        if ([n.parentX, n.parentY, n.width, n.height].map(Math.round).join() !== [l.x, l.y, l.w, l.h].join()) {
          compProblems.push(`${where}: at ${[n.parentX, n.parentY, n.width, n.height].map(Math.round).join(",")}, expected ${[l.x, l.y, l.w, l.h].join(",")}`);
        }
        const want: Record<string, string> = {};
        if (l.fill) want.fill = l.fill;
        if (l.kind === "text") {
          want.fontFamilies = `font.family.${l.font}`; want.fontWeight = `font.weight.${l.weight}`; want.fontSize = l.size;
        } else {
          if (l.stroke) want.strokeColor = l.stroke;
          if (l.stroke && l.strokeWidth) want.strokeWidth = l.strokeWidth;
          if (l.radius && l.kind === "rect") for (const k of ["borderRadiusTopLeft", "borderRadiusTopRight", "borderRadiusBottomRight", "borderRadiusBottomLeft"]) want[k] = l.radius;
        }
        const got = n.tokens as Record<string, string>;
        for (const [k, tok] of Object.entries(want)) {
          if (got[k] !== tok) compProblems.push(`${where}: ${k} bound to ${got[k] ?? "nothing"}, expected ${tok}`);
          else bound++;
        }
        if (l.kind !== "text") {
          if (n.fills !== "mixed" && (n.fills?.length ?? 0) !== (l.fill ? 1 : 0)) compProblems.push(`${where}: ${n.fills?.length} fills`);
          if ((n.strokes?.length ?? 0) !== (l.stroke ? 1 : 0)) compProblems.push(`${where}: ${n.strokes?.length} strokes`);
        } else if ((n as Text).characters !== l.text) compProblems.push(`${where}: text ${(n as Text).characters}`);
        if (l.opacity !== undefined && Math.abs(n.opacity - l.opacity) > 0.001) compProblems.push(`${where}: opacity ${n.opacity}`);
      });
    }
  }
  add("components", compProblems, `${containers.length} components, ${variantCount} variants, ${layerCount} layers, ${bound} token bindings as in the component data`);

  const button = containers.find((x) => x.name === "Button");
  const variantOf = (x: Shape) => { const comp = x.component(); return comp?.isVariant() ? Object.values(comp.variantProps).join(", ") : x.name; };
  const glowing = button ? button.children.filter((b) => (b.tokens as Record<string, string>).shadow === GLOW_TOKEN).map(variantOf).sort() : [];
  add("glow", JSON.stringify(glowing) === JSON.stringify(["Primary, Default", "Primary, Hover"]) ? [] : [`glow on ${glowing.join(" / ") || "nothing"}`],
    "the glow shadow token is on Button Primary Default and Primary Hover");

  const preview = root.children.find((s) => s.name === "Preview" && s.getPluginData(MARK) === "1") as Board | undefined;
  const pv = preview ? [...preview.children].sort((x, y) => x.parentIndex - y.parentIndex).map((s) => s.isComponentInstance() ? s.componentRefShape()?.parent?.name ?? s.name : `not an instance: ${s.name}`) : [];
  add("preview", JSON.stringify(pv) === JSON.stringify(COMPONENTS.map((d) => d.name)) ? [] : [`preview holds ${pv.join(", ") || "nothing"}`],
    `one preview board with an instance of each of the ${COMPONENTS.length} components`);
  return { checks, bound };
}

// ---- exporting ---------------------------------------------------------------------------------

/** Reads the HUD token sets back into token files (DTCG), so edits made in Penpot can go back to code. */
export function exportTokens(): { core: Record<string, unknown>; themes: Record<string, Record<string, unknown>> } {
  const cat = penpot.library.local.tokens;
  const coreSet = cat.sets.find((s) => s.name === SET_CORE);
  if (!coreSet) throw new Error("No HUD Kit tokens in this file. Run Create tokens first.");
  const put = (tree: Record<string, unknown>, path: string, leaf: Record<string, unknown>) => {
    const parts = path.split(".");
    let node = tree;
    for (const p of parts.slice(0, -1)) node = (node[p] ??= {}) as Record<string, unknown>;
    node[parts.at(-1)!] = leaf;
  };
  const leaf = (t: PToken): Record<string, unknown> | null => {
    const v = norm(t.value);
    const type = { color: "color", borderRadius: "dimension", borderWidth: "dimension", spacing: "dimension", fontSizes: "dimension",
      fontFamilies: "fontFamily", fontWeights: "fontWeight" }[t.type as string];
    if (!type) return null;                    // the glow shadow has no place in the DTCG files
    const isRef = typeof v === "string" && /^\{[^{}]+\}$/.test(v);
    const out: Record<string, unknown> = { $type: type, $value: type === "fontWeight" && !isRef ? Number(v) : v };
    if (t.description) out.$description = t.description;
    return out;
  };
  const tree = (s: PTokenSet) => {
    const out: Record<string, unknown> = {};
    for (const t of s.tokens) { const l = leaf(t); if (l) put(out, t.name, l); }
    return out;
  };
  const themes: Record<string, Record<string, unknown>> = {};
  for (const th of cat.themes.filter((t) => t.group === THEME_GROUP)) {
    const own = cat.sets.find((s) => s.name === setOfTheme(th.name));
    if (own) themes[th.name.toLowerCase()] = tree(own);
  }
  return { core: tree(coreSet), themes };
}
