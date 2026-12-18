"""Runs the HUD Kit Penpot plugin in a local Penpot and checks what it built.

    python tools/penpot_run.py            run and check (prints one line per check, exit 0 = all passed)
    python tools/penpot_run.py --record   also write the replay page site/penpot-run/ and shots/

It starts Penpot from tools/penpot/compose.yaml in Docker (only on this machine, no outside account),
makes a local user inside that Penpot, opens a new file in Chromium, installs the plugin through
Penpot's own plugin manager from a small local web server, presses the buttons in the plugin panel
and reads the plugin's log from the browser console. Needs Docker and the Python package playwright.
"""
from __future__ import annotations

import argparse
import datetime as dt
import functools
import http.server
import io
import json
import shutil
import subprocess
import sys
import threading
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COMPOSE = ROOT / "tools" / "penpot" / "compose.yaml"
PROJECT = "hud-kit-penpot"
URL = "http://localhost:9001"
PLUGIN_PORT = 4400
EMAIL, PASSWORD = "designer@localhost.test", "local-only-password"   # a user inside the local Penpot only
JSON_HEADERS = {"Accept": "application/json"}

for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8")

results: list[tuple[bool, str, str]] = []


def check(ok: bool, name: str, detail: str) -> bool:
    results.append((bool(ok), name, detail))
    print(f"{'PASS' if ok else 'FAIL'} {name}: {detail}", flush=True)
    return bool(ok)


def docker(*args: str, capture: bool = True, check_rc: bool = True) -> subprocess.CompletedProcess:
    exe = shutil.which("docker")
    if not exe:
        raise SystemExit("docker was not found on PATH")
    return subprocess.run([exe, "compose", "-p", PROJECT, "-f", str(COMPOSE), *args], capture_output=capture,
                          text=True, encoding="utf-8", errors="replace", check=check_rc)


def wait_http(url: str, seconds: int) -> bool:
    end = time.time() + seconds
    while time.time() < end:
        try:
            with urllib.request.urlopen(url, timeout=5) as r:
                if r.status == 200:
                    return True
        except Exception:
            pass
        time.sleep(2)
    return False


def start_penpot() -> None:
    t = time.time()
    docker("up", "-d", "--quiet-pull", capture=False)
    up = wait_http(URL, 240)
    check(up, "penpot starts", f"{URL} answers after {time.time() - t:.0f} s (Penpot in Docker from tools/penpot/compose.yaml)")
    if not up:
        raise SystemExit(1)


def ensure_user(request) -> dict:
    """Logs in the local user, making it first if this Penpot has none."""
    for attempt in range(40):
        r = request.post(URL + "/api/main/methods/login-with-password", data={"email": EMAIL, "password": PASSWORD}, headers=JSON_HEADERS)
        if r.ok:
            break
        if attempt == 0 or attempt == 10:
            docker("exec", "-T", "penpot-backend", "./manage.py", "create-profile", "-n", "Local Designer", "-e", EMAIL,
                   "-p", PASSWORD, "--skip-tutorial", "--skip-walkthrough", check_rc=False)
        time.sleep(3)
    else:
        raise SystemExit("could not log in to the local Penpot")
    return request.post(URL + "/api/main/methods/get-profile", data={}, headers=JSON_HEADERS).json()


class CorsHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def serve_plugin() -> http.server.ThreadingHTTPServer:
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PLUGIN_PORT), functools.partial(CorsHandler, directory=str(ROOT / "dist" / "penpot")))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def launch(p):
    """Google Chrome if it is installed, otherwise the Chromium that Playwright installs."""
    try:
        return p.chromium.launch(channel="chrome"), "Google Chrome"
    except Exception:
        return p.chromium.launch(), "Chromium"


def count_color(png: bytes, rgb: tuple[int, int, int], box=None, tol: int = 18) -> int:
    from PIL import Image
    im = Image.open(io.BytesIO(png)).convert("RGB")
    if box:
        im = im.crop(box)
    r0, g0, b0 = rgb
    px = im.tobytes()
    return sum(1 for i in range(0, len(px), 3)
               if abs(px[i] - r0) <= tol and abs(px[i + 1] - g0) <= tol and abs(px[i + 2] - b0) <= tol)


