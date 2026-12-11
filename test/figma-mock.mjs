// A stand-in for the Figma plugin API, for running the plugin in Node without Figma.
// It implements only what the plugin uses, and it throws where real Figma throws for the
// mistakes that are easy to make: text edits before the font is loaded, synchronous calls that
// "documentAccess": "dynamic-page" forbids, wrong variable types, aliases to the wrong type or in
// a cycle, duplicate variable names, unknown mode ids, bad variant names in combineAsVariants.
// The type check against @figma/plugin-typings covers the API shapes; this covers behavior.

const FONTS = new Set(["Inter|Regular", "Inter|Bold", "Inter|Medium", "Roboto Mono|Regular", "Roboto Mono|Bold"]);
const FLOAT_FIELDS = new Set(["width", "height", "strokeWeight", "topLeftRadius", "topRightRadius", "bottomLeftRadius",
  "bottomRightRadius", "itemSpacing", "paddingLeft", "paddingRight", "paddingTop", "paddingBottom", "opacity"]);

export function createFigma({ modeLimit = 10, command = "" } = {}) {
  let nextId = 1;
  const id = (p) => `${p}:${nextId++}`;
  const loadedFonts = new Set();
  const variables = new Map();
  const collections = new Map();
  const textStyles = [], effectStyles = [];
  const log = { notify: [], posted: [], closed: null };
  const fontKey = (f) => `${f.family}|${f.style}`;
  const needFont = (f, what) => { if (!loadedFonts.has(fontKey(f))) throw new Error(`in ${what}: Cannot write to node with unloaded font "${f.family} ${f.style}"`); };
  const dyn = (name) => () => { throw new Error(`in ${name}: Cannot call with documentAccess: dynamic-page. Use ${name}Async instead.`); };

  function checkColor(c, where) {
    for (const k of ["r", "g", "b"]) if (typeof c?.[k] !== "number" || c[k] < 0 || c[k] > 1) throw new Error(`${where}: color.${k} must be a number from 0 to 1`);
    if ("a" in c && (c.a < 0 || c.a > 1)) throw new Error(`${where}: color.a must be from 0 to 1`);
  }
  function checkPaints(ps, where) {
    if (!Array.isArray(ps)) throw new Error(`${where}: expected an array of paints`);
    for (const p of ps) {
      if (p.type !== "SOLID") throw new Error(`${where}: only SOLID paints are used here`);
      checkColor(p.color, where);
      if ("a" in p.color) throw new Error(`${where}: a SOLID paint color has no alpha; use opacity`);
      if (p.boundVariables?.color && variables.get(p.boundVariables.color.id)?.resolvedType !== "COLOR") throw new Error(`${where}: bound to a non-color variable`);
    }
    return Object.freeze(ps.map((p) => Object.freeze({ ...p })));
  }
  const alias = (v) => ({ type: "VARIABLE_ALIAS", id: v.id });

  class Node {
    constructor(type, { container = false } = {}) {
      Object.assign(this, { id: id(type[0]), type, name: type, parent: null, x: 0, y: 0, width: 100, height: 100, opacity: 1,
        boundVariables: {}, removed: false });
      this._pd = new Map();
      if (container) this._children = [];
      this._fills = []; this._strokes = []; this.strokeWeight = 1; this.strokeAlign = "INSIDE"; this.effectStyleId = "";
    }
    get children() { if (!this._children) return undefined; return this._children; }
    get fills() { return this._fills; } set fills(v) { this._fills = checkPaints(v, `${this.type}.fills`); }
    get strokes() { return this._strokes; } set strokes(v) { this._strokes = checkPaints(v, `${this.type}.strokes`); }
    resize(w, h) { if (!(w >= 0.01 && h >= 0.01)) throw new Error(`in resize: Expected width and height >= 0.01, got ${w} x ${h}`); this.width = w; this.height = h; }
    resizeWithoutConstraints(w, h) { this.resize(w, h); }
    appendChild(c) {
      if (!this._children) throw new Error(`${this.type} cannot have children`);
      if (c.type === "PAGE") throw new Error("cannot append a page");
      if (c.parent) c.parent._children.splice(c.parent._children.indexOf(c), 1);
      c.parent = this; this._children.push(c);
    }
    remove() { if (this.parent) this.parent._children.splice(this.parent._children.indexOf(this), 1); this.parent = null; this.removed = true; }
    setPluginData(k, v) { this._pd.set(k, String(v)); } getPluginData(k) { return this._pd.get(k) ?? ""; }
    setBoundVariable(field, v) {
      if (field === "cornerRadius") throw new Error("bind each corner, not cornerRadius");
      if (!FLOAT_FIELDS.has(field) && field !== "characters") throw new Error(`in setBoundVariable: field ${field} is not bindable on ${this.type}`);
      if (field.endsWith("Radius") && !("_corners" in this)) throw new Error(`${this.type} has no corner radius`);
      if (FLOAT_FIELDS.has(field) && v.resolvedType !== "FLOAT") throw new Error(`in setBoundVariable: ${field} needs a FLOAT variable, got ${v.resolvedType}`);
      this.boundVariables[field] = alias(v);
    }
    async setEffectStyleIdAsync(sid) { if (!effectStyles.some((s) => s.id === sid)) throw new Error("unknown effect style"); this.effectStyleId = sid; }
    set effectStyleId_sync(_) { throw new Error("dynamic-page"); }
  }
  class Rect extends Node { constructor() { super("RECTANGLE"); this._corners = true; } }
  class Polygon extends Node {
    constructor() { super("POLYGON"); this._pc = 3; }
    get pointCount() { return this._pc; } set pointCount(n) { if (!(Number.isInteger(n) && n >= 3)) throw new Error("pointCount must be >= 3"); this._pc = n; }
  }
  class Text extends Node {
    constructor() { super("TEXT"); this._font = { family: "Inter", style: "Regular" }; this._chars = ""; this._size = 12;
      this.textAutoResize = "WIDTH_AND_HEIGHT"; this._h = "LEFT"; this._v = "TOP"; this.textStyleId = ""; }
    get fontName() { return this._font; } set fontName(f) { needFont(f, "fontName"); this._font = { ...f }; }
    get characters() { return this._chars; } set characters(s) { needFont(this._font, "characters"); this._chars = String(s); }
    get fontSize() { return this._size; } set fontSize(n) { needFont(this._font, "fontSize"); this._size = n; }
    get textAlignHorizontal() { return this._h; } set textAlignHorizontal(a) { if (!["LEFT", "CENTER", "RIGHT", "JUSTIFIED"].includes(a)) throw new Error(`bad align ${a}`); this._h = a; }
    get textAlignVertical() { return this._v; } set textAlignVertical(a) { if (!["TOP", "CENTER", "BOTTOM"].includes(a)) throw new Error(`bad align ${a}`); this._v = a; }
    resize(w, h) { if (this.textAutoResize !== "NONE" && this.textAutoResize !== "TRUNCATE") { /* Figma keeps auto size */ } super.resize(w, h); }
    async setTextStyleIdAsync(sid) {
      const s = textStyles.find((x) => x.id === sid);
      if (!s) throw new Error("unknown text style");
      needFont(s.fontName, "setTextStyleIdAsync");
      this._font = { ...s.fontName }; this._size = s.fontSize; this.textStyleId = sid;
    }
  }
  class Frame extends Node {
    constructor(type = "FRAME") { super(type, { container: true }); this.clipsContent = true; this.explicitVariableModes = {};
      this._corners = true; this.layoutMode = "NONE"; }
    setExplicitVariableModeForCollection(col, modeId) {
      const c = typeof col === "string" ? collections.get(col) : col;
      if (typeof col === "string") throw new Error("in setExplicitVariableModeForCollection: pass the collection object (ids are deprecated)");
      if (!c || !c.modes.some((m) => m.modeId === modeId)) throw new Error("unknown collection or mode");
      this.explicitVariableModes[c.id] = modeId;
    }
  }
  class Component extends Frame {
    constructor() { super("COMPONENT"); this.description = ""; }
    createInstance() { const i = new Node("INSTANCE"); i.mainComponent = this; i.width = this.width; i.height = this.height; return i; }
  }
  class Page extends Node {
    constructor(name) { super("PAGE", { container: true }); this.name = name; this._loaded = false; }
    get children() { if (!this._loaded && figma.currentPage !== this) throw new Error(`Cannot access children on a page that has not been explicitly loaded. Remember to call await page.loadAsync().`); return this._children; }
    async loadAsync() { this._loaded = true; }
  }
  const firstPage = new Page("Page 1"); firstPage._loaded = true;
  const root = { type: "DOCUMENT", children: [firstPage] };
  let current = firstPage;

  class Collection {
    constructor(name) { this.id = id("VariableCollectionId"); this.name = name; const m = id("mode"); this.modes = [{ modeId: m, name: "Mode 1" }];
      this.defaultModeId = m; this.variableIds = []; }
    renameMode(mid, name) { const m = this.modes.find((x) => x.modeId === mid); if (!m) throw new Error("in renameMode: unknown mode"); m.name = name; }
    addMode(name) {
      if (this.modes.length >= modeLimit) throw new Error(`in addMode: Limited to ${modeLimit} modes only`);
      const m = id("mode"); this.modes.push({ modeId: m, name });
      for (const vid of this.variableIds) { const v = variables.get(vid); v.valuesByMode[m] = v.valuesByMode[this.defaultModeId]; }
      return m;
    }
  }
  class Variable {
    constructor(name, col, type) { Object.assign(this, { id: id("VariableID"), name, resolvedType: type, variableCollectionId: col.id,
      valuesByMode: {}, scopes: ["ALL_SCOPES"], description: "", hiddenFromPublishing: false }); }
    setValueForMode(modeId, value) {
      const col = collections.get(this.variableCollectionId);
      if (!col.modes.some((m) => m.modeId === modeId)) throw new Error(`in setValueForMode: mode ${modeId} is not in collection ${col.name}`);
      if (value && typeof value === "object" && value.type === "VARIABLE_ALIAS") {
        const t = variables.get(value.id);
        if (!t) throw new Error("in setValueForMode: alias to a missing variable");
        if (t.resolvedType !== this.resolvedType) throw new Error(`in setValueForMode: cannot alias ${this.resolvedType} to ${t.resolvedType}`);
        let cur = t, seen = 0;
        while (cur && seen++ < 100) {
          if (cur.id === this.id) throw new Error("in setValueForMode: alias cycle");
          const c2 = collections.get(cur.variableCollectionId);
          const v2 = cur.valuesByMode[c2.defaultModeId];
          cur = v2 && v2.type === "VARIABLE_ALIAS" ? variables.get(v2.id) : null;
        }
      } else if (this.resolvedType === "COLOR") checkColor(value, `setValueForMode(${this.name})`);
      else if (this.resolvedType === "FLOAT" && !(typeof value === "number" && Number.isFinite(value))) throw new Error(`in setValueForMode: ${this.name} needs a number`);
      else if (this.resolvedType === "STRING" && typeof value !== "string") throw new Error(`in setValueForMode: ${this.name} needs a string`);
      this.valuesByMode[modeId] = typeof value === "object" ? { ...value } : value;
    }
    remove() { variables.delete(this.id); }
  }

  const figma = {
    command, root,
    get currentPage() { return current; },
    set currentPage(_) { throw new Error("in set_currentPage: Cannot set currentPage with documentAccess: dynamic-page. Use figma.setCurrentPageAsync instead."); },
    async setCurrentPageAsync(p) { current = p; },
    createPage() { const p = new Page("Page"); p._loaded = true; root.children.push(p); return p; },
    createRectangle() { const n = new Rect(); current._children.push(n); n.parent = current; return n; },
    createEllipse() { const n = new Node("ELLIPSE"); current._children.push(n); n.parent = current; return n; },
    createPolygon() { const n = new Polygon(); current._children.push(n); n.parent = current; return n; },
    createText() { const n = new Text(); current._children.push(n); n.parent = current; return n; },
    createFrame() { const n = new Frame(); n.fills = [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }]; current._children.push(n); n.parent = current; return n; },
    createComponent() { const n = new Component(); n.fills = [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }]; current._children.push(n); n.parent = current; return n; },
    combineAsVariants(nodes, parent) {
      if (!nodes.length) throw new Error("in combineAsVariants: Grouping no nodes is not supported");
      const keys = [];
      const seen = new Set();
      for (const n of nodes) {
        if (n.type !== "COMPONENT") throw new Error("in combineAsVariants: only components can be combined");
        if (n.parent?.type === "COMPONENT_SET") throw new Error("in combineAsVariants: already in a component set");
        const pairs = n.name.split(", ").map((p) => p.split("="));
        if (pairs.some((p) => p.length !== 2 || !p[0] || !p[1])) throw new Error(`in combineAsVariants: "${n.name}" is not a variant name like Prop=Value`);
        keys.push(pairs.map((p) => p[0]).sort().join("|"));
        if (seen.has(n.name)) throw new Error(`in combineAsVariants: duplicate variant ${n.name}`);
        seen.add(n.name);
      }
      if (new Set(keys).size !== 1) throw new Error("in combineAsVariants: variants have different properties");
      const set = new Frame("COMPONENT_SET");
      set.description = "";
      parent.appendChild(set);
      for (const n of nodes) set.appendChild(n);
      Object.defineProperty(set, "defaultVariant", { get: () => set._children[0] });
      Object.defineProperty(set, "variantGroupProperties", { get: () => {
        const out = {};
        for (const c of set._children) for (const [k, v] of c.name.split(", ").map((p) => p.split("="))) (out[k] ??= { values: [] }).values.includes(v) || out[k].values.push(v);
        return out;
      } });
      return set;
    },
    async loadFontAsync(f) { if (!FONTS.has(fontKey(f))) throw new Error(`The font "${f.family} ${f.style}" could not be loaded`); loadedFonts.add(fontKey(f)); },
    createTextStyle() {
      const s = { id: id("S:text"), type: "TEXT", name: "", description: "", boundVariables: {}, _font: { family: "Inter", style: "Regular" }, fontSize: 12 };
      Object.defineProperty(s, "fontName", { get: () => s._font, set: (f) => { needFont(f, "TextStyle.fontName"); s._font = { ...f }; } });
      s.setBoundVariable = (field, v) => { if (field !== "fontSize" || v.resolvedType !== "FLOAT") throw new Error(`TextStyle cannot bind ${field} to ${v.resolvedType}`); s.boundVariables[field] = alias(v); };
      textStyles.push(s); return s;
    },
    createEffectStyle() { const s = { id: id("S:effect"), type: "EFFECT", name: "", description: "", effects: [] }; effectStyles.push(s); return s; },
    async getLocalTextStylesAsync() { return [...textStyles]; },
    async getLocalEffectStylesAsync() { return [...effectStyles]; },
    getLocalTextStyles: dyn("getLocalTextStyles"), getLocalEffectStyles: dyn("getLocalEffectStyles"),
    variables: {
      createVariableCollection(name) { const c = new Collection(name); collections.set(c.id, c); return c; },
      createVariable(name, col, type) {
        if (typeof col === "string") throw new Error("in createVariable: passing a collection id is not allowed with documentAccess: dynamic-page");
        if (!name || /[.{}$]/.test(name)) throw new Error(`in createVariable: invalid variable name "${name}"`);
        if (![...variables.values()].every((v) => v.variableCollectionId !== col.id || v.name !== name)) throw new Error(`in createVariable: duplicate variable name ${name}`);
        if (!["COLOR", "FLOAT", "STRING", "BOOLEAN"].includes(type)) throw new Error(`bad type ${type}`);
        const v = new Variable(name, col, type); variables.set(v.id, v); col.variableIds.push(v.id); return v;
      },
      createVariableAlias: alias,
      async getLocalVariableCollectionsAsync() { return [...collections.values()]; },
      async getLocalVariablesAsync(type) { return [...variables.values()].filter((v) => !type || v.resolvedType === type); },
      async getVariableByIdAsync(vid) { return variables.get(vid) ?? null; },
      getLocalVariableCollections: dyn("getLocalVariableCollections"), getLocalVariables: dyn("getLocalVariables"), getVariableById: dyn("getVariableById"),
      setBoundVariableForPaint(paint, field, v) {
        if (field !== "color" || v.resolvedType !== "COLOR") throw new Error(`in setBoundVariableForPaint: ${field} needs a COLOR variable`);
        return { ...paint, boundVariables: { color: alias(v) } };
      },
      setBoundVariableForEffect(effect, field, v) {
        if (field === "color" && v.resolvedType !== "COLOR") throw new Error("effect color needs a COLOR variable");
        return { ...effect, boundVariables: { ...(effect.boundVariables ?? {}), [field]: alias(v) } };
      },
    },
    showUI(html, opts) { log.ui = { html, opts }; },
    ui: { postMessage(m) { log.posted.push(m); }, onmessage: null },
    notify(text, opts) { log.notify.push({ text, ...opts }); },
    closePlugin(msg) { log.closed = msg ?? ""; },
  };
  return { figma, log, variables, collections, textStyles, effectStyles, loadedFonts };
}

/** Walks a node tree. */
export function* walk(node) {
  yield node;
  for (const c of node._children ?? []) yield* walk(c);
}
