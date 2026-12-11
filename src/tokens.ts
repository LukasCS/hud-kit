// Design tokens in the W3C Design Tokens (DTCG) format: load, flatten, resolve references, check.
// Shared by the build script, the SVG renderer and the Figma plugin.

export type TokenType = "color" | "dimension" | "fontFamily" | "fontWeight" | "duration";
export interface Token {
  path: string;            // "color.cyan.500"
  type: TokenType;
  raw: string | number;    // as written, may be a reference "{color.cyan.500}"
  ref?: string;            // referenced path when raw is a reference
  value: string | number;  // resolved value
  description?: string;
}
export type TokenMap = Map<string, Token>;
export interface RGBA { r: number; g: number; b: number; a: number }

const REF = /^\{([^{}]+)\}$/;
const CHECKS: Record<TokenType, (v: unknown) => boolean> = {
  color: (v) => typeof v === "string" && /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(v),
  dimension: (v) => typeof v === "string" && /^\d+(\.\d+)?px$/.test(v),
  fontFamily: (v) => typeof v === "string" && v.trim().length > 0,
  fontWeight: (v) => typeof v === "number" && v >= 1 && v <= 1000,
  duration: (v) => typeof v === "string" && /^\d+ms$/.test(v),
};

export class TokenError extends Error {}

/** Flattens a DTCG tree. Group `$type` is inherited by children. */
export function flatten(tree: Record<string, unknown>, source = "tokens"): TokenMap {
  const out: TokenMap = new Map();
  const walk = (node: Record<string, unknown>, path: string[], inherited?: TokenType) => {
    const type = (node.$type as TokenType | undefined) ?? inherited;
    if ("$value" in node) {
      if (!type || !(type in CHECKS)) throw new TokenError(`${source}: ${path.join(".")} has no known $type`);
      const raw = node.$value as string | number;
      const m = typeof raw === "string" ? REF.exec(raw) : null;
      out.set(path.join("."), { path: path.join("."), type, raw, ref: m?.[1], value: raw,
        description: node.$description as string | undefined });
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (k.startsWith("$")) continue;
      if (!/^[a-z0-9-]+$/.test(k)) throw new TokenError(`${source}: bad token name "${k}" in ${path.join(".") || "(root)"}`);
      if (typeof v !== "object" || v === null) throw new TokenError(`${source}: ${[...path, k].join(".")} is not a group or token`);
      walk(v as Record<string, unknown>, [...path, k], type);
    }
  };
  walk(tree, []);
  return out;
}

/** Resolves every reference (also chains), checking that targets exist, types match and there are no cycles. */
export function resolve(tokens: TokenMap): TokenMap {
  const done = new Map<string, Token>();
  const visit = (path: string, stack: string[]): Token => {
    const t = tokens.get(path);
    if (!t) throw new TokenError(`unknown reference {${path}}` + (stack.length ? ` from ${stack.at(-1)}` : ""));
    if (done.has(path)) return done.get(path)!;
    if (stack.includes(path)) throw new TokenError(`reference cycle: ${[...stack, path].join(" -> ")}`);
    let value = t.raw;
    if (t.ref) {
      const target = visit(t.ref, [...stack, path]);
      if (target.type !== t.type) throw new TokenError(`${path} (${t.type}) refers to ${t.ref} (${target.type})`);
      value = target.value;
    } else if (!CHECKS[t.type](t.raw)) {
      throw new TokenError(`${path}: ${JSON.stringify(t.raw)} is not a valid ${t.type}`);
    }
    const r = { ...t, value };
    done.set(path, r);
    return r;
  };
  for (const p of tokens.keys()) visit(p, []);
  return done;
}

export interface Theme { name: string; tokens: TokenMap }
export interface TokenSet { core: TokenMap; themes: Theme[] }

/** Core tokens plus themes. Every theme must define the same semantic tokens with the same types. */
export function loadSet(core: Record<string, unknown>, themes: Record<string, Record<string, unknown>>): TokenSet {
  const coreMap = flatten(core, "core");
  const resolvedCore = resolve(coreMap);
  const out: Theme[] = [];
  let shape: string | undefined;
  for (const [name, tree] of Object.entries(themes)) {
    const own = flatten(tree, `theme ${name}`);
    for (const p of own.keys()) if (coreMap.has(p)) throw new TokenError(`theme ${name} redefines core token ${p}`);
    const all = resolve(new Map([...coreMap, ...own]));
    const mine: TokenMap = new Map([...own.keys()].map((p) => [p, all.get(p)!]));
    const s = [...mine.values()].map((t) => `${t.path}:${t.type}`).sort().join("|");
    if (shape !== undefined && s !== shape) throw new TokenError(`theme ${name} does not define the same tokens as the first theme`);
    shape = s;
    out.push({ name, tokens: mine });
  }
  return { core: resolvedCore, themes: out };
}

export function hexToRgba(hex: string): RGBA {
  const h = hex.replace("#", "");
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) : 1 };
}

export function rgbaToHex(c: RGBA): string {
  const b = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, "0");
  return `#${b(c.r)}${b(c.g)}${b(c.b)}${c.a < 1 ? b(c.a) : ""}`;
}

export const px = (v: string | number): number => (typeof v === "number" ? v : parseFloat(v));

/** Blends a translucent color over an opaque one. */
export function over(top: RGBA, bottom: RGBA): RGBA {
  const a = top.a;
  return { r: top.r * a + bottom.r * (1 - a), g: top.g * a + bottom.g * (1 - a), b: top.b * a + bottom.b * (1 - a), a: 1 };
}

/** WCAG 2.x contrast ratio between two opaque colors. */
export function contrast(a: RGBA, b: RGBA): number {
  const lum = (c: RGBA) => {
    const f = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** "color.cyan.500" -> "color/cyan/500" (Figma groups variables by slashes). */
export const toFigmaName = (path: string) => path.split(".").join("/");
export const fromFigmaName = (name: string) => name.split("/").join(".");
/** "hud.accent-dim" -> "--hud-accent-dim" */
export const toCssVar = (path: string) => `--${path.split(".").join("-")}`;