def load_tokens() -> dict:
    return {f: json.loads((ROOT / "tokens" / f).read_text(encoding="utf-8")) for f in
            ("core.tokens.json", "theme.cyan.tokens.json", "theme.amber.tokens.json")}


def leaves(tree: dict, inherited=None, path=()) -> dict:
    out = {}
    t = tree.get("$type", inherited)
    for k, v in tree.items():
        if k.startswith("$") or not isinstance(v, dict):
            continue
        if "$value" in v:
            out[".".join((*path, k))] = (v.get("$type", t), v["$value"], v.get("$description"))
        else:
            out.update(leaves(v, t, (*path, k)))
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--record", action="store_true", help="write site/penpot-run/ and shots/ from this run")
    ap.add_argument("--no-start", action="store_true", help="use a Penpot that already answers on localhost:9001")
    ap.add_argument("--stop", action="store_true", help="stop the Penpot containers at the end")
    args = ap.parse_args()

    if not (ROOT / "dist" / "penpot" / "plugin.js").exists():
        raise SystemExit("dist/penpot/plugin.js is missing: run npm run build first")
    if args.no_start:
        check(wait_http(URL, 30), "penpot answers", URL)
    else:
        start_penpot()

    from playwright.sync_api import sync_playwright

    srv = serve_plugin()
    log: list[dict] = []
    shots: dict[str, bytes] = {}
    shot_t: dict[str, float] = {}
    t0 = time.time()
    started = dt.datetime.now(dt.timezone.utc)
    with sync_playwright() as p:
        browser, browser_name = launch(p)
        ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
        page = ctx.new_page()

        def on_console(msg):
            text = msg.text
            if text.startswith("[HUD Kit] "):
                log.append({"t": round(time.time() - t0, 2), "line": text[len("[HUD Kit] "):]})
            elif msg.type == "error" and "plugin" in text.lower():
                log.append({"t": round(time.time() - t0, 2), "line": f"console error: {text[:300]}"})
        page.on("console", on_console)

        def shoot(name: str):
            shots[name] = page.screenshot()
            shot_t[name] = round(time.time() - t0, 2)

        prof = ensure_user(ctx.request)
        name = "HUD Kit " + started.strftime("%Y-%m-%d %H:%M UTC")
        f = ctx.request.post(URL + "/api/main/methods/create-file", data={"name": name, "projectId": prof["defaultProjectId"]},
                             headers=JSON_HEADERS).json()
        check("id" in f, "local user and new file", f"user {EMAIL} inside the local Penpot, file \"{name}\"")
        page.goto(f"{URL}/#/workspace?team-id={prof['defaultTeamId']}&file-id={f['id']}")
        page.wait_for_selector("text=Page 1", timeout=90_000)
        time.sleep(2)
        version = page.evaluate("() => (window.penpotVersion || document.querySelector('meta[name=version]')?.content || '')") or ""

        def open_plugin(manager_open: bool = False):
            """Presses Open on the HUD Kit row of Penpot's plugin manager."""
            if not manager_open:
                page.get_by_label("Plugins (Ctrl+Alt+P)").first.click()
            row = page.locator("[class*=plugins-list-element]").filter(has=page.get_by_text("HUD Kit", exact=True))
            row.get_by_role("button", name="Open").first.click(timeout=20_000)

        # Install through Penpot's plugin manager, which asks for the manifest's permissions.
        page.get_by_label("Plugins (Ctrl+Alt+P)").first.click()
        page.get_by_placeholder("Write a plugin URL").fill(f"http://localhost:{PLUGIN_PORT}/manifest.json")
        page.get_by_role("button", name="Install").click()
        page.get_by_role("button", name="Allow").click(timeout=20_000)
        open_plugin(manager_open=True)

        frame = None
        try:
            iframe = page.locator(f"iframe[src^='http://localhost:{PLUGIN_PORT}/ui.html']")
            iframe.wait_for(state="attached", timeout=60_000)
            frame = iframe.element_handle().content_frame()
            frame.wait_for_selector("#tokens", timeout=60_000)
        except Exception as e:
            print(f"plugin panel did not open: {e}", flush=True)
            frame = None
        check(frame is not None, "plugin installed and opened", "through Penpot's plugin manager, permissions content and library read and write")
        if frame is None:
            return 1

        def press(button: str, timeout: float = 240) -> tuple[str, bool]:
            frame.evaluate("() => { document.getElementById('status').textContent = ''; }")
            frame.click(f"#{button}")
            end = time.time() + timeout
            while time.time() < end:
                text = frame.inner_text("#status").strip()
                if text and text != "Working...":
                    return text, "error" in (frame.get_attribute("#status", "class") or "")
                time.sleep(0.3)
            return "timed out", True

        def panel(show: bool):
            """Hides the plugin panel for pictures of the canvas, and shows it again."""
            page.evaluate("(show) => { for (const m of document.querySelectorAll('plugin-modal')) m.style.visibility = show ? '' : 'hidden'; }", show)

        def view(layer: str | None):
            """Zooms to everything on the page, or to one component picked in the layers list."""
            page.keyboard.press("Escape")
            if layer:
                # The last item with this name in the layers list is the component; earlier ones are
                # its instances inside the Preview board.
                page.get_by_text(layer, exact=True).last.click()
                page.keyboard.press("Shift+2")
            else:
                page.mouse.click(660, 785)   # empty canvas, so the shortcut goes to the canvas
                page.keyboard.press("Shift+1")
            time.sleep(3)

        text, err = press("tokens")
        check(not err and "0 updated" in text, "tokens", text)
        text2, err = press("tokens")
        check(not err and " 0 created, 0 updated" in text2, "tokens again changes nothing", text2)
        text, err = press("components")
        check(not err and "8 components with 32 variants" in text, "components", text)
        text, err = press("components")
        check(not err and "8 components with 32 variants" in text, "building again replaces the first build", text)
        text, err = press("check")
        check(not err, "check inside Penpot", text)
        for e in [x for x in log if x["line"].startswith(("PASS ", "FAIL "))][-6:]:
            print("    plugin: " + e["line"], flush=True)

        panel(False)
        view(None)
        shoot("01-overview-cyan")
        view("Health Bar")
        shoot("02-detail-cyan")
        panel(True)
        text, err = press("amber")
        check(not err, "theme Amber", text)
        panel(False)
        time.sleep(3)
        shoot("03-detail-amber")
        canvas = (340, 90, 960, 800)
        cyan_rgb, amber_rgb = (0, 216, 240), (255, 176, 0)
        c1, a1 = count_color(shots["02-detail-cyan"], cyan_rgb, canvas), count_color(shots["02-detail-cyan"], amber_rgb, canvas)
        c2, a2 = count_color(shots["03-detail-amber"], cyan_rgb, canvas), count_color(shots["03-detail-amber"], amber_rgb, canvas)
        # hud.warning is amber in both themes, so the Cyan picture has some amber; the accent must move.
        check(c1 > 800 and c2 < 20 and a2 > a1 + 800, "the canvas changes color with the theme",
              f"pixels of the accent color on the canvas: Cyan theme {c1} #00d8f0 and {a1} #ffb000, Amber theme {c2} #00d8f0 and {a2} #ffb000")
        page.get_by_role("tab", name="Tokens").first.click()
        time.sleep(1.5)
        page.get_by_text("Core", exact=True).first.click()
        time.sleep(1)
        page.get_by_text("Color", exact=True).first.click()
        time.sleep(1.5)
        shoot("04-tokens-amber")
        page.get_by_role("tab", name="Layers").first.click()
        panel(True)
        text, err = press("cyan")
        check(not err, "theme Cyan", text)

        text, err = press("export")
        files = {}
        for opt in frame.query_selector_all("#file option"):
            frame.select_option("#file", opt.get_attribute("value"))
            files[opt.get_attribute("value")] = json.loads(frame.input_value("#json"))
        want = load_tokens()
        diffs = []
        for fname, tree in want.items():
            exp = {k: v for k, v in leaves(tree).items() if v[0] != "duration"}
            got = leaves(files.get(fname, {}))
            for k in sorted(set(exp) | set(got)):
                if exp.get(k) != got.get(k):
                    diffs.append(f"{fname} {k}: {got.get(k)} != {exp.get(k)}")
        n = sum(len([1 for v in leaves(t).values() if v[0] != "duration"]) for t in want.values())
        check(not err and not diffs, "export gives back the token files",
              f"{n} tokens in 3 files match type, value, reference and description (durations left out)" if not diffs else "; ".join(diffs[:4]))

        # Reload: the build must come back from the Penpot server, and the plugin's check must pass again.
        page.reload()
        page.wait_for_selector("text=Page 1", timeout=90_000)
        time.sleep(3)
        open_plugin()
        iframe = page.locator(f"iframe[src^='http://localhost:{PLUGIN_PORT}/ui.html']")
        iframe.wait_for(state="attached", timeout=60_000)
        frame = iframe.element_handle().content_frame()
        frame.wait_for_selector("#check", timeout=60_000)
        text, err = press("check")
        check(not err, "after a reload the file still passes the check", text)
        # Move the panel over the right sidebar so the canvas shows beside it.
        box = page.locator("plugin-modal .header").first.bounding_box()
        if box:
            page.mouse.move(box["x"] + 40, box["y"] + box["height"] / 2)
            page.mouse.down()
            page.mouse.move(1272 - box["width"] + 40, box["y"] + box["height"] / 2, steps=15)
            page.mouse.up()
        view("Button")
        shoot("05-plugin-log")
        browser_version = browser.version
        browser.close()
    srv.shutdown()

    passed = sum(1 for ok, *_ in results if ok)
    print(f"{passed} of {len(results)} checks passed in {time.time() - t0:.0f} s ({browser_name} {browser_version}, Penpot {version or 'from compose.yaml'})")
    if args.record:
        record(log, shots, shot_t, started, f"{browser_name} {browser_version}", version, time.time() - t0)
    if args.stop:
        docker("down", capture=False)
    return 0 if passed == len(results) else 1


