# HUD Kit

A design system for game HUDs: **design tokens**, **8 components with 32 variants**, a
**Figma plugin** that builds all of it in Figma as variables, theme modes, styles and component
sets, and a **Penpot plugin** that builds the same in Penpot as token sets, themes, typographies
and variant components. The same data also draws the components as SVG and as a web page, so
code, Figma and Penpot show the same thing.

Page: https://lukascs.github.io/hud-kit/ (the tokens and components, with a theme switch) and
https://lukascs.github.io/hud-kit/penpot-run/ (a replay of a recorded run of the Penpot plugin in a
real local Penpot, labelled on the page as a recording, with its date).

**Run everything with one command** (Node.js, Python with `playwright` and `pillow`, Docker):

```bash
python tools/see_it_run.py
```

It type checks, builds and tests both plugins, checks both pages in Chromium, then starts Penpot
2.20.0 in Docker on your own machine, runs the plugin in it and checks what it built. It prints one
line per check and exits with 0 when every check passed. `--no-penpot` skips the Docker part.

![HUD Kit, Cyan theme](docs/hud-kit-cyan.png)

| | |
|---|---|
| Tokens | 45 core tokens (colors, spacing, radius, stroke, fonts, motion) and 15 theme tokens in 2 themes, Cyan and Amber, in the W3C Design Tokens (DTCG) format |
| Components | Health Bar, Ammo Counter, Ability Slot, Crosshair, Objective Marker, Notification, Button, Minimap |
| Figma plugin | Creates the variables (with one mode per theme), text and effect styles, all component sets, and a preview frame per theme; exports the variables back to token files |
| Penpot plugin | Creates the token sets *HUD/Core*, *HUD/Cyan*, *HUD/Amber* and *HUD/Effects* with themes *Cyan* and *Amber*, 9 typographies, all components as variant components with every layer bound to its tokens, and a preview board; checks the file against the data; exports the tokens back to token files |
| Checks | 50 tests (27 for the Figma side, unchanged, and 23 for the Penpot plugin), strict type checks against Figma's and Penpot's own API typings, all in about 2 seconds; a recorded run in a real local Penpot: 13 of 13 checks |

## Tokens

`tokens/core.tokens.json` holds the raw values (`color.cyan.500`, `radius.sm`, `font.size.xl`).
`tokens/theme.cyan.tokens.json` and `theme.amber.tokens.json` hold the meaning (`hud.accent`,
`hud.danger`, `hud.surface`), each one a reference to a core token. Components only use theme
tokens for color, so switching the theme switches every color.

`src/tokens.ts` loads them and fails on unknown references, reference cycles, type mismatches,
bad values, and themes that do not define the same tokens. The build stops on any of these.

Contrast is measured for each text color on a HUD panel laid over a black and over a white game
scene, the worse of the two counting:

- every text color is at least **4.79 : 1** (lowest: `hud.danger` in Amber), above the WCAG AA
  4.5 for normal text;
- disabled text is at least **4.49 : 1** (WCAG does not require a minimum for disabled controls);
- text on the accent color is at least 10.56 : 1.

## Components

Each component is data in `src/components.ts`: its variant properties, its size, and its layers
(rectangles, ellipses, polygons and text with token names). Two renderers read it:

- `src/plugin/figma-build.ts` builds Figma nodes and binds every fill and stroke to a theme
  variable, every stroke width and corner radius to a core variable, and every text to a text
  style whose font size is bound to a variable.
- `src/render-svg.ts` draws SVG, with fixed colors for `docs/` or with CSS variables for the page
  in `site/`, where a button switches the theme.

![HUD Kit, Amber theme](docs/hud-kit-amber.png)

The PNG files are the SVG files rendered by LibreOffice.

## Figma plugin

```bash
npm install
npm run build
```

Then in the Figma desktop app: **Plugins > Development > Import plugin from manifest** and pick
`manifest.json`. The built plugin is also committed in `dist/`.

- **Create or update variables and styles**: makes two collections, *HUD Core* (raw values,
  hidden from pickers) and *HUD Theme* (modes *Cyan* and *Amber*, each color an alias to a core
  variable), plus text styles and a *HUD/Glow* effect style. Running it again updates the same
  variables, puts back values that were edited in Figma, and lists variables that no token defines
  any more without deleting them.
- **Build components**: makes the *HUD Kit* page with one component set per component and two
  preview frames that show every component in each theme mode. Running it again replaces the
  earlier build.
- **Export variables as token files**: turns the variables back into the three DTCG files, with
  the references kept, so a change made in Figma can go back to code.

If Figma does not allow a second mode in the collection, the plugin keeps the first theme and
says which themes are missing.

The manifest uses `"documentAccess": "dynamic-page"` and no network access, so the plugin only uses
the asynchronous Figma APIs.

## Penpot plugin

