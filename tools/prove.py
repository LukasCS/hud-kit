"""Measures again every number the README gives, and compares.

    python tools/prove.py            numbers from the tests, the Penpot stand-in, the contrast table and the recorded run
    python tools/prove.py --penpot   also runs the plugin in a local Penpot in Docker again and checks its numbers

Exact numbers must match exactly. Exit code 0 = every number holds.
"""
from __future__ import annotations

import argparse
import glob
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8")

# Runs the built Penpot plugin against the Penpot stand-in and prints what it built.
STAND_IN = r"""
import fs from "node:fs"; import vm from "node:vm";
import { createPenpot } from "./test/penpot-mock.mjs";
const m = createPenpot(); const lines = [];
vm.runInNewContext(fs.readFileSync("dist/penpot/plugin.js", "utf8"), { penpot: m.penpot, console: { log: (s) => lines.push(String(s)) } });
await m.send({ type: "tokens" }); await m.send({ type: "components" }); await m.send({ type: "check" });
console.log(JSON.stringify({ lines, tokens: m.sets.reduce((n, s) => n + s.tokens.length, 0), sets: m.sets.length,
  typographies: m.typographies.length }));
"""

results: list[bool] = []


def claim(said: str, value, ok: bool) -> None:
    results.append(bool(ok))
    print(f"{'ok  ' if ok else 'FAIL'} {said}: measured {value}", flush=True)


def tool(name: str) -> str:
    exe = shutil.which(name)
    if not exe:
        raise SystemExit(f"{name} was not found on PATH")
    return exe


def run(*args: str) -> str:
    r = subprocess.run(list(args), cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
    return r.stdout + r.stderr


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--penpot", action="store_true", help="also run the plugin in a local Penpot in Docker")
    args = ap.parse_args()
    node = tool("node")
    run(node, "scripts/build.mjs")

    def counts(files):
        out = run(node, "--test", "--test-reporter=tap", *files)  # TAP totals ("# pass 50") on every Node version
        get = lambda k: int(re.search(rf"^# {k} (\d+)", out, re.M).group(1))
        return get("pass"), get("fail")
    tests = sorted(glob.glob(str(ROOT / "test" / "*.test.mjs")))
    penpot_tests = [t for t in tests if "penpot" in Path(t).name]
    figma_tests = [t for t in tests if t not in penpot_tests]
    claim("50 tests pass, 0 fail", counts(tests), counts(tests) == (50, 0))
    claim("27 tests for the Figma side (unchanged)", counts(figma_tests), counts(figma_tests) == (27, 0))
    claim("23 tests for the Penpot plugin with the Penpot stand-in", counts(penpot_tests), counts(penpot_tests) == (23, 0))

    s = json.loads(run(node, "--input-type=module", "-e", STAND_IN).strip().splitlines()[-1])
    claim("74 tokens in 4 sets", (s["tokens"], s["sets"]), (s["tokens"], s["sets"]) == (74, 4))
    claim("9 typographies", s["typographies"], s["typographies"] == 9)
    built = next((x for x in s["lines"] if "Built " in x), "")
    claim("8 components with 32 variants and 125 layers", built, "Built 8 components with 32 variants (125 layers)" in built)
    bindings = next((x for x in s["lines"] if "PASS components:" in x), "")
    claim("380 token bindings, all as in the component data", bindings, "380 token bindings" in bindings)

    contrast = json.loads((ROOT / "dist" / "contrast.json").read_text(encoding="utf-8"))
    text = min(c["ratio"] for c in contrast if " on " not in c["token"] and "disabled" not in c["token"])
    disabled = min(c["ratio"] for c in contrast if "disabled" in c["token"])
    on_accent = min(c["ratio"] for c in contrast if " on " in c["token"])
    claim("every text color at least 4.79 : 1", text, text == 4.79)
    claim("disabled text at least 4.49 : 1", disabled, disabled == 4.49)
    claim("text on the accent color at least 10.56 : 1", on_accent, on_accent == 10.56)

    rec = json.loads((ROOT / "site" / "penpot-run" / "run.json").read_text(encoding="utf-8"))
    passed = sum(c["ok"] for c in rec["checks"])
    claim(f"recorded run on {rec['date']}: 13 of 13 checks in Penpot {rec['penpot']}", f"{passed} of {len(rec['checks'])}",
          (passed, len(rec["checks"])) == (13, 13) and rec["penpot"] == "2.20.0")
    pixels = next(c["detail"] for c in rec["checks"] if c["name"] == "the canvas changes color with the theme")
    claim("recorded run: Cyan theme 1196 cyan pixels, Amber theme 0 cyan and 1195 amber pixels", pixels,
          "Cyan theme 1196 #00d8f0" in pixels and "Amber theme 0 #00d8f0 and 1195 #ffb000" in pixels)
    export = next(c["detail"] for c in rec["checks"] if c["name"] == "export gives back the token files")
    claim("recorded run: export gives back 73 tokens in 3 files", export, export.startswith("73 tokens in 3 files"))

    if args.penpot:
        out = run(sys.executable, str(ROOT / "tools" / "penpot_run.py"), "--stop")
        print(out[-1500:])
        claim("new Penpot run: 13 of 13 checks", re.search(r"(\d+) of (\d+) checks passed", out) and
              re.search(r"(\d+) of (\d+) checks passed", out).group(0), "13 of 13 checks passed" in out)
        claim("new Penpot run: 74 tokens created, 380 token bindings", "74 created" in out and "380 token bindings" in out,
              "74 created" in out and "380 token bindings" in out)

    print(f"{sum(results)} of {len(results)} numbers hold")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
