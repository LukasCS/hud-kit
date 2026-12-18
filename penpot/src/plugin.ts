// Penpot plugin entry point. The panel (ui.html) sends a command; the plugin runs it and sends back
// log lines and a status. Every log line also goes to the browser console with a "[HUD Kit]" prefix,
// which is how tools/penpot_run.py records the plugin's log.
import { buildComponents, checkBuild, exportTokens, plan, setTheme, syncTokens, syncTypographies } from "./penpot-build.ts";
import { COMPONENTS } from "../../src/components.ts";

type Msg = { type: "tokens" } | { type: "components" } | { type: "check" } | { type: "export" } | { type: "theme"; name: string };

function log(line: string) {
  console.log(`[HUD Kit] ${line}`);
  penpot.ui.sendMessage({ type: "log", line });
}

async function run(msg: Msg): Promise<string> {
  if (msg.type === "tokens") {
    const r = syncTokens(plan());
    for (const c of r.changed) log(`Updated ${c}`);
    const typos = syncTypographies();
    return `Tokens ready: ${r.created} created, ${r.updated} updated, ${r.unchanged} unchanged; themes Cyan and Amber, ${r.activeTheme} active; ` +
      `${typos.size} typographies.` + (r.skipped.length ? ` No Penpot token type for: ${r.skipped.join(", ")}.` : "") +
      (r.stale.length ? ` Not in the token files any more: ${r.stale.join(", ")}.` : "");
  }
  if (msg.type === "components") {
    const r = await buildComponents(undefined, log);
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
    ...Object.fromEntries(Object.entries(t.themes).map(([k, v]) => [`theme.${k}.tokens.json`, v])),
  } });
  return "Tokens exported.";
}

penpot.ui.open("HUD Kit", `ui.html?theme=${penpot.theme}`, { width: 360, height: 600 });
log(`Penpot ${penpot.version}, HUD Kit with ${COMPONENTS.length} components.`);
penpot.ui.onMessage<Msg>(async (msg) => {
  const started = Date.now();
  log(`Command: ${msg.type}${msg.type === "theme" ? ` ${msg.name}` : ""}`);
  try {
    const text = await run(msg);
    log(`${text} (${Date.now() - started} ms)`);
    penpot.ui.sendMessage({ type: "status", text, error: false });
  } catch (e) {
    const text = `HUD Kit: ${(e as Error).message}`;
    log(`ERROR ${text}`);
    penpot.ui.sendMessage({ type: "status", text, error: true });
  }
});