Penpot is a free, open-source design tool that can run on your own machine. The plugin is in
`penpot/` (`penpot/src/plugin.ts` and `penpot/src/penpot-build.ts`) and reads the same token files
and the same component data (`src/components.ts`) as the Figma plugin. The built plugin is
committed in `dist/penpot/` and also published with the page, so any Penpot can install it from
`https://lukascs.github.io/hud-kit/penpot/manifest.json` (Penpot: **Plugins**, paste the URL,
**Install**). The panel has these buttons:

- **Create or update tokens and typographies**: makes the token sets *HUD/Core* (raw values),
  *HUD/Cyan* and *HUD/Amber* (the meanings, each a reference to a core token) and *HUD/Effects*
  (the glow, a shadow token that refers to `hud.accent`), and the themes *Cyan* and *Amber* in the
  group *HUD*. Then one typography for each font, weight and size the components use. Running it
  again changes nothing, puts back values that were edited in Penpot and logs each one, and lists
  tokens that the files no longer have without deleting them.
- **Build components**: makes the *HUD Kit* page with one variant component per component (the
  variant properties are the ones in the data, such as *Variant* and *State* for Button), every
  fill, stroke color, stroke width, corner radius, font family, weight and size bound to its token,
  every text set in its typography, the glow token on the primary buttons, and a *Preview* board
  with the default variant of each component. Running it again replaces the earlier build.
- **Theme Cyan** / **Theme Amber**: switches the active token theme, which recolors the whole file.
- **Check the file against the token files**: reads the file back and compares 4 sets of 74 tokens,
  the themes, the 9 typographies, all 8 components with 32 variants and 125 layers (name, type,
  position, size, stacking order, text, opacity and 380 token bindings), the glow and the preview.
- **Export tokens as token files**: turns the token sets back into the three DTCG files.

Differences from the Figma plugin, all because Penpot works differently:

- Penpot has no token type for durations, so `motion.fast` and `motion.slow` stay in the files
  only; the plugin says so.
- A Penpot token theme applies to the whole file, so there is one preview board and the theme
  buttons recolor it; Figma has one preview frame per mode.
- The glow is a shadow token in the accent color at full opacity; the Figma effect style uses the
  accent color at 60 %.

### The run in a real local Penpot

```bash
python tools/penpot_run.py             # run and check, prints one line per check
python tools/penpot_run.py --record    # also write the replay page site/penpot-run/ and shots/
python tools/penpot_run.py --stop      # stop Penpot at the end (its data stays in Docker volumes)
```

It starts Penpot 2.20.0 from `tools/penpot/compose.yaml` in Docker. Penpot runs only on your
machine at http://localhost:9001, and the images come from `mirror.gcr.io`, so no Docker Hub login
is needed. There is no account on any service: the script makes a user inside that local Penpot
(`designer@localhost.test`). It creates a new file, opens it in Chromium (or Google Chrome when
installed), installs the plugin through Penpot's own plugin manager from a small web server on
port 4400, presses each button of the panel, and reads the plugin's log from the browser console
(every log line starts with `[HUD Kit]`).

The recorded run of 2026-12-18 (`site/penpot-run/run.json`), 13 of 13 checks passed in 119 s:

| Check | Result |
|---|---|
| tokens | 74 created; themes Cyan and Amber; 9 typographies; motion.fast and motion.slow have no Penpot type |
| tokens again | 0 created, 0 updated, 74 unchanged |
| components, twice | 8 components with 32 variants (125 layers), the second build replaces the first |
| the plugin's check | 6 of 6: 4 sets, 74 tokens; themes; 9 typographies; 8 components, 32 variants, 125 layers, 380 token bindings; glow; preview |
| theme Amber | pixels on the canvas: with Cyan 1196 `#00d8f0` and 273 `#ffb000`, with Amber 0 `#00d8f0` and 1195 `#ffb000` (the 273 amber pixels in the Cyan picture are `hud.warning`, which is amber in both themes) |
| export | 73 tokens in 3 files match the token files in type, value, reference and description (durations left out) |
| after reloading the page | the plugin's check passes 6 of 6 again, from what the Penpot server saved |

![The HUD Kit page in the local Penpot, theme Cyan](shots/hud-kit-1.png)

![The Health Bar after the plugin switched the theme to Amber](shots/hud-kit-3.png)

![The plugin panel and its log after the check passed 6 of 6](shots/hud-kit-5.png)

## How it is tested without Figma or Penpot

```bash
./scripts/check.sh
```

- `tsc --strict` checks all plugin code against `@figma/plugin-typings` 1.143.0, Figma's own type
  definitions.
- `test/figma-mock.mjs` is a stand-in for the Figma API, written for this project. It throws where
  Figma throws for common mistakes: setting text before its font is loaded, synchronous calls
  under `dynamic-page`, wrong variable types, aliases to the wrong type or in a cycle, duplicate
  variable names, unknown modes, and bad variant names. A test checks that it does throw for each.
- The built `dist/code.js` runs against the stand-in. The tests check the collections, modes,
  every alias, the styles, every layer's position and size against the spec, that all 138 fills
  and strokes are bound to theme variables, the preview modes, rebuilding, the menu commands, a
  refused second mode, and that exporting gives back the token files.
