"""Checks everything a visitor is told, against the real thing.

    python scripts/see_it_run.py                                     checks and the page in Chrome
    python scripts/see_it_run.py https://lukascs.github.io/hud-kit/  only the published page

1. In Docker (node:24-bookworm-slim, limited to 4 CPUs) on a copy of the project: scripts/check.sh (the strict type
   check against Figma's typings, the build, the tests with the Figma stand-in, the manifest), then a check that
   the build gives back exactly the committed dist/, docs/ and site/.
2. site/index.html in Chrome: the 8 components are drawn, the Amber button switches every themed color and the
   Cyan button switches them back, nothing fails to load.

The plugin itself needs the Figma desktop app and a Figma account, so it is not run here.
Exit code 1 when a check fails.
"""
import functools
import http.server
import pathlib
import re
import subprocess
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
COMPONENTS = ["Health Bar", "Ammo Counter", "Ability Slot", "Crosshair", "Objective Marker", "Notification", "Button", "Minimap"]
results = []


def check(name, good, detail=""):
    results.append(bool(good))
    print(("ok   " if good else "FAIL ") + name, detail, flush=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def docker_checks():
    script = ("mkdir /w && cd /src && tar --exclude=./node_modules -cf - . | tar --no-same-owner -xf - -C /w && cd /w"
              " && git config --global --add safe.directory /w && git checkout -q -- . 2>/dev/null; git status --porcelain > /tmp/before;"
              " bash scripts/check.sh 2>&1; echo \"check exit $?\"; git status --porcelain > /tmp/after;"
              " echo '== changed by the build'; diff /tmp/before /tmp/after | grep '^>' ; echo '== end'")
    ran = subprocess.run(["docker", "run", "--rm", "--cpus=4", "-v", f"{ROOT}:/src:ro", "-v", "hud-kit-npm:/root/.npm",
                          "node:24-bookworm-slim", "bash", "-c", "apt-get update -qq >/dev/null && apt-get install -y -qq git >/dev/null 2>&1; " + script],
                         capture_output=True, timeout=1800)
    said = re.sub(r"\x1b\[[0-9;]*m", "", ran.stdout.decode("utf-8", "replace") + ran.stderr.decode("utf-8", "replace"))
    tests = re.search(r"ℹ pass (\d+)\s+ℹ fail (\d+)", said)
    check("scripts/check.sh passes: strict type check, build, tests with the Figma stand-in, manifest",
          "check exit 0" in said and "all checks passed" in said, (f"{tests.group(1)} tests pass, {tests.group(2)} fail" if tests else "") or said[-2000:])
    changed = said[said.find("== changed by the build") + 23:said.find("== end")].strip()
    check("the build gives back exactly the committed dist/, docs/ and site/", "check exit 0" in said and not changed, changed[:500])


def page_checks(page, url):
    problems = []
    page.on("pageerror", lambda e: problems.append(str(e)))
    page.on("requestfailed", lambda r: problems.append(f"failed {r.url}"))
    page.goto(url)
    drawn = page.evaluate("[...document.querySelectorAll('g[data-component]')].map((g) => { const b = g.getBoundingClientRect();"
                          " return [g.dataset.component, g.dataset.variant, b.width > 0 && b.height > 0]; })")
    names = {d[0] for d in drawn}
    missing = [c for c in COMPONENTS if c not in names]
    empty = [f"{d[0]} {d[1]}" for d in drawn if not d[2]]
    check("the page draws all 8 components in 32 variants, each with a size on screen", not missing and len(drawn) == 32 and not empty,
          f"{len(names)} components, {len(drawn)} variants" + (f", missing {missing}" if missing else "") + (f", empty {empty[:4]}" if empty else ""))

    def accent():
        return page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--hud-accent').trim()")

    def fills():
        return page.evaluate("[...document.querySelectorAll('svg [fill], svg [stroke]')].slice(0, 400)"
                             ".map((e) => getComputedStyle(e).fill + '|' + getComputedStyle(e).stroke).join(';')")
    cyan_accent, cyan_fills = accent(), fills()
    page.screenshot(path=ROOT / "docs" / "page-cyan.png", full_page=True)
    page.click("button[data-theme='amber']")
    amber_accent, amber_fills = accent(), fills()
    check("the Amber button switches the themed colors", amber_accent != cyan_accent and amber_fills != cyan_fills
          and page.get_attribute("html", "data-theme") == "amber", f"--hud-accent {cyan_accent} to {amber_accent}")
    page.screenshot(path=ROOT / "docs" / "page-amber.png", full_page=True)
    page.click("button[data-theme='cyan']")
    check("the Cyan button switches them back", accent() == cyan_accent and fills() == cyan_fills)
    check("no script errors and nothing fails to load", not problems, "; ".join(problems)[:400])


def main():
    url = sys.argv[1] if len(sys.argv) > 1 else None
    server = None
    if not url:
        docker_checks()
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "site")))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_address[1]}/"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome", headless=True)
            page_checks(browser.new_page(viewport={"width": 1300, "height": 900}), url)
            browser.close()
    finally:
        if server:
            server.shutdown()
    print(sum(results), "of", len(results))
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
