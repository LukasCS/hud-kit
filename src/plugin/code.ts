// Plugin entry point. Run from the menu (one command) or from the panel.
import { buildComponents, exportTokens, syncStyles, syncVariables } from "./figma-build.ts";

type Msg = { type: "variables" } | { type: "components" } | { type: "export" } | { type: "close" };

async function run(type: Msg["type"]): Promise<string> {
  if (type === "variables") {
    const v = await syncVariables();
    await syncStyles(v);
    return `Variables ready: ${v.created} created, ${v.updated} updated, modes ${[...v.modes.keys()].join(" and ")}.` +
      (v.missingModes.length ? ` Figma did not allow more modes, so these themes are missing: ${v.missingModes.join(", ")}.` : "") +
      (v.stale.length ? ` Not in the tokens any more: ${v.stale.join(", ")}.` : "");
  }
  if (type === "components") {
    const r = await buildComponents();
    return `Built ${r.sets.length} components with ${r.variants} variants on the HUD Kit page.` +
      (r.vars.missingModes.length ? ` Themes without a mode: ${r.vars.missingModes.join(", ")}.` : "");
  }
  if (type === "export") {
    const t = await exportTokens();
    figma.ui.postMessage({ type: "exported", files: {
      "core.tokens.json": t.core,
      ...Object.fromEntries(Object.entries(t.themes).map(([k, v]) => [`theme.${k}.tokens.json`, v])),
    } });
    return "Tokens exported.";
  }
  figma.closePlugin();
  return "";
}

function report(text: string, error = false) {
  figma.notify(text, { error });
  figma.ui.postMessage({ type: "status", text, error });
}

if (figma.command === "variables" || figma.command === "components") {
  run(figma.command).then((t) => figma.closePlugin(t), (e: Error) => figma.closePlugin(`HUD Kit: ${e.message}`));
} else {
  figma.showUI(__html__, { width: 360, height: 440, themeColors: true });
  figma.ui.onmessage = async (msg: Msg) => {
    try { const t = await run(msg.type); if (t) report(t); }
    catch (e) { report(`HUD Kit: ${(e as Error).message}`, true); }
  };
}
