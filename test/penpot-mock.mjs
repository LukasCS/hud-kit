// A stand-in for the Penpot plugin API (Penpot 2.20, @penpot/plugin-types 1.7.0), for running the
// Penpot plugin in Node without Penpot. It implements only what the plugin uses, and it behaves like
// the real Penpot where that was seen to differ from what one would guess, in the local Penpot run:
//   - appendChild puts the new child at the bottom of the stack (bringToFront moves it to the top);
//   - a token that refers to a token no set has yet is refused ("missing-reference");
//   - a font family token comes back as a list of one name, a shadow token with its keys in another
//     order and "inset" as a boolean;
//   - after a board joins a variant container, its name is the component name, and the variant is
//     told apart by the component's variantProps;
//   - themes of one group are exclusive: activating one deactivates the others;
//   - penpot.fonts.all lists "Inter Tight" before "Inter", so a loose name match picks the wrong font.
// applyToken checks that the property fits the token type, and resolve() gives a shape's color for the
// active theme, so the tests can see a theme switch change the colors.

const TOKEN_TYPES = new Set(["color", "borderRadius", "borderWidth", "spacing", "fontSizes", "fontFamilies", "fontWeights", "shadow",
  "dimension", "opacity", "sizing", "number", "rotation", "letterSpacing", "textCase", "textDecoration", "typography"]);
const PROPS = {
  color: ["fill", "strokeColor"],
  borderRadius: ["borderRadiusTopLeft", "borderRadiusTopRight", "borderRadiusBottomRight", "borderRadiusBottomLeft"],
  borderWidth: ["strokeWidth"],
  fontFamilies: ["fontFamilies"], fontWeights: ["fontWeight"], fontSizes: ["fontSize"], shadow: ["shadow"],
};
const TEXT_ONLY = new Set(["fontFamilies", "fontWeight", "fontSize"]);
const FONTS = [
  { name: "Inter Tight", variants: [{ fontWeight: "400", fontStyle: "normal" }, { fontWeight: "700", fontStyle: "normal" }] },
  { name: "Inter", variants: [{ fontWeight: "400", fontStyle: "normal" }, { fontWeight: "400", fontStyle: "italic" }, { fontWeight: "700", fontStyle: "normal" }] },
  { name: "Roboto Mono", variants: [{ fontWeight: "400", fontStyle: "normal" }, { fontWeight: "700", fontStyle: "normal" }] },
].map((f) => ({ ...f, fontId: `gfont-${f.name.toLowerCase().replace(/ /g, "-")}`, fontFamily: f.name }));

