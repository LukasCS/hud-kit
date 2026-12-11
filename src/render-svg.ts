// Draws the components as SVG, from the same data the Figma plugin uses.
import { COMPONENTS, variantName, variants, type ComponentDef, type Layer, type Variant } from "./components.ts";
import { hexToRgba, px, toCssVar, type TokenSet } from "./tokens.ts";

export interface Look {
  color: (path: string) => string;      // paint for a hud.* token
  dim: (path: string) => number;        // px for radius/stroke/font size
  family: (font: "label" | "value") => string;
  weight: (w: "regular" | "bold") => number;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (x: number) => String(Math.round(x * 100) / 100);

/** Look with concrete hex colors for one theme (for standalone SVG files). */
export function resolvedLook(set: TokenSet, theme: string): Look {
  const t = set.themes.find((x) => x.name === theme);
  if (!t) throw new Error(`no theme ${theme}`);
  return {
    color: (p) => { const tok = t.tokens.get(p); if (!tok) throw new Error(`unknown color token ${p}`); return String(tok.value); },
    dim: (p) => { const tok = set.core.get(p); if (!tok) throw new Error(`unknown token ${p}`); return px(tok.value); },
    family: (f) => String(set.core.get(`font.family.${f}`)!.value),
    weight: (w) => Number(set.core.get(`font.weight.${w}`)!.value),
  };
}

/** Look that uses CSS variables, so a page can switch themes by changing data-theme. */
export function cssVarLook(set: TokenSet): Look {
  const base = resolvedLook(set, set.themes[0]!.name);
  return { ...base, color: (p) => { base.color(p); return `var(${toCssVar(p)})`; } };
}

function paint(look: Look, p: string | undefined, attr: "fill" | "stroke"): string {
  if (!p) return ` ${attr}="none"`;
  const v = look.color(p);
  if (v.startsWith("#") && v.length === 9) {   // #rrggbbaa -> color plus opacity, works in every SVG viewer
    const a = hexToRgba(v).a;
    return ` ${attr}="${v.slice(0, 7)}" ${attr}-opacity="${n(a)}"`;
  }
  return ` ${attr}="${v}"`;
}

function layer(l: Layer, look: Look): string {
  const op = l.opacity !== undefined ? ` opacity="${n(l.opacity)}"` : "";
  const id = ` data-layer="${esc(l.name)}"`;
  if (l.kind === "text") {
    const anchor = { LEFT: "start", CENTER: "middle", RIGHT: "end" }[l.align ?? "LEFT"];
    const x = l.align === "CENTER" ? l.x + l.w / 2 : l.align === "RIGHT" ? l.x + l.w : l.x;
    const fam = look.family(l.font);
    return `<text${id} x="${n(x)}" y="${n(l.y + l.h / 2)}" dominant-baseline="central" text-anchor="${anchor}"` +
      ` font-family="${esc(fam)}, ${l.font === "value" ? "ui-monospace, monospace" : "system-ui, sans-serif"}"` +
      ` font-size="${n(look.dim(l.size))}" font-weight="${look.weight(l.weight)}"${paint(look, l.fill, "fill")}${op}>${esc(l.text)}</text>`;
  }
  const sw = l.stroke && l.strokeWidth ? look.dim(l.strokeWidth) : 0;
  // Figma draws strokes centered on the edge by default; SVG does the same, so geometry matches.
  const stroke = l.stroke ? `${paint(look, l.stroke, "stroke")} stroke-width="${n(sw)}"` : "";
  const fill = paint(look, l.fill, "fill");
  if (l.kind === "rect") {
    const r = l.radius ? Math.min(look.dim(l.radius), l.w / 2, l.h / 2) : 0;
    return `<rect${id} x="${n(l.x)}" y="${n(l.y)}" width="${n(l.w)}" height="${n(l.h)}"${r ? ` rx="${n(r)}"` : ""}${fill}${stroke}${op}/>`;
  }
  if (l.kind === "ellipse") {
    return `<ellipse${id} cx="${n(l.x + l.w / 2)}" cy="${n(l.y + l.h / 2)}" rx="${n(l.w / 2)}" ry="${n(l.h / 2)}"${fill}${stroke}${op}/>`;
  }
  const pts = l.points === 3
    ? [[l.x + l.w / 2, l.y], [l.x + l.w, l.y + l.h], [l.x, l.y + l.h]]
    : [[l.x + l.w / 2, l.y], [l.x + l.w, l.y + l.h / 2], [l.x + l.w / 2, l.y + l.h], [l.x, l.y + l.h / 2]];
  return `<polygon${id} points="${pts.map((p) => p.map(n).join(",")).join(" ")}"${fill}${stroke}${op}/>`;
}

export function renderVariant(def: ComponentDef, v: Variant, look: Look, x = 0, y = 0): string {
  return `<g data-component="${esc(def.name)}" data-variant="${esc(variantName(v))}" transform="translate(${n(x)} ${n(y)})">` +
    def.build(v).map((l) => layer(l, look)).join("") + "</g>";
}

/** One sheet with every component and variant, labelled. */
export function renderSheet(look: Look, title: string, opts: { background?: string } = {}): string {
  const pad = 24, gap = 20, labelH = 28, maxW = 1100;
  const parts: string[] = [];
  let y = pad + 36;
  parts.push(`<text x="${pad}" y="${pad + 14}" font-family="system-ui, sans-serif" font-size="20" font-weight="700" fill="#e6edf5">${esc(title)}</text>`);
  for (const def of COMPONENTS) {
    parts.push(`<text x="${pad}" y="${y + 14}" font-family="system-ui, sans-serif" font-size="13" font-weight="700" fill="#8592a6">${esc(def.name.toUpperCase())}</text>`);
    y += labelH;
    let x = pad, rowH = 0;
    for (const v of variants(def)) {
      if (x + def.size.w > maxW) { x = pad; y += rowH + gap; rowH = 0; }
      parts.push(renderVariant(def, v, look, x, y));
      x += def.size.w + gap;
      rowH = Math.max(rowH, def.size.h);
    }
    y += rowH + gap + 8;
  }
  const h = y + pad - gap;
  const bg = opts.background ?? "#121722";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${maxW + pad}" height="${h}" viewBox="0 0 ${maxW + pad} ${h}">` +
    `<rect width="100%" height="100%" fill="${bg}"/>` + parts.join("") + "</svg>\n";
}
