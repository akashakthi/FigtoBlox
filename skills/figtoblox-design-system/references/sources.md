# Sources and adaptation decisions

Adaptation date: 2026-10-20. Upstream repository revision: `49f948faa9258a0c61caceaf225e179651397431`.

Primary source: [OpenAI skills / figma-generate-library](https://github.com/openai/skills/blob/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/figma-generate-library/SKILL.md), including its naming-conventions reference. Upstream materials are governed by the Figma Developer Terms; the accompanying [upstream notice](LICENSE-figma.txt) is retained. These local files are adaptations, not an official Figma/OpenAI skill release.

Retained: inspect before creation, tokens before components, primitive/semantic aliases, text/effect styles, real components and variants, scoped variable bindings, incremental validation and an ID ledger.

Changed for this workflow:

- Execute through the existing FigtoBlox exporter, using its actual tools and runtime contract.
- Prioritize the game's reference style and Roblox font/layout support over web design-system defaults. Label source measurements and proposals separately.
- Use only requested scope and useful review points. Remove prescribed call counts, per-component pages and repeated approval gates.
- Keep library component names distinct from tagged export instance names. Do not copy underscore-prefixed private web component conventions into the exporter parser.
- Replace mandatory CSS/Code Connect work with documented Roblox token paths when relevant; no automatic Luau theme generation is claimed.
- Include a preview specimen and native/raster, sizing, canvas and font checks before large-scale reuse.
- Do not start icon generation, new screens, uploads or Studio delivery merely because a design system is requested.

Local technical basis: `figma-plugin/src/code.js`, `figma-plugin/src/fidelity.js`, `shared/export-policy.cjs`, `mcp-server/tools.mjs`, `docs/POLISH_GUIDE.md`, `docs/RESPONSIVE_MOTION_GUIDE.md` and `skills/figtoblox/SKILL.md` in the FigtoBlox repository. The companion authoring contract records the important conversion constraints.
