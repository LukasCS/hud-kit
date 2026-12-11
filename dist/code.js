"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));

  // tokens/core.tokens.json
  var core_tokens_default = {
    color: {
      $type: "color",
      cyan: { "100": { $value: "#ccfbff" }, "300": { $value: "#67f0ff" }, "500": { $value: "#00d8f0" }, "700": { $value: "#00869a" }, "900": { $value: "#063a44" } },
      amber: { "100": { $value: "#fff1cc" }, "300": { $value: "#ffd166" }, "500": { $value: "#ffb000" }, "700": { $value: "#a86a00" }, "900": { $value: "#3d2600" } },
      red: { "300": { $value: "#ff8a8a" }, "500": { $value: "#ff5f6d" }, "700": { $value: "#a3122a" } },
      green: { "300": { $value: "#8affc1" }, "500": { $value: "#2ee88a" }, "700": { $value: "#118a4c" } },
      slate: { "0": { $value: "#ffffff" }, "200": { $value: "#c9d3e0" }, "400": { $value: "#8592a6" }, "700": { $value: "#2a3342" }, "850": { $value: "#161c26" }, "950": { $value: "#0a0e14" } },
      glass: { dark: { $value: "#0a0e14e0" } }
    },
    space: {
      $type: "dimension",
      "1": { $value: "4px" },
      "2": { $value: "8px" },
      "3": { $value: "12px" },
      "4": { $value: "16px" },
      "6": { $value: "24px" }
    },
    radius: {
      $type: "dimension",
      none: { $value: "0px" },
      sm: { $value: "2px" },
      md: { $value: "4px" },
      round: { $value: "999px" }
    },
    stroke: {
      $type: "dimension",
      thin: { $value: "1px" },
      thick: { $value: "2px" }
    },
    font: {
      family: {
        $type: "fontFamily",
        label: { $value: "Inter" },
        value: { $value: "Roboto Mono" }
      },
      weight: {
        $type: "fontWeight",
        regular: { $value: 400 },
        bold: { $value: 700 }
      },
      size: {
        $type: "dimension",
        xs: { $value: "10px" },
        sm: { $value: "12px" },
        md: { $value: "14px" },
        lg: { $value: "18px" },
        xl: { $value: "28px" }
      }
    },
    motion: {
      $type: "duration",
      fast: { $value: "120ms" },
      slow: { $value: "400ms" }
    }
  };

  // tokens/theme.cyan.tokens.json
  var theme_cyan_tokens_default = {
    hud: {
      $type: "color",
      accent: { $value: "{color.cyan.500}", $description: "Main HUD color: bars, outlines, active states" },
      "accent-strong": { $value: "{color.cyan.300}", $description: "Highlights and hover" },
      "accent-dim": { $value: "{color.cyan.700}", $description: "Inactive parts, empty bar segments" },
      "accent-deep": { $value: "{color.cyan.900}", $description: "Track behind bars" },
      surface: { $value: "{color.glass.dark}", $description: "Panels over the game view" },
      "surface-solid": { $value: "{color.slate.950}", $description: "Opaque panels" },
      outline: { $value: "{color.cyan.700}" },
      text: { $value: "{color.slate.0}" },
      "text-dim": { $value: "{color.slate.200}" },
      "text-on-accent": { $value: "{color.slate.950}" },
      danger: { $value: "{color.red.500}" },
      warning: { $value: "{color.amber.500}" },
      ok: { $value: "{color.green.500}" },
      disabled: { $value: "{color.slate.700}" },
      "disabled-text": { $value: "{color.slate.400}" }
    }
  };

  // tokens/theme.amber.tokens.json
  var theme_amber_tokens_default = {
    hud: {
      $type: "color",
      accent: { $value: "{color.amber.500}", $description: "Main HUD color: bars, outlines, active states" },
      "accent-strong": { $value: "{color.amber.300}", $description: "Highlights and hover" },
      "accent-dim": { $value: "{color.amber.700}", $description: "Inactive parts, empty bar segments" },
      "accent-deep": { $value: "{color.amber.900}", $description: "Track behind bars" },
      surface: { $value: "{color.glass.dark}", $description: "Panels over the game view" },
      "surface-solid": { $value: "{color.slate.950}", $description: "Opaque panels" },
      outline: { $value: "{color.amber.700}" },
      text: { $value: "{color.slate.0}" },
      "text-dim": { $value: "{color.slate.200}" },
      "text-on-accent": { $value: "{color.slate.950}" },
      danger: { $value: "{color.red.500}" },
      warning: { $value: "{color.amber.100}" },
      ok: { $value: "{color.green.500}" },
      disabled: { $value: "{color.slate.700}" },
      "disabled-text": { $value: "{color.slate.400}" }
    }
  };

  // src/components.ts
  var rect = (name, x, y, w, h, o = {}) => __spreadValues({ kind: "rect", name, x, y, w, h }, o);
  var ellipse = (name, x, y, w, h, o = {}) => __spreadValues({ kind: "ellipse", name, x, y, w, h }, o);
  var polygon = (name, points, x, y, w, h, o = {}) => __spreadValues({ kind: "polygon", name, points, x, y, w, h }, o);
  var text = (name, t, x, y, w, h, o) => __spreadValues({ kind: "text", name, text: t, x, y, w, h }, o);
  var healthBar = {
    name: "Health Bar",
    description: "Player health. Changes color as it drops; the number shows the exact value.",
    props: { State: ["Full", "Low", "Critical", "Empty"] },
    size: { w: 240, h: 36 },
    build: ({ State }) => {
      const pct = { Full: 1, Low: 0.35, Critical: 0.12, Empty: 0 }[State];
      const color = { Full: "hud.accent", Low: "hud.warning", Critical: "hud.danger", Empty: "hud.danger" }[State];
      const layers = [
        rect("Background", 0, 0, 240, 36, { fill: "hud.surface", stroke: "hud.outline", strokeWidth: "stroke.thin", radius: "radius.sm" }),
        text("Label", "HP", 8, 9, 26, 18, { font: "label", weight: "bold", size: "font.size.sm", fill: "hud.text-dim" }),
        rect("Track", 40, 12, 148, 12, { fill: "hud.accent-deep" })
      ];
      if (pct > 0) layers.push(rect("Fill", 40, 12, Math.round(148 * pct), 12, { fill: color }));
      for (const i of [1, 2, 3]) layers.push(rect(`Tick ${i}`, 40 + 37 * i - 1, 12, 2, 12, { fill: "hud.surface-solid" }));
      layers.push(text(
        "Value",
        String(Math.round(pct * 100)),
        192,
        7,
        40,
        22,
        { font: "value", weight: "bold", size: "font.size.md", fill: State === "Full" ? "hud.text" : color, align: "RIGHT" }
      ));
      return layers;
    }
  };
  var ammoCounter = {
    name: "Ammo Counter",
    description: "Rounds in the magazine and in reserve.",
    props: { State: ["Normal", "Low", "Reloading"] },
    size: { w: 160, h: 56 },
    build: ({ State }) => [
      rect("Background", 0, 0, 160, 56, { fill: "hud.surface", radius: "radius.sm" }),
      text(
        "Magazine",
        { Normal: "24", Low: "5", Reloading: "--" }[State],
        12,
        8,
        64,
        40,
        { font: "value", weight: "bold", size: "font.size.xl", fill: { Normal: "hud.text", Low: "hud.danger", Reloading: "hud.disabled-text" }[State], align: "RIGHT" }
      ),
      text(
        "Status",
        { Normal: "AMMO", Low: "LOW AMMO", Reloading: "RELOADING" }[State],
        84,
        10,
        68,
        14,
        { font: "label", weight: "bold", size: "font.size.xs", fill: { Normal: "hud.text-dim", Low: "hud.danger", Reloading: "hud.warning" }[State] }
      ),
      text("Reserve", "/ 120", 84, 26, 68, 20, { font: "value", weight: "regular", size: "font.size.md", fill: "hud.text-dim" })
    ]
  };
  var abilitySlot = {
    name: "Ability Slot",
    description: "One ability with its key. Cooldown covers the icon and shows the seconds left.",
    props: { State: ["Ready", "Cooldown", "Disabled"] },
    size: { w: 64, h: 64 },
    build: ({ State }) => {
      const ready = State === "Ready";
      const layers = [
        rect("Background", 0, 0, 64, 64, {
          fill: "hud.surface",
          stroke: ready ? "hud.accent" : "hud.outline",
          strokeWidth: ready ? "stroke.thick" : "stroke.thin",
          radius: "radius.md"
        }),
        polygon("Icon", 4, 18, 12, 28, 28, { fill: ready ? "hud.accent" : State === "Cooldown" ? "hud.accent-dim" : "hud.disabled" })
      ];
      if (State === "Cooldown") {
        layers.push(rect("Cooldown", 0, 0, 64, 40, { fill: "hud.surface-solid", opacity: 0.7, radius: "radius.md" }));
        layers.push(text("Seconds", "4s", 0, 12, 64, 24, { font: "value", weight: "bold", size: "font.size.lg", fill: "hud.text", align: "CENTER" }));
      }
      layers.push(rect("Key Badge", 4, 46, 16, 14, { fill: ready ? "hud.accent" : "hud.disabled", radius: "radius.sm" }));
      layers.push(text("Key", "Q", 4, 46, 16, 14, {
        font: "label",
        weight: "bold",
        size: "font.size.xs",
        fill: ready ? "hud.text-on-accent" : "hud.disabled-text",
        align: "CENTER"
      }));
      return layers;
    }
  };
  var crosshair = {
    name: "Crosshair",
    description: "Aiming reticle. Hit turns it to the danger color for a moment.",
    props: { Style: ["Cross", "Dot", "Circle"], State: ["Default", "Hit"] },
    size: { w: 48, h: 48 },
    build: ({ Style, State }) => {
      const fill = State === "Hit" ? "hud.danger" : "hud.accent";
      if (Style === "Cross") return [
        rect("Top", 23, 8, 2, 12, { fill }),
        rect("Bottom", 23, 28, 2, 12, { fill }),
        rect("Left", 8, 23, 12, 2, { fill }),
        rect("Right", 28, 23, 12, 2, { fill })
      ];
      if (Style === "Dot") return [ellipse("Dot", 21, 21, 6, 6, { fill })];
      return [ellipse("Ring", 10, 10, 28, 28, { stroke: fill, strokeWidth: "stroke.thick" }), ellipse("Dot", 22, 22, 4, 4, { fill })];
    }
  };
  var objectiveMarker = {
    name: "Objective Marker",
    description: "Points to an objective in the world, with its letter and distance.",
    props: { Type: ["Primary", "Secondary"] },
    size: { w: 64, h: 52 },
    build: ({ Type }) => {
      const primary = Type === "Primary";
      return [
        polygon("Marker", 4, 18, 2, 28, 28, primary ? { fill: "hud.accent" } : { fill: "hud.surface", stroke: "hud.accent", strokeWidth: "stroke.thick" }),
        text("Letter", primary ? "A" : "B", 18, 9, 28, 14, {
          font: "label",
          weight: "bold",
          size: "font.size.sm",
          fill: primary ? "hud.text-on-accent" : "hud.accent",
          align: "CENTER"
        }),
        text("Distance", primary ? "120 m" : "340 m", 0, 34, 64, 16, { font: "value", weight: "regular", size: "font.size.sm", fill: "hud.text", align: "CENTER" })
      ];
    }
  };
  var notification = {
    name: "Notification",
    description: "A short message at the edge of the screen. The stripe and title show how urgent it is.",
    props: { Kind: ["Info", "Warning", "Danger"] },
    size: { w: 280, h: 60 },
    build: ({ Kind }) => {
      const color = { Info: "hud.accent", Warning: "hud.warning", Danger: "hud.danger" }[Kind];
      const [title, body] = {
        Info: ["Checkpoint reached", "Progress saved."],
        Warning: ["Low oxygen", "Find an air tank within 60 seconds."],
        Danger: ["Hull breach", "Leave the engine room now."]
      }[Kind];
      return [
        rect("Background", 0, 0, 280, 60, { fill: "hud.surface", radius: "radius.sm" }),
        rect("Stripe", 0, 0, 4, 60, { fill: color }),
        text("Title", title, 16, 10, 252, 18, { font: "label", weight: "bold", size: "font.size.md", fill: color }),
        text("Body", body, 16, 32, 252, 18, { font: "label", weight: "regular", size: "font.size.sm", fill: "hud.text-dim" })
      ];
    }
  };
  var button = {
    name: "Button",
    description: "Menu button over the game view.",
    props: { Variant: ["Primary", "Ghost", "Danger"], State: ["Default", "Hover", "Disabled"] },
    size: { w: 140, h: 40 },
    build: ({ Variant, State }) => {
      const label = { Primary: "START", Ghost: "OPTIONS", Danger: "QUIT" }[Variant];
      let bg, fg;
      if (State === "Disabled") {
        bg = { fill: "hud.disabled" };
        fg = "hud.disabled-text";
      } else if (Variant === "Primary") {
        bg = { fill: State === "Hover" ? "hud.accent-strong" : "hud.accent" };
        fg = "hud.text-on-accent";
      } else if (Variant === "Ghost") {
        bg = { fill: State === "Hover" ? "hud.accent-deep" : "hud.surface", stroke: State === "Hover" ? "hud.accent-strong" : "hud.accent", strokeWidth: "stroke.thin" };
        fg = State === "Hover" ? "hud.accent-strong" : "hud.accent";
      } else {
        bg = __spreadValues({ fill: "hud.danger" }, State === "Hover" ? { stroke: "hud.text", strokeWidth: "stroke.thick" } : {});
        fg = "hud.text";
      }
      return [
        rect("Background", 0, 0, 140, 40, __spreadProps(__spreadValues({}, bg), { radius: "radius.sm" })),
        text("Label", label, 0, 11, 140, 18, { font: "label", weight: "bold", size: "font.size.sm", fill: fg, align: "CENTER" })
      ];
    }
  };
  var minimap = {
    name: "Minimap",
    description: "Round minimap with the player in the middle, enemies and the objective.",
    props: { Zoom: ["Near", "Far"] },
    size: { w: 128, h: 128 },
    build: ({ Zoom }) => {
      const near = Zoom === "Near";
      const layers = [
        ellipse("Background", 0, 0, 128, 128, { fill: "hud.surface", stroke: "hud.outline", strokeWidth: "stroke.thin" }),
        rect("Grid V", 63, 8, 2, 112, { fill: "hud.accent-deep" }),
        rect("Grid H", 8, 63, 112, 2, { fill: "hud.accent-deep" }),
        ellipse("Range", 32, 32, 64, 64, { stroke: "hud.accent-dim", strokeWidth: "stroke.thin" })
      ];
      if (!near) layers.push(ellipse("Range Inner", 48, 48, 32, 32, { stroke: "hud.accent-dim", strokeWidth: "stroke.thin" }));
      const enemies = near ? [[92, 30], [30, 86]] : [[76, 48], [80, 56], [52, 74]];
      const r = near ? 7 : 4;
      enemies.forEach(([x, y], i) => layers.push(ellipse(`Enemy ${i + 1}`, x, y, r, r, { fill: "hud.danger" })));
      layers.push(polygon("Objective", 4, near ? 100 : 82, near ? 90 : 78, near ? 10 : 7, near ? 10 : 7, { fill: "hud.warning" }));
      layers.push(polygon("Player", 3, 58, 56, 12, 14, { fill: "hud.accent" }));
      return layers;
    }
  };
  var COMPONENTS = [healthBar, ammoCounter, abilitySlot, crosshair, objectiveMarker, notification, button, minimap];
  function variants(def) {
    let out = [{}];
    for (const [k, vals] of Object.entries(def.props)) out = out.flatMap((v) => vals.map((x) => __spreadProps(__spreadValues({}, v), { [k]: x })));
    return out;
  }
  var variantName = (v) => Object.entries(v).map(([k, x]) => `${k}=${x}`).join(", ");

  // src/tokens.ts
  var REF = /^\{([^{}]+)\}$/;
  var CHECKS = {
    color: (v) => typeof v === "string" && /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(v),
    dimension: (v) => typeof v === "string" && /^\d+(\.\d+)?px$/.test(v),
    fontFamily: (v) => typeof v === "string" && v.trim().length > 0,
    fontWeight: (v) => typeof v === "number" && v >= 1 && v <= 1e3,
    duration: (v) => typeof v === "string" && /^\d+ms$/.test(v)
  };
  var TokenError = class extends Error {
  };
  function flatten(tree, source = "tokens") {
    const out = /* @__PURE__ */ new Map();
    const walk = (node, path, inherited) => {
      var _a;
      const type = (_a = node.$type) != null ? _a : inherited;
      if ("$value" in node) {
        if (!type || !(type in CHECKS)) throw new TokenError(`${source}: ${path.join(".")} has no known $type`);
        const raw = node.$value;
        const m = typeof raw === "string" ? REF.exec(raw) : null;
        out.set(path.join("."), {
          path: path.join("."),
          type,
          raw,
          ref: m == null ? void 0 : m[1],
          value: raw,
          description: node.$description
        });
        return;
      }
      for (const [k, v] of Object.entries(node)) {
        if (k.startsWith("$")) continue;
        if (!/^[a-z0-9-]+$/.test(k)) throw new TokenError(`${source}: bad token name "${k}" in ${path.join(".") || "(root)"}`);
        if (typeof v !== "object" || v === null) throw new TokenError(`${source}: ${[...path, k].join(".")} is not a group or token`);
        walk(v, [...path, k], type);
      }
    };
    walk(tree, []);
    return out;
  }
  function resolve(tokens) {
    const done = /* @__PURE__ */ new Map();
    const visit = (path, stack) => {
      const t = tokens.get(path);
      if (!t) throw new TokenError(`unknown reference {${path}}` + (stack.length ? ` from ${stack.at(-1)}` : ""));
      if (done.has(path)) return done.get(path);
      if (stack.includes(path)) throw new TokenError(`reference cycle: ${[...stack, path].join(" -> ")}`);
      let value = t.raw;
      if (t.ref) {
        const target = visit(t.ref, [...stack, path]);
        if (target.type !== t.type) throw new TokenError(`${path} (${t.type}) refers to ${t.ref} (${target.type})`);
        value = target.value;
      } else if (!CHECKS[t.type](t.raw)) {
        throw new TokenError(`${path}: ${JSON.stringify(t.raw)} is not a valid ${t.type}`);
      }
      const r = __spreadProps(__spreadValues({}, t), { value });
      done.set(path, r);
      return r;
    };
    for (const p of tokens.keys()) visit(p, []);
    return done;
  }
  function loadSet(core, themes) {
    const coreMap = flatten(core, "core");
    const resolvedCore = resolve(coreMap);
    const out = [];
    let shape;
    for (const [name, tree] of Object.entries(themes)) {
      const own = flatten(tree, `theme ${name}`);
      for (const p of own.keys()) if (coreMap.has(p)) throw new TokenError(`theme ${name} redefines core token ${p}`);
      const all = resolve(new Map([...coreMap, ...own]));
      const mine = new Map([...own.keys()].map((p) => [p, all.get(p)]));
      const s = [...mine.values()].map((t) => `${t.path}:${t.type}`).sort().join("|");
      if (shape !== void 0 && s !== shape) throw new TokenError(`theme ${name} does not define the same tokens as the first theme`);
      shape = s;
      out.push({ name, tokens: mine });
    }
    return { core: resolvedCore, themes: out };
  }
  function hexToRgba(hex) {
    const h = hex.replace("#", "");
    const n = (i) => parseInt(h.slice(i, i + 2), 16) / 255;
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) : 1 };
  }
  function rgbaToHex(c) {
    const b = (x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, "0");
    return `#${b(c.r)}${b(c.g)}${b(c.b)}${c.a < 1 ? b(c.a) : ""}`;
  }
  var px = (v) => typeof v === "number" ? v : parseFloat(v);
  var toFigmaName = (path) => path.split(".").join("/");
  var fromFigmaName = (name) => name.split("/").join(".");

  // src/plugin/figma-build.ts
  var CORE_COLLECTION = "HUD Core";
  var THEME_COLLECTION = "HUD Theme";
  var PAGE_NAME = "HUD Kit";
  var MARK = "hud-kit";
  function tokenSet() {
    return loadSet(core_tokens_default, { Cyan: theme_cyan_tokens_default, Amber: theme_amber_tokens_default });
  }
  var RESOLVED = {
    color: "COLOR",
    dimension: "FLOAT",
    fontFamily: "STRING",
    fontWeight: "FLOAT"
  };
  function scopesFor(t) {
    const p = t.path;
    if (p.startsWith("color.")) return [];
    if (p.startsWith("radius.")) return ["CORNER_RADIUS"];
    if (p.startsWith("space.")) return ["GAP", "WIDTH_HEIGHT"];
    if (p.startsWith("stroke.")) return ["STROKE_FLOAT"];
    if (p.startsWith("font.size.")) return ["FONT_SIZE"];
    if (p.startsWith("font.family.")) return ["FONT_FAMILY"];
    if (p.startsWith("font.weight.")) return ["FONT_WEIGHT"];
    return ["ALL_SCOPES"];
  }
  function figmaValue(t) {
    if (t.type === "color") return hexToRgba(String(t.value));
    if (t.type === "dimension") return px(t.value);
    if (t.type === "fontWeight") return Number(t.value);
    return String(t.value);
  }
  async function collection(name) {
    var _a;
    const all = await figma.variables.getLocalVariableCollectionsAsync();
    return (_a = all.find((c) => c.name === name)) != null ? _a : figma.variables.createVariableCollection(name);
  }
  async function syncVariables(set = tokenSet()) {
    const coreCol = await collection(CORE_COLLECTION);
    const themeCol = await collection(THEME_COLLECTION);
    coreCol.renameMode(coreCol.modes[0].modeId, "Value");
    const modes = /* @__PURE__ */ new Map();
    const missingModes = [];
    set.themes.forEach((t, i) => {
      const found = themeCol.modes.find((m) => m.name === t.name);
      if (found) modes.set(t.name, found.modeId);
      else if (i === 0) {
        themeCol.renameMode(themeCol.modes[0].modeId, t.name);
        modes.set(t.name, themeCol.modes[0].modeId);
      } else {
        try {
          modes.set(t.name, themeCol.addMode(t.name));
        } catch (e) {
          missingModes.push(t.name);
        }
      }
    });
    const existing = /* @__PURE__ */ new Map();
    for (const v of await figma.variables.getLocalVariablesAsync()) existing.set(`${v.variableCollectionId}|${v.name}`, v);
    const out = { core: coreCol, theme: themeCol, byPath: /* @__PURE__ */ new Map(), modes, created: 0, updated: 0, skipped: [], stale: [], missingModes };
    const want = /* @__PURE__ */ new Set();
    const get = (col, t, type) => {
      const name = toFigmaName(t.path);
      want.add(`${col.id}|${name}`);
      const old = existing.get(`${col.id}|${name}`);
      if (old && old.resolvedType !== type) throw new Error(`variable ${name} exists with type ${old.resolvedType}, the token needs ${type}`);
      if (old) {
        out.updated++;
        return old;
      }
      out.created++;
      return figma.variables.createVariable(name, col, type);
    };
    const coreMode = coreCol.modes[0].modeId;
    for (const t of set.core.values()) {
      const type = RESOLVED[t.type];
      if (!type) {
        out.skipped.push(t.path);
        continue;
      }
      const v = get(coreCol, t, type);
      v.setValueForMode(coreMode, figmaValue(t));
      v.scopes = scopesFor(t);
      v.hiddenFromPublishing = t.path.startsWith("color.");
      if (t.description) v.description = t.description;
      out.byPath.set(t.path, v);
    }
    const first = set.themes[0];
    for (const t of first.tokens.values()) {
      const v = get(themeCol, t, RESOLVED[t.type]);
      v.scopes = ["ALL_FILLS", "STROKE_COLOR", "EFFECT_COLOR"];
      if (t.description) v.description = t.description;
      for (const theme of set.themes) {
        if (!modes.has(theme.name)) continue;
        const tt = theme.tokens.get(t.path);
        const target = tt.ref ? out.byPath.get(tt.ref) : void 0;
        v.setValueForMode(modes.get(theme.name), target ? figma.variables.createVariableAlias(target) : figmaValue(tt));
      }
      out.byPath.set(t.path, v);
    }
    for (const [key, v] of existing) {
      if ((key.startsWith(`${coreCol.id}|`) || key.startsWith(`${themeCol.id}|`)) && !want.has(key)) out.stale.push(v.name);
    }
    return out;
  }
  var STYLE_NAME = { regular: "Regular", bold: "Bold" };
  var fontName = (set, font, weight) => {
    var _a;
    return {
      family: String(set.core.get(`font.family.${font}`).value),
      style: (_a = STYLE_NAME[weight]) != null ? _a : Number(set.core.get(`font.weight.${weight}`).value) >= 600 ? "Bold" : "Regular"
    };
  };
  async function syncStyles(vars, set = tokenSet()) {
    var _a, _b;
    const combos = /* @__PURE__ */ new Map();
    for (const def of COMPONENTS) for (const v of variants(def)) for (const l of def.build(v)) {
      if (l.kind === "text") combos.set(textStyleName(l.font, l.weight, l.size), { font: l.font, weight: l.weight, size: l.size });
    }
    const texts = new Map((await figma.getLocalTextStylesAsync()).map((s) => [s.name, s]));
    const styles = /* @__PURE__ */ new Map();
    for (const [name, c] of combos) {
      const fn = fontName(set, c.font, c.weight);
      await figma.loadFontAsync(fn);
      const s = (_a = texts.get(name)) != null ? _a : figma.createTextStyle();
      s.name = name;
      s.fontName = fn;
      s.fontSize = px(set.core.get(c.size).value);
      s.setBoundVariable("fontSize", vars.byPath.get(c.size));
      styles.set(name, s);
    }
    const effects = await figma.getLocalEffectStylesAsync();
    const glow = (_b = effects.find((s) => s.name === "HUD/Glow")) != null ? _b : figma.createEffectStyle();
    glow.name = "HUD/Glow";
    glow.description = "Soft light in the accent color around active elements.";
    const base = {
      type: "DROP_SHADOW",
      color: { r: 0, g: 0.85, b: 0.94, a: 0.6 },
      offset: { x: 0, y: 0 },
      radius: 8,
      spread: 0,
      visible: true,
      blendMode: "NORMAL"
    };
    glow.effects = [figma.variables.setBoundVariableForEffect(base, "color", vars.byPath.get("hud.accent"))];
    return { text: styles, glow };
  }
  var textStyleName = (font, weight, size) => `HUD/${font === "label" ? "Label" : "Number"} ${weight === "bold" ? "Bold" : "Regular"} ${size.split(".").pop().toUpperCase()}`;
  function solid(vars, path) {
    const v = vars.byPath.get(path);
    if (!v) throw new Error(`no variable for ${path}`);
    return figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", v);
  }
  async function drawLayer(l, vars, styles, set) {
    var _a, _b;
    if (l.kind === "text") {
      const t = figma.createText();
      t.name = l.name;
      t.fontName = fontName(set, l.font, l.weight);
      t.characters = l.text;
      t.textAutoResize = "NONE";
      t.resize(l.w, l.h);
      t.x = l.x;
      t.y = l.y;
      t.textAlignHorizontal = (_a = l.align) != null ? _a : "LEFT";
      t.textAlignVertical = "CENTER";
      await t.setTextStyleIdAsync(styles.get(textStyleName(l.font, l.weight, l.size)).id);
      t.fills = [solid(vars, l.fill)];
      if (l.opacity !== void 0) t.opacity = l.opacity;
      return t;
    }
    const node = l.kind === "rect" ? figma.createRectangle() : l.kind === "ellipse" ? figma.createEllipse() : figma.createPolygon();
    if (node.type === "POLYGON") node.pointCount = (_b = l.points) != null ? _b : 4;
    node.name = l.name;
    node.resize(l.w, l.h);
    node.x = l.x;
    node.y = l.y;
    node.fills = l.fill ? [solid(vars, l.fill)] : [];
    node.strokes = l.stroke ? [solid(vars, l.stroke)] : [];
    if (l.stroke && l.strokeWidth) {
      node.strokeAlign = "CENTER";
      node.strokeWeight = px(set.core.get(l.strokeWidth).value);
      node.setBoundVariable("strokeWeight", vars.byPath.get(l.strokeWidth));
    }
    if (l.radius && node.type === "RECTANGLE") {
      for (const corner of ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"]) {
        node.setBoundVariable(corner, vars.byPath.get(l.radius));
      }
    }
    if (l.opacity !== void 0) node.opacity = l.opacity;
    return node;
  }
  async function drawVariant(def, v, vars, styles, set) {
    const c = figma.createComponent();
    c.name = variantName(v);
    c.resize(def.size.w, def.size.h);
    c.fills = [];
    c.clipsContent = false;
    for (const l of def.build(v)) c.appendChild(await drawLayer(l, vars, styles, set));
    return c;
  }
  async function buildComponents(set = tokenSet()) {
    const vars = await syncVariables(set);
    const { text: styles, glow } = await syncStyles(vars, set);
    let page = figma.root.children.find((p) => p.name === PAGE_NAME);
    if (!page) {
      page = figma.createPage();
      page.name = PAGE_NAME;
    }
    await page.loadAsync();
    await figma.setCurrentPageAsync(page);
    for (const n of [...page.children]) if (n.getPluginData(MARK) === "1") n.remove();
    const sets = [];
    let y = 0, count = 0;
    for (const def of COMPONENTS) {
      const comps = [];
      for (const v of variants(def)) comps.push(await drawVariant(def, v, vars, styles, set));
      const cs = figma.combineAsVariants(comps, page);
      cs.name = def.name;
      cs.description = def.description;
      const gap = 16, perRow = Math.max(1, Math.floor(1e3 / (def.size.w + gap)));
      comps.forEach((c, i) => {
        c.x = gap + i % perRow * (def.size.w + gap);
        c.y = gap + Math.floor(i / perRow) * (def.size.h + gap);
      });
      const rows = Math.ceil(comps.length / perRow), cols = Math.min(perRow, comps.length);
      cs.resizeWithoutConstraints(gap + cols * (def.size.w + gap), gap + rows * (def.size.h + gap));
      cs.x = 0;
      cs.y = y;
      cs.setPluginData(MARK, "1");
      if (def.name === "Button") {
        for (const c of comps) if (c.name.startsWith("Variant=Primary") && !c.name.endsWith("Disabled")) await c.setEffectStyleIdAsync(glow.id);
      }
      y += cs.height + 40;
      count += comps.length;
      sets.push(cs);
    }
    const previews = [];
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
      f.setExplicitVariableModeForCollection(vars.theme, vars.modes.get(theme.name));
      f.x = x;
      f.y = 0;
      f.setPluginData(MARK, "1");
      page.appendChild(f);
      previews.push(f);
      x += 400;
    }
    return { sets, variants: count, previews, vars };
  }
  async function exportTokens() {
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const coreCol = cols.find((c) => c.name === CORE_COLLECTION);
    const themeCol = cols.find((c) => c.name === THEME_COLLECTION);
    if (!coreCol || !themeCol) throw new Error("No HUD Kit variables in this file. Run Create variables first.");
    const put = (tree, path, leaf) => {
      var _a;
      const parts = path.split(".");
      let node = tree;
      for (const p of parts.slice(0, -1)) node = (_a = node[p]) != null ? _a : node[p] = {};
      node[parts.at(-1)] = leaf;
    };
    const toToken = async (v, value) => {
      const path = fromFigmaName(v.name);
      if (typeof value === "object" && value !== null && "type" in value && value.type === "VARIABLE_ALIAS") {
        const target = await figma.variables.getVariableByIdAsync(value.id);
        if (!target) throw new Error(`${v.name} points to a missing variable`);
        return { $type: typeOf(target), $value: `{${fromFigmaName(target.name)}}` };
      }
      if (v.resolvedType === "COLOR") return { $type: "color", $value: rgbaToHex(value) };
      if (v.resolvedType === "STRING") return { $type: "fontFamily", $value: value };
      if (path.startsWith("font.weight.")) return { $type: "fontWeight", $value: value };
      return { $type: "dimension", $value: `${value}px` };
    };
    const typeOf = (v) => v.resolvedType === "COLOR" ? "color" : v.resolvedType === "STRING" ? "fontFamily" : fromFigmaName(v.name).startsWith("font.weight.") ? "fontWeight" : "dimension";
    const out = { core: {}, themes: {} };
    const vars = await figma.variables.getLocalVariablesAsync();
    for (const v of vars.filter((x) => x.variableCollectionId === coreCol.id)) {
      const leaf = await toToken(v, v.valuesByMode[coreCol.modes[0].modeId]);
      if (v.description) leaf.$description = v.description;
      put(out.core, fromFigmaName(v.name), leaf);
    }
    for (const m of themeCol.modes) {
      const tree = {};
      for (const v of vars.filter((x) => x.variableCollectionId === themeCol.id)) {
        const leaf = await toToken(v, v.valuesByMode[m.modeId]);
        if (v.description) leaf.$description = v.description;
        put(tree, fromFigmaName(v.name), leaf);
      }
      out.themes[m.name.toLowerCase()] = tree;
    }
    return out;
  }

  // src/plugin/code.ts
  async function run(type) {
    if (type === "variables") {
      const v = await syncVariables();
      await syncStyles(v);
      return `Variables ready: ${v.created} created, ${v.updated} updated, modes ${[...v.modes.keys()].join(" and ")}.` + (v.missingModes.length ? ` Figma did not allow more modes, so these themes are missing: ${v.missingModes.join(", ")}.` : "") + (v.stale.length ? ` Not in the tokens any more: ${v.stale.join(", ")}.` : "");
    }
    if (type === "components") {
      const r = await buildComponents();
      return `Built ${r.sets.length} components with ${r.variants} variants on the HUD Kit page.` + (r.vars.missingModes.length ? ` Themes without a mode: ${r.vars.missingModes.join(", ")}.` : "");
    }
    if (type === "export") {
      const t = await exportTokens();
      figma.ui.postMessage({ type: "exported", files: __spreadValues({
        "core.tokens.json": t.core
      }, Object.fromEntries(Object.entries(t.themes).map(([k, v]) => [`theme.${k}.tokens.json`, v]))) });
      return "Tokens exported.";
    }
    figma.closePlugin();
    return "";
  }
  function report(text2, error = false) {
    figma.notify(text2, { error });
    figma.ui.postMessage({ type: "status", text: text2, error });
  }
  if (figma.command === "variables" || figma.command === "components") {
    run(figma.command).then((t) => figma.closePlugin(t), (e) => figma.closePlugin(`HUD Kit: ${e.message}`));
  } else {
    figma.showUI(__html__, { width: 360, height: 440, themeColors: true });
    figma.ui.onmessage = async (msg) => {
      try {
        const t = await run(msg.type);
        if (t) report(t);
      } catch (e) {
        report(`HUD Kit: ${e.message}`, true);
      }
    };
  }
})();
