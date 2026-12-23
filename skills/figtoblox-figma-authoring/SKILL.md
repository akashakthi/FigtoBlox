---
name: figtoblox-figma-authoring
description: Author or audit Figma nodes for Roblox conversion through FigtoBlox MCP. Use for layer naming and tags, native buttons and frames, Auto Layout, Hug/Fill sizing, scrolling lists and grids, font mapping, and export diagnostics.
---

# FigtoBlox Figma Authoring

Adapted from `figma-use` for the real FigtoBlox Plugin API runtime. See [sources and runtime differences](references/sources.md). Read the existing [figtoblox transport skill](../figtoblox/SKILL.md) for connection, preview and delivery operations. For palettes, typography or reusable kits, also use [figtoblox-design-system](../figtoblox-design-system/SKILL.md).

Use MCP and file tools for this workflow. Computer use is not part of it unless explicitly requested by the user.

## Inspect the exact target

List documents, resolve the intended `documentKey` and current `sessionId`, probe that session and inspect the target nodes. Duplicate file names or stale sessions require exact IDs. Never treat HTTP health or an old node ID as live Figma verification. If the exporter is not responding, ask the user to display the intended file and run/keep the FigtoBlox panel open with Bridge ON; do not repeatedly queue writes or switch to another bridge.

Inspect existing pages, variables/styles and main components before editing. Preserve intentional source art and node identity. Use an isolated specimen frame for tests. Analysis and skill installation do not authorize new designs.

Before authoring or auditing a control/layout, read the applicable sections of [Roblox authoring contract](references/roblox-authoring-contract.md). It contains actual supported names, layout/scroll constraints, font decisions and preview checks.

## Page budget

Use the fewest pages that support the requested work. Use one page with sections for a small feature. For a complete kit, default to at most ten pages covering overview, references, flow, wireframes, foundations, components, Hi-Fi, prototype, handoff and archive. Group devices, states and QA inside those pages. Keep the original prototype page and move other boards around it when merging. Check IDs and links before removing empty pages.

## Runtime rules

- Call `figtoblox_execute_figma` with plain JavaScript and top-level `await`/`return`. The exporter wraps it; do not add an IIFE or close the plugin.
- Use native Plugin API calls such as `figma.createFrame()`, then set `layoutMode`. Do not assume official MCP helpers such as `createAutoLayout()`, `node.set()` or `query()` exist here.
- Resolve pages/nodes from inspected IDs and explicitly `await figma.setCurrentPageAsync(page)` when switching pages. FigtoBlox does not promise the official MCP's page-reset behavior.
- Load actual fonts before text writes; handle mixed-font text ranges when editing existing content. Use 0-1 color channels, clone/reassign fills/strokes, and await async calls.
- Append a child before setting `FILL` or absolute layout positioning. Set final sizing modes after operations that may reset them, such as `resize()`.
- Return all created/mutated node IDs and relevant dimensions/bindings for validation. For larger tasks, persist them in a small project-local ledger.
- Prefer one useful change per call; keep mutations sequential within the same document. Preload/check inputs before creating nodes.
- Execution is **not atomic**: an error or timeout may leave partial changes. Inspect known IDs and scoped ownership markers before fixing/retrying. `getPluginData`/`setPluginData` work in this exporter; do not import the official runtime's unsupported-API assumptions.

## Keep the export editable

Build native hit targets, text, content hierarchy and flow layout. Isolate decorative artwork inside an item/control. A complex mask, skew or bake on an ancestor can flatten its descendants; never assume child buttons remain interactive after rasterization.

For slanted arcade controls, keep the root axis-aligned and place the parallelogram face/depth beneath editable native text. For a decorated flow component, use a fixed transparent root with separate plate artwork and an inner native Auto Layout frame; keep the scroll viewport's direct flow children ordinary items. See the [decorative geometry contract](references/roblox-authoring-contract.md#decorative-geometry-and-component-defaults). Do not sacrifice the requested silhouette solely to obtain zero raster warnings.

Separate Figma component naming from actual exported instance naming. Operational suffixes determine behavior; arbitrary prefixes such as `Btn` or a layer named `Frame` do not establish the desired Roblox class. Check the generated blueprint.

For each export specimen, explicitly choose `sizingMode` and `layoutPolicy`. Fit scales a composition, Design caps it at 1:1, and constraints maps Figma constraints with fixed pixel metrics. Dynamic Hug needs Offset or constraints. None invents mobile breakpoints.

## Validate proportionately

Read back hierarchy, class-driving tags, layout/sizing settings and dimensions. Capture the Figma specimen and inspect clipping and type fit. Preview the export and inspect expected classes, modifiers, resolved fonts, canvas policy and raster/layout warnings. Fix or document meaningful fallbacks before calling the specimen ready for conversion.

Report Figma visual checks, blueprint checks and Studio checks separately. Sending needs the verified receiver and requested delivery scope; uploads need explicit image-upload authorization. Only an applied receipt establishes acknowledgement. Play/device input, scrolling and resizing still need their own verification.

## Interactive component coverage

Use the [shared Atomic Design checklist](../figtoblox-ui/references/figma/atomic-design.md) when building a kit. Separate intent (Primary, Secondary, Success, Danger, Warning, Neutral) from interaction (Default, Hover, Pressed, Focused, Selected, Loading, Disabled). Match supported states to the feature. Demonstrate hover, hold, activation and reset. Reuse bound instances in Hi-Fi and prototype screens, check overlay entry and exit fades, and verify focus and scroll restoration. Keep examples together on the existing Components page.