CAPTIONS = {
    "01-overview-cyan": "The HUD Kit page in the local Penpot after the plugin ran: 8 components with their variants and the Preview board, theme Cyan.",
    "02-detail-cyan": "The Health Bar component, 4 variants, every layer bound to tokens. Theme Cyan.",
    "03-detail-amber": "The same component after the plugin switched the theme to Amber: the accent color comes from the token theme.",
    "04-tokens-amber": "Penpot's Tokens panel with theme HUD / Amber active, and the color tokens of the set HUD/Core that the plugin made.",
    "05-plugin-log": "After reloading the page, the plugin's own check reads the file back: 6 of 6 checks pass.",
}


def record(log, shots, shot_t, started, browser, version, seconds):
    """Writes the replay page site/penpot-run/ (pictures, run.json, index.html) and copies the pictures to shots/."""
    out = ROOT / "site" / "penpot-run"
    out.mkdir(parents=True, exist_ok=True)
    (ROOT / "shots").mkdir(exist_ok=True)
    for i, k in enumerate(sorted(shots), 1):
        (out / f"{k}.png").write_bytes(shots[k])
        (ROOT / "shots" / f"hud-kit-{i}.png").write_bytes(shots[k])
    run = {
        "date": started.strftime("%Y-%m-%d"), "started_utc": started.isoformat(timespec="seconds"), "seconds": round(seconds),
        "penpot": version, "browser": browser,
        "checks": [{"ok": ok, "name": n, "detail": d} for ok, n, d in results],
        "log": log, "shots": [{"file": f"{k}.png", "t": shot_t[k], "caption": CAPTIONS.get(k, "")} for k in sorted(shots)]}
    (out / "run.json").write_text(json.dumps(run, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    template = (ROOT / "tools" / "penpot" / "replay.html").read_text(encoding="utf-8")
    page = template.replace("/*RUN*/null", json.dumps(run, ensure_ascii=False).replace("</", "<\\/"))
    (out / "index.html").write_text(page, encoding="utf-8")
    print(f"recorded {len(log)} log lines and {len(shots)} screenshots in site/penpot-run/ and shots/")


if __name__ == "__main__":
    sys.exit(main())
