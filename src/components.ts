// The HUD components, described once as data. Every color is a semantic token (hud.*) and every
// radius, stroke and font size is a core token, so the Figma plugin and the SVG preview draw the
// same thing and switch themes the same way.

export type Paint = `hud.${string}`;
type Dim = `radius.${string}` | `stroke.${string}`;
type FontSize = `font.size.${string}`;

interface Base { name: string; x: number; y: number; w: number; h: number; opacity?: number }
export interface Shape extends Base {
  kind: "rect" | "ellipse" | "polygon";
  points?: 3 | 4;                 // polygon: 3 = triangle pointing up, 4 = diamond
  fill?: Paint;
  stroke?: Paint;
  strokeWidth?: Dim;
  radius?: Dim;
}
export interface Text extends Base {
  kind: "text";
  text: string;
  font: "label" | "value";        // font.family.label / font.family.value
  weight: "regular" | "bold";     // font.weight.*
  size: FontSize;
  fill: Paint;
  align?: "LEFT" | "CENTER" | "RIGHT";
}
export type Layer = Shape | Text;
export type Variant = Record<string, string>;
export interface ComponentDef {
  name: string;
  description: string;
  props: Record<string, string[]>;
  size: { w: number; h: number };
  build: (v: Variant) => Layer[];
}

const rect = (name: string, x: number, y: number, w: number, h: number, o: Partial<Shape> = {}): Shape =>
  ({ kind: "rect", name, x, y, w, h, ...o });
const ellipse = (name: string, x: number, y: number, w: number, h: number, o: Partial<Shape> = {}): Shape =>
  ({ kind: "ellipse", name, x, y, w, h, ...o });
const polygon = (name: string, points: 3 | 4, x: number, y: number, w: number, h: number, o: Partial<Shape> = {}): Shape =>
  ({ kind: "polygon", name, points, x, y, w, h, ...o });
const text = (name: string, t: string, x: number, y: number, w: number, h: number,
  o: Omit<Text, "kind" | "name" | "text" | "x" | "y" | "w" | "h">): Text =>
  ({ kind: "text", name, text: t, x, y, w, h, ...o });

const healthBar: ComponentDef = {
  name: "Health Bar",
  description: "Player health. Changes color as it drops; the number shows the exact value.",
  props: { State: ["Full", "Low", "Critical", "Empty"] },
  size: { w: 240, h: 36 },
  build: ({ State }) => {
    const pct = { Full: 1, Low: 0.35, Critical: 0.12, Empty: 0 }[State]!;
    const color: Paint = { Full: "hud.accent", Low: "hud.warning", Critical: "hud.danger", Empty: "hud.danger" }[State] as Paint;
    const layers: Layer[] = [
      rect("Background", 0, 0, 240, 36, { fill: "hud.surface", stroke: "hud.outline", strokeWidth: "stroke.thin", radius: "radius.sm" }),
      text("Label", "HP", 8, 9, 26, 18, { font: "label", weight: "bold", size: "font.size.sm", fill: "hud.text-dim" }),
      rect("Track", 40, 12, 148, 12, { fill: "hud.accent-deep" }),
    ];
    if (pct > 0) layers.push(rect("Fill", 40, 12, Math.round(148 * pct), 12, { fill: color }));
    for (const i of [1, 2, 3]) layers.push(rect(`Tick ${i}`, 40 + 37 * i - 1, 12, 2, 12, { fill: "hud.surface-solid" }));
    layers.push(text("Value", String(Math.round(pct * 100)), 192, 7, 40, 22,
      { font: "value", weight: "bold", size: "font.size.md", fill: State === "Full" ? "hud.text" : color, align: "RIGHT" }));
    return layers;
  },
};

const ammoCounter: ComponentDef = {
  name: "Ammo Counter",
  description: "Rounds in the magazine and in reserve.",
  props: { State: ["Normal", "Low", "Reloading"] },
  size: { w: 160, h: 56 },
  build: ({ State }) => [
    rect("Background", 0, 0, 160, 56, { fill: "hud.surface", radius: "radius.sm" }),
    text("Magazine", { Normal: "24", Low: "5", Reloading: "--" }[State]!, 12, 8, 64, 40,
      { font: "value", weight: "bold", size: "font.size.xl", fill: ({ Normal: "hud.text", Low: "hud.danger", Reloading: "hud.disabled-text" } as const)[State as "Normal"], align: "RIGHT" }),
    text("Status", { Normal: "AMMO", Low: "LOW AMMO", Reloading: "RELOADING" }[State]!, 84, 10, 68, 14,
      { font: "label", weight: "bold", size: "font.size.xs", fill: ({ Normal: "hud.text-dim", Low: "hud.danger", Reloading: "hud.warning" } as const)[State as "Normal"] }),
    text("Reserve", "/ 120", 84, 26, 68, 20, { font: "value", weight: "regular", size: "font.size.md", fill: "hud.text-dim" }),
  ],
};

