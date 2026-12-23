# Sources and runtime differences

Adaptation date: 2026-10-20. Upstream repository revision: `49f948faa9258a0c61caceaf225e179651397431`.

Primary source: [OpenAI skills / figma-use](https://github.com/openai/skills/blob/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/figma-use/SKILL.md), with its common-patterns and design-system references. Upstream materials are governed by the Figma Developer Terms; the accompanying [upstream notice](LICENSE-figma.txt) is retained. This is a local adaptation for FigtoBlox.

Retained: plain async Plugin API scripts, explicit returns and IDs, font loading, normalized color values, immutable paint-array updates, parent/child sizing order, deliberate page selection, incremental writes and structural/visual validation.

Important differences from the official `use_figma` runtime:

| Topic | FigtoBlox behavior / local rule |
|---|---|
| Execution | `figtoblox_execute_figma` is evaluated in the running exporter plugin |
| Atomicity | No rollback guarantee; inspect partial work after failure/timeout |
| Metadata | Real `getPluginData` / `setPluginData` are available |
| Page context | Select the intended page explicitly; no promise of reset per call |
| Helper extensions | Use native Plugin API; do not assume `node.set`, `query` or `createAutoLayout` |
| Metadata/screenshot tools | Read back through execute/inspect and capture through `figtoblox_capture_figma` |
| Library discovery | Inspect available local variables/styles/components; no assumption that `search_design_system` is connected |
| Prototype/state behavior | Figma reactions/variants are not a general Roblox interaction compiler |

Names, Auto Layout, native controls, scroll, sizing and font guidance are grounded in the current local `parseLayerTags`, `convertNode`, `ftbLayoutModifiers`, `ftbSizing`, `FTBExportPolicy.layout` and `resolveRobloxFont` implementations. Verify those implementations when behavior changes. The authoring contract distinguishes defaults from actual exporter support.

The runtime-specific claims in the upstream skill are reference material for a different backend. Do not apply its atomicity, unsupported-API, helper or page-reset assertions to FigtoBlox.
