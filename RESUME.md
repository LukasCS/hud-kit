HUD Kit - game HUD design system with design tokens and plugins that build it in Figma and Penpot | TypeScript, Penpot plugin API, Figma plugin API, design tokens (DTCG), Docker, Playwright, Python

- Ported a Figma plugin to Penpot's plugin API: from the same token files and component data it builds 74 tokens in 4 sets with 2 themes, 9 typographies and 8 variant components (32 variants, 125 layers, 380 token bindings), and its own check reads the file back and passes 6 of 6.
- Ran it in Penpot 2.20.0 self-hosted in Docker, installed through Penpot's plugin manager and driven by a Playwright script: 13 of 13 checks passed, including a theme switch that recolored the canvas (1196 cyan pixels to 0) and an export that gave back all 73 tokens unchanged.
- Covered the port with 23 tests against a Penpot API stand-in built from behavior seen in the real Penpot, including 10 cases where the file is broken on purpose and the check must find it, next to the 27 unchanged Figma tests; published a replay page of the recorded run.

Skills: design systems, design tokens (W3C DTCG), Penpot plugin development, Figma plugin development, TypeScript, self-hosting with Docker Compose, browser automation with Playwright, test doubles for third-party APIs, GitHub Actions and GitHub Pages.