const abilitySlot: ComponentDef = {
  name: "Ability Slot",
  description: "One ability with its key. Cooldown covers the icon and shows the seconds left.",
  props: { State: ["Ready", "Cooldown", "Disabled"] },
  size: { w: 64, h: 64 },
  build: ({ State }) => {
    const ready = State === "Ready";
    const layers: Layer[] = [
      rect("Background", 0, 0, 64, 64, { fill: "hud.surface", stroke: ready ? "hud.accent" : "hud.outline",
        strokeWidth: ready ? "stroke.thick" : "stroke.thin", radius: "radius.md" }),
      polygon("Icon", 4, 18, 12, 28, 28, { fill: ready ? "hud.accent" : State === "Cooldown" ? "hud.accent-dim" : "hud.disabled" }),
    ];
    if (State === "Cooldown") {
      layers.push(rect("Cooldown", 0, 0, 64, 40, { fill: "hud.surface-solid", opacity: 0.7, radius: "radius.md" }));
      layers.push(text("Seconds", "4s", 0, 12, 64, 24, { font: "value", weight: "bold", size: "font.size.lg", fill: "hud.text", align: "CENTER" }));
    }
    layers.push(rect("Key Badge", 4, 46, 16, 14, { fill: ready ? "hud.accent" : "hud.disabled", radius: "radius.sm" }));
    layers.push(text("Key", "Q", 4, 46, 16, 14, { font: "label", weight: "bold", size: "font.size.xs",
      fill: ready ? "hud.text-on-accent" : "hud.disabled-text", align: "CENTER" }));
    return layers;
  },
};

const crosshair: ComponentDef = {
  name: "Crosshair",
  description: "Aiming reticle. Hit turns it to the danger color for a moment.",
  props: { Style: ["Cross", "Dot", "Circle"], State: ["Default", "Hit"] },
  size: { w: 48, h: 48 },
  build: ({ Style, State }) => {
    const fill: Paint = State === "Hit" ? "hud.danger" : "hud.accent";
    if (Style === "Cross") return [
      rect("Top", 23, 8, 2, 12, { fill }), rect("Bottom", 23, 28, 2, 12, { fill }),
      rect("Left", 8, 23, 12, 2, { fill }), rect("Right", 28, 23, 12, 2, { fill }),
    ];
    if (Style === "Dot") return [ellipse("Dot", 21, 21, 6, 6, { fill })];
    return [ellipse("Ring", 10, 10, 28, 28, { stroke: fill, strokeWidth: "stroke.thick" }), ellipse("Dot", 22, 22, 4, 4, { fill })];
  },
};

const objectiveMarker: ComponentDef = {
  name: "Objective Marker",
  description: "Points to an objective in the world, with its letter and distance.",
  props: { Type: ["Primary", "Secondary"] },
  size: { w: 64, h: 52 },
  build: ({ Type }) => {
    const primary = Type === "Primary";
    return [
      polygon("Marker", 4, 18, 2, 28, 28, primary ? { fill: "hud.accent" } : { fill: "hud.surface", stroke: "hud.accent", strokeWidth: "stroke.thick" }),
      text("Letter", primary ? "A" : "B", 18, 9, 28, 14, { font: "label", weight: "bold", size: "font.size.sm",
        fill: primary ? "hud.text-on-accent" : "hud.accent", align: "CENTER" }),
      text("Distance", primary ? "120 m" : "340 m", 0, 34, 64, 16, { font: "value", weight: "regular", size: "font.size.sm", fill: "hud.text", align: "CENTER" }),
    ];
  },
};