- Two mutation tests break the built plugin on purpose (no font loading, a synchronous call) and
  check that the run fails.
- Other tests cover the token rules, the CSS output, the SVG output, the page and the plugin panel.
- `tsc --strict` checks the Penpot plugin against `@penpot/plugin-types` 1.7.0, Penpot's own type
  definitions.
- `test/penpot-mock.mjs` is a stand-in for the Penpot plugin API, written for this project. It
  behaves like Penpot 2.20 did in the local run where that differs from what one would guess:
  `appendChild` puts a new child at the bottom of the stack, a token that refers to a token no set
  has yet is refused, font family tokens come back as a list and shadow tokens with their keys in
  another order, a board in a variant component carries the component's name, and themes of one
  group switch each other off. It lists the font "Inter Tight" before "Inter", so a loose font name
  match fails.
- 23 tests run the built `dist/penpot/plugin.js` against it: the sets, themes and typographies, a
  second run that changes nothing, a value edited in Penpot being put back, every component and its
  layer order, the exact fonts, the glow, the theme switch recoloring every bound color, rebuilding,
  exporting back to the token files, the panel script, and 10 cases where the file is broken on
  purpose (a token value, a theme set, a typography, a moved layer, two layers swapped, a lost
  binding, a changed text, a removed variant, the glow on a disabled button, a missing preview
  item), each of which the check must report.

The stand-in is not Figma. The Figma plugin has not been run in the real Figma app yet, so real
Figma may still differ in ways the stand-in does not model. The Penpot plugin has run in a real
Penpot (above).

`python scripts/see_it_run.py` (Docker, Playwright, Chrome) runs `scripts/check.sh` in `node:24-bookworm-slim`,
checks that the build gives back exactly the committed `dist/`, `docs/` and `site/`, and opens the page in Chrome:
all 8 components in 32 variants are drawn, the Amber button switches every themed color (`--hud-accent` from
`#00d8f0` to `#ffb000`) and Cyan switches it back. 6 of 6 on a laptop on 2026-12-11; the page is published at
https://lukascs.github.io/hud-kit/. Running the plugin in Figma needs the Figma desktop app and an account, which
that laptop does not have yet.

`python tools/prove.py` measures every number in this README again (tests, the Penpot stand-in
build, the contrast table and the recorded run) and compares: 13 of 13 hold. With `--penpot` it
also runs the plugin in the local Penpot again.

## Tested with

| Tool | Version |
|---|---|
| Penpot (Docker images from `mirror.gcr.io/penpotapp`) | 2.20.0, with PostgreSQL 15 and Valkey 8.1 |
| `@penpot/plugin-types` | 1.7.0 |
| `@figma/plugin-typings` | 1.143.0 |
| Node.js / npm | 22.23.5 / 10.9.9 |
| TypeScript / esbuild | 7.0.2 / 0.28.2 |
| Python | 3.13.18 |
| Playwright for Python / Chromium | 1.62.0 / 151.0.7922.34 |
| Pillow | 13.0.0 |
| Docker Engine | 29.10.1 on Linux (a cloud machine) |

The scripts read and write UTF-8 everywhere, and find `npm`, `npx`, `node` and `docker` with
`shutil.which`, so they also work where these are `.cmd` files (Windows).

## Not run yet

- The Figma plugin in the real Figma app: it needs a Figma account.
- The Penpot run on Windows 11: it ran on Linux only. On Windows it needs Docker Desktop. Everything else
  ran on Windows 11 on 2026-12-19 with Node.js 26.13.0: `python tools/see_it_run.py --no-penpot` passed
  10 of 10 checks (type checks, build, 50 tests, both pages in Chromium) and `python tools/prove.py`
  13 of 13 numbers. Both scripts now ask Node for TAP test output, because Node 23 and newer print the
  test totals in another form.
- The new CI step that runs Penpot on a GitHub runner (only when the workflow is started by hand):
  the repository has not been pushed with it yet.
- `scripts/see_it_run.py` (the Docker check of the Figma side) on the machine that made the
  Penpot port: there, Docker could not install packages inside the container. `scripts/check.sh`,
  which it runs, passed directly on that machine with all 50 tests.

## Files

```
tokens/                 design tokens (DTCG)
src/tokens.ts           load, resolve and check tokens
src/components.ts       the components as data
src/render-svg.ts       SVG renderer
src/plugin/             Figma plugin: entry, builder, panel
penpot/                 Penpot plugin: manifest, panel, icon, src/ (entry and builder)
scripts/build.mjs       builds dist/, docs/ and site/
dist/                   Figma plugin bundle, tokens.css, resolved tokens, contrast table
dist/penpot/            Penpot plugin bundle (also copied to site/penpot/)
site/index.html         preview page with theme switch
site/penpot-run/        replay page of the recorded Penpot run, its screenshots and run.json
test/                   tests, the Figma stand-in and the Penpot stand-in
tools/                  see_it_run.py, prove.py, penpot_run.py, penpot/compose.yaml
shots/                  screenshots of the recorded Penpot run, 1280 x 800
```

## License

MIT