export function createPenpot({ version = "2.20.0", theme = "light" } = {}) {
  let nextId = 1;
  const uid = () => `id-${nextId++}`;
  const log = { console: [], ui: [], opened: null };
  let onMessage = null;

  // ---- tokens -----------------------------------------------------------------------------------
  const sets = [], themes = [];
  const allTokenNames = () => new Set(sets.flatMap((s) => s._tokens.map((t) => t.name)));
  const refs = (v) => [...JSON.stringify(v).matchAll(/\{([^{}"]+)\}/g)].map((m) => m[1]);

  class Token {
    constructor(set, { type, name, value }) {
      Object.assign(this, { id: uid(), _set: set, type, name, description: "" });
      this.value = value;
    }
    get value() {
      if (this.type === "fontFamilies") return [this._value];
      if (this.type === "shadow") return this._value.map((s) => ({ inset: s.inset === "true" || s.inset === true, spread: s.spread, blur: s.blur,
        offsetY: s.offsetY, offsetX: s.offsetX, color: s.color }));
      return this._value;
    }
    set value(v) {
      if (this.type === "fontFamilies" && Array.isArray(v)) v = v[0];
      const missing = refs(v).filter((r) => !allTokenNames().has(r));
      if (missing.length) throw new Error(`missing-reference: ${missing.join(", ")}`);
      this._value = v;
    }
    remove() { this._set._tokens.splice(this._set._tokens.indexOf(this), 1); }
  }
  class TokenSet {
    constructor(name, active) { Object.assign(this, { id: uid(), name, active, _tokens: [] }); }
    get tokens() { return [...this._tokens]; }
    addToken({ type, name, value }) {
      if (!TOKEN_TYPES.has(type)) throw new Error(`unknown token type ${type}`);
      if (this._tokens.some((t) => t.name === name)) throw new Error(`token ${name} already in ${this.name}`);
      const t = new Token(this, { type, name, value });
      this._tokens.push(t);
      return t;
    }
  }
  class Theme {
    constructor(group, name) { Object.assign(this, { id: uid(), group, name, _active: false, _sets: [] }); }
    get active() { return this._active; }
    set active(on) {
      if (on) for (const t of themes) if (t.group === this.group) t._active = false;
      this._active = !!on;
    }
    get activeSets() { return [...this._sets]; }
    addSet(s) { if (!s) throw new Error("addSet: no set"); if (!this._sets.includes(s)) this._sets.push(s); }
    removeSet(s) { this._sets = this._sets.filter((x) => x !== s); }
  }
  const tokens = {
    get sets() { return [...sets]; },
    get themes() { return [...themes]; },
    addSet({ name, active = false }) { const s = new TokenSet(name, active); sets.push(s); return s; },
    addTheme({ group, name }) { const t = new Theme(group, name); themes.push(t); return t; },
  };
  /** The value of a token name with the active themes' sets, references followed. */
  function resolveToken(name, depth = 0) {
    const active = themes.filter((t) => t.active).flatMap((t) => t._sets);
    const order = active.length ? active : sets.filter((s) => s.active);
    let tok;
    for (const s of order) tok = s._tokens.find((t) => t.name === name) ?? tok;
    if (!tok) throw new Error(`no active token ${name}`);
    const m = typeof tok._value === "string" && /^\{([^{}]+)\}$/.exec(tok._value);
    if (m && depth < 20) return resolveToken(m[1], depth + 1);
    return tok._value;
  }

  // ---- typographies -----------------------------------------------------------------------------
  const typographies = [];
  class Typography {
    constructor() { Object.assign(this, { id: uid(), name: "Typography", path: "", fontFamily: "sourcesanspro", fontWeight: "400", fontSize: "14", fontId: "" }); }
    setFont(font, variant) {
      if (!FONTS.includes(font)) throw new Error("setFont: not a Penpot font");
      if (!font.variants.includes(variant)) throw new Error("setFont: variant of another font");
      Object.assign(this, { fontFamily: font.name, fontId: font.fontId, fontWeight: variant.fontWeight, fontStyle: variant.fontStyle });
    }
    applyToText(t) {
      if (t.type !== "text") throw new Error("applyToText: not a text");
      Object.assign(t, { fontFamily: this.fontFamily, fontWeight: this.fontWeight, fontSize: this.fontSize, typographyId: this.id });
    }
    remove() { typographies.splice(typographies.indexOf(this), 1); }
  }

  // ---- shapes -----------------------------------------------------------------------------------
  class Shape {
    constructor(type) {
      Object.assign(this, { id: uid(), type, name: type[0].toUpperCase() + type.slice(1), parent: null, _x: 0, _y: 0, width: 100, height: 100,
        opacity: 1, fills: [], strokes: [], _tokens: {}, _pd: new Map(), _component: null, _ref: null });
    }
    get x() { return this._x; } set x(v) { this._move(v - this._x, 0); }
    get y() { return this._y; } set y(v) { this._move(0, v - this._y); }
    _move(dx, dy) { this._x += dx; this._y += dy; for (const c of this._kids ?? []) c._move(dx, dy); }
    get parentX() { return this._x - (this.parent?._x ?? 0); } set parentX(v) { this.x = (this.parent?._x ?? 0) + v; }
    get parentY() { return this._y - (this.parent?._y ?? 0); } set parentY(v) { this.y = (this.parent?._y ?? 0) + v; }
    // children are kept top first; parentIndex counts from the bottom, as in Penpot
    get parentIndex() { const k = this.parent._kids; return k.length - 1 - k.indexOf(this); }
    get tokens() { return { ...this._tokens }; }
    resize(w, h) { if (!(w > 0 && h > 0)) throw new Error(`resize: bad size ${w} x ${h}`); this.width = w; this.height = h; }
    bringToFront() { const k = this.parent._kids; k.splice(k.indexOf(this), 1); k.unshift(this); }
    remove() {
      if (this.parent) this.parent._kids.splice(this.parent._kids.indexOf(this), 1);
      this.parent = null;
      for (const s of walk(this)) s._removed = true;     // removing a board removes what is in it
    }
    setPluginData(k, v) { this._pd.set(k, String(v)); }
    getPluginData(k) { return this._pd.get(k) ?? ""; }
    applyToken(token, props) {
      if (!(token instanceof Token)) throw new Error("applyToken: not a token");
      for (const p of props) {
        if (!(PROPS[token.type] ?? []).includes(p)) throw new Error(`applyToken: a ${token.type} token cannot set ${p}`);
        if (TEXT_ONLY.has(p) && this.type !== "text") throw new Error(`applyToken: ${p} is only for text`);
        if (p.startsWith("borderRadius") && !["rectangle", "board"].includes(this.type)) throw new Error(`applyToken: ${this.type} has no radius`);
        if (p === "fill" && this.fills.length === 0 && this.type !== "board") throw new Error("applyToken: no fill to bind");
        if ((p === "strokeColor" || p === "strokeWidth") && this.strokes.length === 0) throw new Error("applyToken: no stroke to bind");
        this._tokens[p] = token.name;
      }
    }
    /** The color a property shows with the active theme (for tests). */
    resolve(prop) { const n = this._tokens[prop]; return n === undefined ? undefined : resolveToken(n); }
    component() { return this._component; }
    isComponentInstance() { return !!this._ref; }
    isComponentMainInstance() { return !!this._component && !this._ref; }
    componentRefShape() { return this._ref; }
  }
  class Board extends Shape {
    constructor() { super("board"); this._kids = []; this.clipContent = true; this._container = null; }
    get children() { return [...this._kids]; }
    appendChild(s) {
      if (s === this) throw new Error("appendChild: a board into itself");
      if (s.parent) s.parent._kids.splice(s.parent._kids.indexOf(s), 1);
      s.parent = this;
      this._kids.push(s);          // at the bottom of the stack, as in Penpot
    }
    isVariantContainer() { return !!this._container; }
    get variants() { return this._container; }
  }
  class Text extends Shape {
    constructor(chars) { super("text"); Object.assign(this, { characters: chars, growType: "auto-width", align: "left", verticalAlign: "top" }); }
  }
  class Path extends Shape {
    constructor() { super("path"); this._d = ""; }
    get d() { return this._d; }
    set d(v) {
      const n = [...v.matchAll(/-?\d+(\.\d+)?/g)].map((m) => Number(m[0]));
      const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
      this._d = v; this.width = Math.max(...xs) - Math.min(...xs); this.height = Math.max(...ys) - Math.min(...ys);
    }
  }

  // ---- pages ------------------------------------------------------------------------------------
  const newPage = (name) => { const root = new Board(); root.name = "Root Frame"; return { id: uid(), name, root }; };
  const pages = [newPage("Page 1")];
  let current = pages[0];
  const place = (s) => { current.root.appendChild(s); s.bringToFront(); return s; };

  // ---- components -------------------------------------------------------------------------------
  const components = [];
  class Component {
    constructor(main, name) { Object.assign(this, { id: uid(), name, _main: main, _pd: new Map(), annotation: "", _variant: null }); }
    mainInstance() { return this._main._removed ? null : this._main; }
    instance() {
      const copy = (s, ref) => {
        const c = s.type === "board" ? new Board() : s.type === "text" ? new Text(s.characters) : s.type === "path" ? new Path() : new Shape(s.type);
        for (const k of ["name", "width", "height", "opacity", "fills", "strokes", "clipContent", "fontFamily", "fontWeight", "fontSize", "align", "verticalAlign", "growType", "typographyId"]) if (k in s) c[k] = s[k];
        c._tokens = { ...s._tokens }; c._x = s._x; c._y = s._y; c._ref = ref;
        if (s._kids) for (const k of [...s._kids].reverse()) { const kc = copy(k, k); c.appendChild(kc); kc.bringToFront(); }
        return c;
      };
      const inst = copy(this._main, this._main);
      inst._component = this;
      return place(inst);
    }
    isVariant() { return !!this._variant; }
    get variantProps() { return this._variant ? { ...this._variant.values } : undefined; }
    setVariantProperty(pos, value) {
      if (!this._variant) throw new Error("setVariantProperty: not a variant");
      const key = this._variant.container.properties[pos];
      if (key === undefined) throw new Error(`setVariantProperty: no property ${pos}`);
      this._variant.values[key] = value;
    }
    setPluginData(k, v) { this._pd.set(k, String(v)); }
    getPluginData(k) { return this._pd.get(k) ?? ""; }
    remove() { components.splice(components.indexOf(this), 1); }
  }
  class Variants {
    constructor(board, comps) { Object.assign(this, { board, comps, properties: ["Property 1"] }); }
    variantComponents() { return [...this.comps]; }
    renameProperty(pos, name) {
      const old = this.properties[pos];
      if (old === undefined) throw new Error(`renameProperty: no property ${pos}`);
      if (this.properties.includes(name) && old !== name) throw new Error(`renameProperty: ${name} exists`);
      this.properties[pos] = name;
      for (const c of this.comps) { c._variant.values[name] = c._variant.values[old]; if (old !== name) delete c._variant.values[old]; }
    }
    addProperty() {
      const name = `Property ${this.properties.length + 1}`;
      this.properties.push(name);
      for (const c of this.comps) c._variant.values[name] = "Value";
    }
  }

  const penpot = {
    version, theme,
    ui: {
      open(name, url, opts) { log.opened = { name, url, opts }; },
      sendMessage(m) { log.ui.push(m); },
      onMessage(fn) { onMessage = fn; },
    },
    fonts: { all: FONTS, findByName: (n) => FONTS.find((f) => f.name.toLowerCase().includes(n.toLowerCase())) ?? null },
    library: { local: {
      tokens,
      get typographies() { return [...typographies]; },
      createTypography() { const t = new Typography(); typographies.push(t); return t; },
      get components() { return [...components]; },
      createComponent(shapes) {
        const [b] = shapes;
        if (shapes.length !== 1 || b.type !== "board") throw new Error("createComponent: one board expected here");
        if (b._component) throw new Error("createComponent: already a component");
        const c = new Component(b, b.name);
        b._component = c;
        components.push(c);
        return c;
      },
    } },
    get currentFile() { return { id: "file-1", name: "HUD Kit test", pages: [...pages] }; },
    get currentPage() { return current; },
    createPage() { const p = newPage(`Page ${pages.length + 1}`); pages.push(p); return p; },
    async openPage(p) { if (!pages.includes(p)) throw new Error("openPage: unknown page"); current = p; },
    createBoard: () => place(new Board()),
    createRectangle: () => place(new Shape("rectangle")),
    createEllipse: () => place(new Shape("ellipse")),
    createPath: () => place(new Path()),
    createText: (chars) => place(new Text(chars)),
    createVariantFromComponents(boards) {
      const comps = boards.map((b) => b._component);
      if (comps.some((c) => !c || c._main !== b(c))) throw new Error("createVariantFromComponents: every board must be a main component");
      const box = new Board();
      place(box);
      const v = new Variants(box, comps);
      box._container = v;
      box.name = comps[0].name;
      let x = 0, h = 0;
      for (const [i, bd] of boards.entries()) {
        comps[i]._variant = { container: v, values: { "Property 1": bd.name } };
        box.appendChild(bd); bd.bringToFront();
        bd.parentX = 20 + x; bd.parentY = 20;         // Penpot lays the variants out in a row
        x += bd.width + 20; h = Math.max(h, bd.height);
      }
      box.width = x + 20; box.height = h + 40;
      // the container's name is the component name of every variant
      Object.defineProperty(box, "name", { get() { return this._name; }, set(n) { this._name = n; for (const c of comps) { c.name = n; c._main.name = n; } } });
      box.name = comps[0].name;
      return box;
    },
  };
  const b = (c) => c._main;

  return {
    penpot, log, pages, components, typographies, sets, themes, FONTS, resolveToken,
    async send(msg) { if (!onMessage) throw new Error("the plugin did not listen for messages"); await onMessage(msg); },
  };
}

/** Every shape under a board, depth first. */
export function* walk(s) { yield s; for (const c of s._kids ?? []) yield* walk(c); }