const notification: ComponentDef = {
  name: "Notification",
  description: "A short message at the edge of the screen. The stripe and title show how urgent it is.",
  props: { Kind: ["Info", "Warning", "Danger"] },
  size: { w: 280, h: 60 },
  build: ({ Kind }) => {
    const color = ({ Info: "hud.accent", Warning: "hud.warning", Danger: "hud.danger" } as const)[Kind as "Info"];
    const [title, body] = { Info: ["Checkpoint reached", "Progress saved."], Warning: ["Low oxygen", "Find an air tank within 60 seconds."],
      Danger: ["Hull breach", "Leave the engine room now."] }[Kind]!;
    return [
      rect("Background", 0, 0, 280, 60, { fill: "hud.surface", radius: "radius.sm" }),
      rect("Stripe", 0, 0, 4, 60, { fill: color }),
      text("Title", title, 16, 10, 252, 18, { font: "label", weight: "bold", size: "font.size.md", fill: color }),
      text("Body", body, 16, 32, 252, 18, { font: "label", weight: "regular", size: "font.size.sm", fill: "hud.text-dim" }),
    ];
  },
};

const button: ComponentDef = {
  name: "Button",
  description: "Menu button over the game view.",
  props: { Variant: ["Primary", "Ghost", "Danger"], State: ["Default", "Hover", "Disabled"] },
  size: { w: 140, h: 40 },
  build: ({ Variant, State }) => {
    const label = { Primary: "START", Ghost: "OPTIONS", Danger: "QUIT" }[Variant]!;
    let bg: Partial<Shape>, fg: Paint;
    if (State === "Disabled") { bg = { fill: "hud.disabled" }; fg = "hud.disabled-text"; }
    else if (Variant === "Primary") { bg = { fill: State === "Hover" ? "hud.accent-strong" : "hud.accent" }; fg = "hud.text-on-accent"; }
    else if (Variant === "Ghost") {
      bg = { fill: State === "Hover" ? "hud.accent-deep" : "hud.surface", stroke: State === "Hover" ? "hud.accent-strong" : "hud.accent", strokeWidth: "stroke.thin" };
      fg = State === "Hover" ? "hud.accent-strong" : "hud.accent";
    } else { bg = { fill: "hud.danger", ...(State === "Hover" ? { stroke: "hud.text", strokeWidth: "stroke.thick" } : {}) }; fg = "hud.text"; }
    return [
      rect("Background", 0, 0, 140, 40, { ...bg, radius: "radius.sm" }),
      text("Label", label, 0, 11, 140, 18, { font: "label", weight: "bold", size: "font.size.sm", fill: fg, align: "CENTER" }),
    ];
  },
};

const minimap: ComponentDef = {
  name: "Minimap",
  description: "Round minimap with the player in the middle, enemies and the objective.",
  props: { Zoom: ["Near", "Far"] },
  size: { w: 128, h: 128 },
  build: ({ Zoom }) => {
    const near = Zoom === "Near";
    const layers: Layer[] = [
      ellipse("Background", 0, 0, 128, 128, { fill: "hud.surface", stroke: "hud.outline", strokeWidth: "stroke.thin" }),
      rect("Grid V", 63, 8, 2, 112, { fill: "hud.accent-deep" }),
      rect("Grid H", 8, 63, 112, 2, { fill: "hud.accent-deep" }),
      ellipse("Range", 32, 32, 64, 64, { stroke: "hud.accent-dim", strokeWidth: "stroke.thin" }),
    ];
    if (!near) layers.push(ellipse("Range Inner", 48, 48, 32, 32, { stroke: "hud.accent-dim", strokeWidth: "stroke.thin" }));
    const enemies: [number, number][] = near ? [[92, 30], [30, 86]] : [[76, 48], [80, 56], [52, 74]];
    const r = near ? 7 : 4;
    enemies.forEach(([x, y], i) => layers.push(ellipse(`Enemy ${i + 1}`, x, y, r, r, { fill: "hud.danger" })));
    layers.push(polygon("Objective", 4, near ? 100 : 82, near ? 90 : 78, near ? 10 : 7, near ? 10 : 7, { fill: "hud.warning" }));
    layers.push(polygon("Player", 3, 58, 56, 12, 14, { fill: "hud.accent" }));
    return layers;
  },
};

export const COMPONENTS: ComponentDef[] = [healthBar, ammoCounter, abilitySlot, crosshair, objectiveMarker, notification, button, minimap];

/** Every combination of a component's properties, in order. */
export function variants(def: ComponentDef): Variant[] {
  let out: Variant[] = [{}];
  for (const [k, vals] of Object.entries(def.props)) out = out.flatMap((v) => vals.map((x) => ({ ...v, [k]: x })));
  return out;
}

/** Figma names a variant "Prop=Value, Prop=Value". */
export const variantName = (v: Variant) => Object.entries(v).map(([k, x]) => `${k}=${x}`).join(", ");
