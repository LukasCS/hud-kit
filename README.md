# HUD Kit

A design system for game HUDs: **design tokens**, **8 components with 32 variants**, and a
**Figma plugin** that builds all of it in Figma as variables, theme modes, styles and component
sets. The same data also draws the components as SVG and as a web page, so code and Figma
show the same thing.

![HUD Kit, Cyan theme](docs/hud-kit-cyan.png)

| | |
|---|---|
| Tokens | 45 core tokens (colors, spacing, radius, stroke, fonts, motion) and 15 theme tokens in 2 themes, Cyan and Amber, in the W3C Design Tokens (DTCG) format |
| Components | Health Bar, Ammo Counter, Ability Slot, Crosshair, Objective Marker, Notification, Button, Minimap |
| Figma plugin | Creates the variables (with one mode per theme), text and effect styles, all component sets, and a preview frame per theme; exports the variables back to token files |
| Checks | 27 tests, a strict type check against Figma's own API typings, all in about 1 second |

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

## How it is tested without Figma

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

The stand-in is not Figma. The plugin has not been run in the real Figma app yet, so real Figma
may still differ in ways the stand-in does not model.

`python scripts/see_it_run.py` (Docker, Playwright, Chrome) runs `scripts/check.sh` in `node:24-bookworm-slim`,
checks that the build gives back exactly the committed `dist/`, `docs/` and `site/`, and opens the page in Chrome:
all 8 components in 32 variants are drawn, the Amber button switches every themed color (`--hud-accent` from
`#00d8f0` to `#ffb000`) and Cyan switches it back. 6 of 6 on a laptop on 2026-12-11; the page is published at
https://lukascs.github.io/hud-kit/. Running the plugin in Figma needs the Figma desktop app and an account, which
that laptop does not have yet.

## Files

```
tokens/                 design tokens (DTCG)
src/tokens.ts           load, resolve and check tokens
src/components.ts       the components as data
src/render-svg.ts       SVG renderer
src/plugin/             Figma plugin: entry, builder, panel
scripts/build.mjs       builds dist/, docs/ and site/
dist/                   plugin bundle, tokens.css, resolved tokens, contrast table
site/index.html         preview page with theme switch
test/                   tests and the Figma stand-in
```

## License

MIT
