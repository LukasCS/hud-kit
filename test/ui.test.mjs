// Runs the plugin panel's script (src/plugin/ui.html) with a small fake DOM.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const html = fs.readFileSync(new URL("../src/plugin/ui.html", import.meta.url), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function panel() {
  const els = {};
  const el = (id) => (els[id] ??= { id, value: "", textContent: "", className: "", children: [], onclick: null, onchange: null,
    classList: { set: new Set(["hidden"]), remove(c) { this.set.delete(c); }, contains(c) { return this.set.has(c); } },
    appendChild(c) { this.children.push(c); if (!this.value) this.value = c.value; } });
  const sent = [];
  const ctx = { document: { getElementById: el, createElement: () => ({ value: "", textContent: "" }) },
    parent: { postMessage: (m, origin) => sent.push([m, origin]) }, JSON };
  vm.runInNewContext(script, ctx);
  return { els, sent, ctx };
}

test("each button sends its message to the plugin", () => {
  const { els, sent } = panel();
  for (const t of ["variables", "components", "export"]) els[t].onclick();
  assert.deepEqual(sent.map(([m]) => m.pluginMessage.type), ["variables", "components", "export"]);
  assert.equal(sent[0][1], "*");
  assert.equal(els.status.textContent, "Working...");
});

test("status and exported files are shown", () => {
  const { els, ctx } = panel();
  ctx.onmessage({ data: { pluginMessage: { type: "status", text: "HUD Kit: broken", error: true } } });
  assert.equal(els.status.textContent, "HUD Kit: broken");
  assert.equal(els.status.className, "error");
  ctx.onmessage({ data: { pluginMessage: { type: "exported", files: { "core.tokens.json": { a: 1 }, "theme.cyan.tokens.json": { b: 2 } } } } });
  assert.equal(els.file.children.length, 2);
  assert.equal(els.json.value, '{\n  "a": 1\n}\n');
  assert.ok(!els.out.classList.contains("hidden"));
  ctx.onmessage({ data: {} });   // messages from elsewhere are ignored
});
