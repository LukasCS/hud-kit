"use strict";
(() => {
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
  var rect = (name, x, y, w, h, o = {}) => ({ kind: "rect", name, x, y, w, h, ...o });
  var ellipse = (name, x, y, w, h, o = {}) => ({ kind: "ellipse", name, x, y, w, h, ...o });
  var polygon = (name, points, x, y, w, h, o = {}) => ({ kind: "polygon", name, points, x, y, w, h, ...o });
  var text = (name, t, x, y, w, h, o) => ({ kind: "text", name, text: t, x, y, w, h, ...o });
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
        bg = { fill: "hud.danger", ...State === "Hover" ? { stroke: "hud.text", strokeWidth: "stroke.thick" } : {} };
        fg = "hud.text";
      }
      return [
        rect("Background", 0, 0, 140, 40, { ...bg, radius: "radius.sm" }),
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
    for (const [k, vals] of Object.entries(def.props)) out = out.flatMap((v) => vals.map((x) => ({ ...v, [k]: x })));
    return out;
  }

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
      const type = node.$type ?? inherited;
      if ("$value" in node) {
        if (!type || !(type in CHECKS)) throw new TokenError(`${source}: ${path.join(".")} has no known $type`);
        const raw = node.$value;
        const m = typeof raw === "string" ? REF.exec(raw) : null;
        out.set(path.join("."), {
          path: path.join("."),
          type,
          raw,
          ref: m?.[1],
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
      const r = { ...t, value };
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
  var px = (v) => typeof v === "number" ? v : parseFloat(v);

  // penpot/src/penpot-build.ts
  var PAGE_NAME = "HUD Kit";
  var THEME_GROUP = "HUD";
  var SET_CORE = "HUD/Core";
  var SET_EFFECTS = "HUD/Effects";
  var setOfTheme = (theme) => `HUD/${theme}`;
  var TYPO_PATH = "HUD";
  var GLOW_TOKEN = "effect.glow";
  var MARK = "hud-kit";
  function tokenSet() {
    return loadSet(core_tokens_default, { Cyan: theme_cyan_tokens_default, Amber: theme_amber_tokens_default });
  }
  function penpotType(t) {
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
  var spec = (t, type) => ({
    type,
    name: t.path,
    value: String(t.raw),
    ...t.description ? { description: t.description } : {}
  });
  function plan(set = tokenSet()) {
    const skipped = [];
    const coreTokens = [];
    for (const t of set.core.values()) {
      const type = penpotType(t);
      if (type) coreTokens.push(spec(t, type));
      else skipped.push(t.path);
    }
    const glow = {
      type: "shadow",
      name: GLOW_TOKEN,
      description: "Soft light in the accent color around active elements.",
      value: [{ color: "{hud.accent}", offsetX: "0", offsetY: "0", blur: "8", spread: "0", inset: "false" }]
    };
    return {
      sets: [
        { name: SET_CORE, tokens: coreTokens },
        ...set.themes.map((th) => ({ name: setOfTheme(th.name), tokens: [...th.tokens.values()].map((t) => spec(t, penpotType(t))) })),
        // Last, because Penpot refuses a reference to a token that no set has yet (the glow uses hud.accent).
        { name: SET_EFFECTS, tokens: [glow] }
      ],
      themes: set.themes.map((th) => ({ name: th.name, sets: [SET_CORE, SET_EFFECTS, setOfTheme(th.name)] })),
      skipped
    };
  }
  var same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
  var norm = (v) => Array.isArray(v) && v.length === 1 && typeof v[0] === "string" ? v[0] : v;
  var canon = (v) => {
    v = norm(v);
    if (Array.isArray(v)) return v.map(canon);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, canon(x)]));
    return typeof v === "boolean" || typeof v === "number" ? String(v) : v;
  };
  function syncTokens(p = plan()) {
    const cat = penpot.library.local.tokens;
    const r = { created: 0, updated: 0, changed: [], unchanged: 0, stale: [], skipped: p.skipped, activeTheme: "" };
    for (const s of p.sets) {
      const set = cat.sets.find((x) => x.name === s.name) ?? cat.addSet({ name: s.name, active: s.name === SET_CORE });
      const wanted = new Set(s.tokens.map((t) => t.name));
      for (const t of s.tokens) {
        let tok = set.tokens.find((x) => x.name === t.name);
        if (tok && tok.type !== t.type) {
          tok.remove();
          tok = void 0;
        }
        if (!tok) {
          tok = set.addToken({ type: t.type, name: t.name, value: t.value });
          r.created++;
        } else if (!same(tok.value, t.value) || (tok.description || "") !== (t.description ?? "")) {
          r.changed.push(`${t.name}: ${JSON.stringify(tok.value)} -> ${JSON.stringify(t.value)}`);
          tok.value = t.value;
          r.updated++;
        } else {
          r.unchanged++;
          continue;
        }
        tok.description = t.description ?? "";
      }
      for (const tok of set.tokens) if (!wanted.has(tok.name)) r.stale.push(`${s.name} ${tok.name}`);
    }
    const before = cat.themes.find((t) => t.group === THEME_GROUP && t.active)?.name;
    for (const th of p.themes) {
      const theme = cat.themes.find((t) => t.group === THEME_GROUP && t.name === th.name) ?? cat.addTheme({ group: THEME_GROUP, name: th.name });
      const has = new Set(theme.activeSets.map((s) => s.name));
      for (const name of th.sets) if (!has.has(name)) theme.addSet(cat.sets.find((x) => x.name === name));
      for (const s of theme.activeSets) if (!th.sets.includes(s.name)) theme.removeSet(s);
    }
    r.activeTheme = p.themes.some((t) => t.name === before) ? before : p.themes[0].name;
    setTheme(r.activeTheme);
    return r;
  }
  function setTheme(name) {
    const theme = penpot.library.local.tokens.themes.find((t) => t.group === THEME_GROUP && t.name === name);
    if (!theme) throw new Error(`No HUD theme called ${name}. Run Create tokens first.`);
    if (!theme.active) theme.active = true;
  }
  var typographyName = (l) => `${l.font === "label" ? "Label" : "Number"} ${l.weight === "bold" ? "Bold" : "Regular"} ${l.size.split(".").pop().toUpperCase()}`;
  function findFont(set, l) {
    const family = String(set.core.get(`font.family.${l.font}`).value);
    const weight = String(set.core.get(`font.weight.${l.weight}`).value);
    const font = penpot.fonts.all.find((f) => f.name === family);
    if (!font) throw new Error(`Penpot has no font called ${family}`);
    const variant = font.variants.find((v) => v.fontWeight === weight && v.fontStyle === "normal");
    if (!variant) throw new Error(`${family} has no weight ${weight}`);
    return { font, variant };
  }
  function syncTypographies(set = tokenSet()) {
    const combos = /* @__PURE__ */ new Map();
    for (const def of COMPONENTS) for (const v of variants(def)) for (const l of def.build(v)) {
      if (l.kind === "text") combos.set(typographyName(l), l);
    }
    const lib = penpot.library.local;
    const out = /* @__PURE__ */ new Map();
    for (const [name, l] of [...combos].sort(([a], [b]) => a.localeCompare(b))) {
      const t = lib.typographies.find((x) => x.path === TYPO_PATH && x.name === name) ?? lib.createTypography();
      t.name = name;
      t.path = TYPO_PATH;
      const { font, variant } = findFont(set, l);
      t.setFont(font, variant);
      t.fontSize = String(px(set.core.get(l.size).value));
      out.set(name, t);
    }
    return out;
  }
  function polygonPath(points, w, h) {
    if (points === 3) return `M ${w / 2} 0 L ${w} ${h} L 0 ${h} Z`;
    return `M ${w / 2} 0 L ${w} ${h / 2} L ${w / 2} ${h} L 0 ${h / 2} Z`;
  }
  function tokenByName(ctx, name) {
    const t = ctx.tokens.get(name);
    if (!t) throw new Error(`No token ${name} in the HUD sets. Run Create tokens first.`);
    return t;
  }
  function placeIn(board, s, l) {
    board.appendChild(s);
    s.bringToFront();
    s.parentX = l.x;
    s.parentY = l.y;
  }
  function drawLayer(ctx, board, l) {
    if (l.kind === "text") {
      const t = penpot.createText(l.text);
      if (!t) throw new Error(`Penpot did not create the text ${l.name}`);
      t.name = l.name;
      t.growType = "fixed";
      placeIn(board, t, l);
      t.resize(l.w, l.h);
      t.align = (l.align ?? "LEFT").toLowerCase();
      t.verticalAlign = "center";
      ctx.typos.get(typographyName(l)).applyToText(t);
      t.applyToken(tokenByName(ctx, `font.family.${l.font}`), ["fontFamilies"]);
      t.applyToken(tokenByName(ctx, `font.weight.${l.weight}`), ["fontWeight"]);
      t.applyToken(tokenByName(ctx, l.size), ["fontSize"]);
      t.fills = [{ fillColor: "#000000", fillOpacity: 1 }];
      t.applyToken(tokenByName(ctx, l.fill), ["fill"]);
      if (l.opacity !== void 0) t.opacity = l.opacity;
      return t;
    }
    const s = l.kind === "rect" ? penpot.createRectangle() : l.kind === "ellipse" ? penpot.createEllipse() : penpot.createPath();
    s.name = l.name;
    if (l.kind === "polygon") s.d = polygonPath(l.points ?? 4, l.w, l.h);
    placeIn(board, s, l);
    if (l.kind !== "polygon") s.resize(l.w, l.h);
    s.fills = l.fill ? [{ fillColor: "#000000", fillOpacity: 1 }] : [];
    s.strokes = l.stroke ? [{
      strokeColor: "#000000",
      strokeOpacity: 1,
      strokeStyle: "solid",
      strokeAlignment: "center",
      strokeWidth: l.strokeWidth ? px(ctx.set.core.get(l.strokeWidth).value) : 1
    }] : [];
    if (l.fill) s.applyToken(tokenByName(ctx, l.fill), ["fill"]);
    if (l.stroke) {
      s.applyToken(tokenByName(ctx, l.stroke), ["strokeColor"]);
      if (l.strokeWidth) s.applyToken(tokenByName(ctx, l.strokeWidth), ["strokeWidth"]);
    }
    if (l.radius && l.kind === "rect") {
      s.applyToken(tokenByName(ctx, l.radius), ["borderRadiusTopLeft", "borderRadiusTopRight", "borderRadiusBottomRight", "borderRadiusBottomLeft"]);
    }
    if (l.opacity !== void 0) s.opacity = l.opacity;
    return s;
  }
  function drawVariant(ctx, def, v, x, y) {
    const b = penpot.createBoard();
    b.name = Object.values(v).join(", ");
    b.x = x;
    b.y = y;
    b.resize(def.size.w, def.size.h);
    b.fills = [];
    b.clipContent = false;
    for (const l of def.build(v)) drawLayer(ctx, b, l);
    return b;
  }
  async function buildComponents(set = tokenSet(), log2 = () => {
  }) {
    const tokens = syncTokens(plan(set));
    const typos = syncTypographies(set);
    const ctx = { set, typos, tokens: /* @__PURE__ */ new Map() };
    for (const s of penpot.library.local.tokens.sets) {
      if (s.name.startsWith("HUD/")) {
        for (const t of s.tokens) if (!ctx.tokens.has(t.name)) ctx.tokens.set(t.name, t);
      }
    }
    let page = penpot.currentFile?.pages.find((p) => p.name === PAGE_NAME);
    if (!page) {
      page = penpot.createPage();
      page.name = PAGE_NAME;
    }
    await penpot.openPage(page);
    const old = page.root.children.filter((s) => s.getPluginData(MARK) === "1");
    for (const s of old) s.remove();
    for (const c of penpot.library.local.components) if (c.getPluginData(MARK) === "1" && !c.mainInstance()) c.remove();
    if (old.length) log2(`Removed ${old.length} boards of an earlier build.`);
    const r = { containers: 0, variants: 0, layers: 0, previews: 0, tokens };
    const glow = tokenByName(ctx, GLOW_TOKEN);
    const defaults = [];
    let y = 0;
    for (const def of COMPONENTS) {
      const gap = 16, perRow = Math.max(1, Math.floor(1e3 / (def.size.w + gap)));
      const vs = variants(def);
      const boards = vs.map((v, i) => drawVariant(ctx, def, v, gap + i % perRow * (def.size.w + gap), y + gap + Math.floor(i / perRow) * (def.size.h + gap)));
      r.layers += boards.reduce((n, b) => n + b.children.length, 0);
      const comps = boards.map((b) => {
        const c = penpot.library.local.createComponent([b]);
        c.setPluginData(MARK, "1");
        return c;
      });
      const container = penpot.createVariantFromComponents(boards);
      container.name = def.name;
      container.setPluginData(MARK, "1");
      const props = Object.keys(def.props);
      const vinfo = container.variants;
      if (!vinfo) throw new Error(`${def.name}: Penpot did not make a variant container`);
      vinfo.renameProperty(0, props[0]);
      for (let i = 1; i < props.length; i++) {
        vinfo.addProperty();
        vinfo.renameProperty(i, props[i]);
      }
      const byBoard = new Map(vinfo.variantComponents().map((c) => [c.mainInstance().id, c]));
      boards.forEach((b, i) => {
        const comp = byBoard.get(b.id);
        if (!comp || !comp.isVariant()) throw new Error(`${def.name}: variant ${b.name} is not in the container`);
        props.forEach((p, k) => comp.setVariantProperty(k, vs[i][p]));
        comp.annotation = def.description;
      });
      if (def.name === "Button") {
        boards.forEach((b, i) => {
          if (vs[i].Variant === "Primary" && vs[i].State !== "Disabled") b.applyToken(glow, ["shadow"]);
        });
      }
      defaults.push(byBoard.get(boards[0].id) ?? comps[0]);
      container.x = 0;
      container.y = y;
      y += container.height + 56;
      r.containers++;
      r.variants += boards.length;
      log2(`${def.name}: ${boards.length} variants, properties ${props.join(", ")}.`);
    }
    const preview = penpot.createBoard();
    preview.name = "Preview";
    preview.setPluginData(MARK, "1");
    preview.x = 1100;
    preview.y = 0;
    preview.fills = [{ fillColor: "#000000", fillOpacity: 1 }];
    preview.applyToken(tokenByName(ctx, "hud.surface-solid"), ["fill"]);
    let py = 24, pw = 0;
    for (const c of defaults) {
      const inst = c.instance();
      preview.appendChild(inst);
      inst.bringToFront();
      inst.parentX = 24;
      inst.parentY = py;
      py += inst.height + 16;
      pw = Math.max(pw, inst.width);
    }
    preview.resize(pw + 48, py + 8);
    r.previews = 1;
    return r;
  }
  async function checkBuild(set = tokenSet()) {
    const checks = [];
    const add = (name, problems, okDetail) => checks.push({ name, ok: problems.length === 0, detail: problems.length ? problems.slice(0, 5).join("; ") + (problems.length > 5 ? ` (+${problems.length - 5} more)` : "") : okDetail });
    const p = plan(set);
    const cat = penpot.library.local.tokens;
    const tokenProblems = [];
    let tokenCount = 0;
    for (const s of p.sets) {
      const got = cat.sets.find((x) => x.name === s.name);
      if (!got) {
        tokenProblems.push(`no set ${s.name}`);
        continue;
      }
      for (const t of s.tokens) {
        tokenCount++;
        const g = got.tokens.find((x) => x.name === t.name);
        if (!g) tokenProblems.push(`${s.name}: no ${t.name}`);
        else if (g.type !== t.type) tokenProblems.push(`${t.name}: type ${g.type}, expected ${t.type}`);
        else if (!same(g.value, t.value)) tokenProblems.push(`${t.name}: value ${JSON.stringify(g.value)}, expected ${JSON.stringify(t.value)}`);
      }
    }
    add("token sets", tokenProblems, `${p.sets.length} sets, ${tokenCount} tokens, values as in the token files (${p.skipped.length} durations have no Penpot type)`);
    const themeProblems = [];
    for (const th of p.themes) {
      const got = cat.themes.find((t) => t.group === THEME_GROUP && t.name === th.name);
      if (!got) {
        themeProblems.push(`no theme ${th.name}`);
        continue;
      }
      const names = got.activeSets.map((s) => s.name).sort();
      if (JSON.stringify(names) !== JSON.stringify([...th.sets].sort())) themeProblems.push(`${th.name} uses ${names.join(", ")}`);
    }
    add("themes", themeProblems, `${p.themes.map((t) => t.name).join(" and ")} in group ${THEME_GROUP}`);
    const typoProblems = [];
    const typos = penpot.library.local.typographies.filter((t) => t.path === TYPO_PATH);
    const wantTypos = /* @__PURE__ */ new Map();
    for (const def of COMPONENTS) for (const v of variants(def)) for (const l of def.build(v)) if (l.kind === "text") wantTypos.set(typographyName(l), l);
    for (const [name, l] of wantTypos) {
      const t = typos.find((x) => x.name === name);
      if (!t) {
        typoProblems.push(`no typography ${name}`);
        continue;
      }
      const fam = String(set.core.get(`font.family.${l.font}`).value);
      if (t.fontFamily !== fam) typoProblems.push(`${name}: font ${t.fontFamily}`);
      if (Number(t.fontWeight) !== Number(set.core.get(`font.weight.${l.weight}`).value)) typoProblems.push(`${name}: weight ${t.fontWeight}`);
      if (Number(t.fontSize) !== px(set.core.get(l.size).value)) typoProblems.push(`${name}: size ${t.fontSize}`);
    }
    add("typographies", typoProblems, `${wantTypos.size} typographies with the right font, weight and size`);
    const page = penpot.currentFile?.pages.find((x) => x.name === PAGE_NAME);
    if (!page) {
      add("components", ["no HUD Kit page"], "");
      return { checks, bound: 0 };
    }
    await penpot.openPage(page);
    const compProblems = [];
    let bound = 0, variantCount = 0, layerCount = 0;
    const root = page.root;
    const containers = root.children.filter((s) => s.type === "board" && s.isVariantContainer());
    if (containers.length !== COMPONENTS.length) compProblems.push(`${containers.length} variant containers, expected ${COMPONENTS.length}`);
    for (const def of COMPONENTS) {
      const c = containers.find((x) => x.name === def.name);
      if (!c) {
        compProblems.push(`no ${def.name}`);
        continue;
      }
      const props = Object.keys(def.props);
      if (JSON.stringify(c.variants?.properties) !== JSON.stringify(props)) compProblems.push(`${def.name}: properties ${c.variants?.properties}`);
      const keyOf = (x) => {
        const comp = x.component();
        return comp?.isVariant() ? props.map((k) => comp.variantProps[k]).join(", ") : "";
      };
      for (const v of variants(def)) {
        const vname = props.map((k) => v[k]).join(", ");
        const b = c.children.find((x) => keyOf(x) === vname);
        if (!b) {
          compProblems.push(`${def.name}: no variant ${vname}`);
          continue;
        }
        variantCount++;
        if (Math.round(b.width) !== def.size.w || Math.round(b.height) !== def.size.h) compProblems.push(`${def.name} ${vname}: size ${b.width}x${b.height}`);
        const layers = def.build(v);
        const kids = [...b.children].sort((x, y) => x.parentIndex - y.parentIndex);
        if (kids.length !== layers.length) {
          compProblems.push(`${def.name} ${vname}: ${kids.length} layers, expected ${layers.length}`);
          continue;
        }
        layers.forEach((l, i) => {
          const n = kids[i];
          const where = `${def.name} ${vname} ${l.name}`;
          layerCount++;
          if (n.name !== l.name) compProblems.push(`${where}: named ${n.name}`);
          const type = { rect: "rectangle", ellipse: "ellipse", polygon: "path", text: "text" }[l.kind];
          if (n.type !== type) compProblems.push(`${where}: ${n.type}, expected ${type}`);
          if ([n.parentX, n.parentY, n.width, n.height].map(Math.round).join() !== [l.x, l.y, l.w, l.h].join()) {
            compProblems.push(`${where}: at ${[n.parentX, n.parentY, n.width, n.height].map(Math.round).join(",")}, expected ${[l.x, l.y, l.w, l.h].join(",")}`);
          }
          const want = {};
          if (l.fill) want.fill = l.fill;
          if (l.kind === "text") {
            want.fontFamilies = `font.family.${l.font}`;
            want.fontWeight = `font.weight.${l.weight}`;
            want.fontSize = l.size;
          } else {
            if (l.stroke) want.strokeColor = l.stroke;
            if (l.stroke && l.strokeWidth) want.strokeWidth = l.strokeWidth;
            if (l.radius && l.kind === "rect") for (const k of ["borderRadiusTopLeft", "borderRadiusTopRight", "borderRadiusBottomRight", "borderRadiusBottomLeft"]) want[k] = l.radius;
          }
          const got = n.tokens;
          for (const [k, tok] of Object.entries(want)) {
            if (got[k] !== tok) compProblems.push(`${where}: ${k} bound to ${got[k] ?? "nothing"}, expected ${tok}`);
            else bound++;
          }
          if (l.kind !== "text") {
            if (n.fills !== "mixed" && (n.fills?.length ?? 0) !== (l.fill ? 1 : 0)) compProblems.push(`${where}: ${n.fills?.length} fills`);
            if ((n.strokes?.length ?? 0) !== (l.stroke ? 1 : 0)) compProblems.push(`${where}: ${n.strokes?.length} strokes`);
          } else if (n.characters !== l.text) compProblems.push(`${where}: text ${n.characters}`);
          if (l.opacity !== void 0 && Math.abs(n.opacity - l.opacity) > 1e-3) compProblems.push(`${where}: opacity ${n.opacity}`);
        });
      }
    }
    add("components", compProblems, `${containers.length} components, ${variantCount} variants, ${layerCount} layers, ${bound} token bindings as in the component data`);
    const button2 = containers.find((x) => x.name === "Button");
    const variantOf = (x) => {
      const comp = x.component();
      return comp?.isVariant() ? Object.values(comp.variantProps).join(", ") : x.name;
    };
    const glowing = button2 ? button2.children.filter((b) => b.tokens.shadow === GLOW_TOKEN).map(variantOf).sort() : [];
    add(
      "glow",
      JSON.stringify(glowing) === JSON.stringify(["Primary, Default", "Primary, Hover"]) ? [] : [`glow on ${glowing.join(" / ") || "nothing"}`],
      "the glow shadow token is on Button Primary Default and Primary Hover"
    );
    const preview = root.children.find((s) => s.name === "Preview" && s.getPluginData(MARK) === "1");
    const pv = preview ? [...preview.children].sort((x, y) => x.parentIndex - y.parentIndex).map((s) => s.isComponentInstance() ? s.componentRefShape()?.parent?.name ?? s.name : `not an instance: ${s.name}`) : [];
    add(
      "preview",
      JSON.stringify(pv) === JSON.stringify(COMPONENTS.map((d) => d.name)) ? [] : [`preview holds ${pv.join(", ") || "nothing"}`],
      `one preview board with an instance of each of the ${COMPONENTS.length} components`
    );
    return { checks, bound };
  }
  function exportTokens() {
    const cat = penpot.library.local.tokens;
    const coreSet = cat.sets.find((s) => s.name === SET_CORE);
    if (!coreSet) throw new Error("No HUD Kit tokens in this file. Run Create tokens first.");
    const put = (tree2, path, leaf2) => {
      const parts = path.split(".");
      let node = tree2;
      for (const p of parts.slice(0, -1)) node = node[p] ?? (node[p] = {});
      node[parts.at(-1)] = leaf2;
    };
    const leaf = (t) => {
      const v = norm(t.value);
      const type = {
        color: "color",
        borderRadius: "dimension",
        borderWidth: "dimension",
        spacing: "dimension",
        fontSizes: "dimension",
        fontFamilies: "fontFamily",
        fontWeights: "fontWeight"
      }[t.type];
      if (!type) return null;
      const isRef = typeof v === "string" && /^\{[^{}]+\}$/.test(v);
      const out = { $type: type, $value: type === "fontWeight" && !isRef ? Number(v) : v };
      if (t.description) out.$description = t.description;
      return out;
    };
    const tree = (s) => {
      const out = {};
      for (const t of s.tokens) {
        const l = leaf(t);
        if (l) put(out, t.name, l);
      }
      return out;
    };
    const themes = {};
    for (const th of cat.themes.filter((t) => t.group === THEME_GROUP)) {
      const own = cat.sets.find((s) => s.name === setOfTheme(th.name));
      if (own) themes[th.name.toLowerCase()] = tree(own);
    }
    return { core: tree(coreSet), themes };
  }

  // penpot/src/plugin.ts
  function log(line) {
    console.log(`[HUD Kit] ${line}`);
    penpot.ui.sendMessage({ type: "log", line });
  }
  async function run(msg) {
    if (msg.type === "tokens") {
      const r = syncTokens(plan());
      for (const c of r.changed) log(`Updated ${c}`);
      const typos = syncTypographies();
      return `Tokens ready: ${r.created} created, ${r.updated} updated, ${r.unchanged} unchanged; themes Cyan and Amber, ${r.activeTheme} active; ${typos.size} typographies.` + (r.skipped.length ? ` No Penpot token type for: ${r.skipped.join(", ")}.` : "") + (r.stale.length ? ` Not in the token files any more: ${r.stale.join(", ")}.` : "");
    }
    if (msg.type === "components") {
      const r = await buildComponents(void 0, log);
      return `Built ${r.containers} components with ${r.variants} variants (${r.layers} layers) on the HUD Kit page, and a preview.`;
    }
    if (msg.type === "theme") {
      setTheme(msg.name);
      return `Theme ${msg.name} is active.`;
    }
    if (msg.type === "check") {
      const { checks } = await checkBuild();
      for (const c of checks) log(`${c.ok ? "PASS" : "FAIL"} ${c.name}: ${c.detail}`);
      const ok = checks.filter((c) => c.ok).length;
      if (ok !== checks.length) throw new Error(`Check: ${ok} of ${checks.length} passed.`);
      return `Check: ${ok} of ${checks.length} passed.`;
    }
    const t = exportTokens();
    penpot.ui.sendMessage({ type: "exported", files: {
      "core.tokens.json": t.core,
      ...Object.fromEntries(Object.entries(t.themes).map(([k, v]) => [`theme.${k}.tokens.json`, v]))
    } });
    return "Tokens exported.";
  }
  penpot.ui.open("HUD Kit", `ui.html?theme=${penpot.theme}`, { width: 360, height: 600 });
  log(`Penpot ${penpot.version}, HUD Kit with ${COMPONENTS.length} components.`);
  penpot.ui.onMessage(async (msg) => {
    const started = Date.now();
    log(`Command: ${msg.type}${msg.type === "theme" ? ` ${msg.name}` : ""}`);
    try {
      const text2 = await run(msg);
      log(`${text2} (${Date.now() - started} ms)`);
      penpot.ui.sendMessage({ type: "status", text: text2, error: false });
    } catch (e) {
      const text2 = `HUD Kit: ${e.message}`;
      log(`ERROR ${text2}`);
      penpot.ui.sendMessage({ type: "status", text: text2, error: true });
    }
  });
})();
