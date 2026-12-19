"""One command that starts HUD Kit and checks that it really works. Exit code 0 = every check passed.

    python tools/see_it_run.py               all checks, including the plugin in a local Penpot in Docker
    python tools/see_it_run.py --no-penpot   all checks except the Penpot run (no Docker needed)
    python tools/see_it_run.py --pages-only  only step 2 (used in CI, where scripts/see_it_run.py runs step 1 in Docker)

1. The type checks against Figma's and Penpot's own plugin typings, the build, and the tests (the Figma plugin
   against a Figma stand-in, the Penpot plugin against a Penpot stand-in), as scripts/check.sh does, but from
   Python so it works the same on Windows (npm and npx are found with shutil.which, output is read as UTF-8).
2. The pages in site/ in Chromium: the token page switches themes, and the replay page of the recorded Penpot
   run is labelled as a recording with its date, plays its log and shows its screenshots.
3. The Penpot plugin in a real Penpot 2.20.0 that runs in Docker on this machine (tools/penpot_run.py):
   no account anywhere; it makes a user inside that local Penpot.

Needs Node.js, Python with the packages playwright and pillow, and for step 3 Docker.
"""
from __future__ import annotations

import argparse
import functools
import glob
import http.server
import json
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8")
results: list[bool] = []


def check(ok: bool, name: str, detail: str = "") -> bool:
    results.append(bool(ok))
    print(f"{'PASS' if ok else 'FAIL'} {name}" + (f": {detail}" if detail else ""), flush=True)
    return bool(ok)


def tool(name: str) -> str:
    exe = shutil.which(name)
    if not exe:
        raise SystemExit(f"{name} was not found on PATH")
    return exe


def run(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(list(args), cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")


def code_checks() -> None:
    node, npm, npx = tool("node"), tool("npm"), tool("npx")
    if not (ROOT / "node_modules").is_dir():
        r = run(npm, "ci", "--no-audit", "--no-fund")
        check(r.returncode == 0, "npm ci", r.stderr[-500:])
    for cfg, pkg in (("tsconfig.json", "@figma/plugin-typings"), ("tsconfig.penpot.json", "@penpot/plugin-types")):
        version = json.loads((ROOT / "node_modules" / pkg / "package.json").read_text(encoding="utf-8"))["version"]
        r = run(npx, "tsc", "-p", cfg)
        check(r.returncode == 0, f"strict type check against {pkg} {version}", (r.stdout + r.stderr)[-800:])
    r = run(node, "scripts/build.mjs")
    check(r.returncode == 0 and "8 components, 32 variants" in r.stdout, "build", r.stdout.strip() or r.stderr[-500:])
    tests = sorted(glob.glob(str(ROOT / "test" / "*.test.mjs")))
    # TAP output ("# pass 50") on every Node version; Node 23 and newer print "ℹ pass 50" by default.
    r = run(node, "--test", "--test-reporter=tap", *tests)
    counts = {k: int(v) for k, v in (line[2:].split() for line in r.stdout.splitlines() if line.startswith(("# pass", "# fail")))}
    check(r.returncode == 0 and counts.get("fail", 1) == 0, "tests",
          f"{counts.get('pass', 0)} pass, {counts.get('fail', '?')} fail (Figma plugin and Penpot plugin against their stand-ins)"
          if counts else r.stdout[-800:])
    manifest = json.loads((ROOT / "penpot" / "manifest.json").read_text(encoding="utf-8"))
    files = [ROOT / "dist" / "penpot" / f for f in (manifest["code"], manifest["icon"], "ui.html")]
    check(all(f.is_file() for f in files) and manifest["version"] == 2, "Penpot plugin files",
          "dist/penpot and site/penpot hold manifest.json, plugin.js, ui.html, icon.svg")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def page_checks() -> None:
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "site")))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}/"
    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(channel="chrome")
        except Exception:
            browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        problems: list[str] = []
        page.on("pageerror", lambda e: problems.append(str(e)))
        page.on("requestfailed", lambda r: problems.append(f"failed {r.url}"))

        page.goto(base)
        drawn = page.locator("g[data-component]").count()
        accent = lambda: page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--hud-accent').trim()")
        cyan = accent()
        page.click("button[data-theme='amber']")
        check(drawn == 32 and accent() != cyan, "token page", f"{drawn} component variants drawn, Amber changes the accent from {cyan} to {accent()}")
        has_link = page.locator("a[href='penpot-run/']").count() > 0
        check(has_link, "token page links to the Penpot replay")

        page.goto(base + "penpot-run/")
        run_data = json.loads((ROOT / "site" / "penpot-run" / "run.json").read_text(encoding="utf-8"))
        label = page.inner_text("#label")
        check(label.startswith(f"Recording of a real run on {run_data['date']}"), "replay page is labelled as a recording with its date", label)
        page.click("#end")
        page.wait_for_timeout(300)
        lines = page.locator("#log span:not(.t)").count()
        imgs = page.evaluate("[...document.images].map((i) => i.complete && i.naturalWidth)")
        passed = page.locator("td.ok").count()
        check(lines == len(run_data["log"]) and len(imgs) >= len(run_data["shots"]) and all(imgs) and not problems,
              "replay page plays the recorded log and shows the screenshots",
              f"{lines} log lines, {len(imgs)} pictures loaded, {passed} of {len(run_data['checks'])} recorded checks passed"
              + (f"; problems: {problems[:3]}" if problems else ""))
        check(passed == len(run_data["checks"]), "the recorded run passed every check", f"{passed} of {len(run_data['checks'])}")
        browser.close()
    srv.shutdown()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-penpot", action="store_true", help="skip the run in a local Penpot (needs Docker)")
    ap.add_argument("--pages-only", action="store_true", help="only check the pages in site/")
    args = ap.parse_args()
    t0 = time.time()
    if not args.pages_only:
        code_checks()
    page_checks()
    if not (args.no_penpot or args.pages_only):
        r = subprocess.run([sys.executable, str(ROOT / "tools" / "penpot_run.py"), "--stop"], cwd=ROOT)
        check(r.returncode == 0, "the plugin in a local Penpot (tools/penpot_run.py)", "every check of that run passed" if r.returncode == 0 else "see the lines above")
    print(f"{sum(results)} of {len(results)} checks passed in {time.time() - t0:.0f} s")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
