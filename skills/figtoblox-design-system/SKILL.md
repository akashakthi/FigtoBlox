---
name: figtoblox-design-system
description: Build or refine a game UI design system in Figma for conversion through FigtoBlox to Roblox. Use for color palettes, typography, tokens, reusable components, variants, naming rules, or a foundations sheet before composing screens.
---

# FigtoBlox Design System

Adapted from `figma-generate-library` for the actual FigtoBlox exporter and Roblox UI. Read [sources and adaptation decisions](references/sources.md) for provenance. Use the companion [figtoblox-figma-authoring](../figtoblox-figma-authoring/SKILL.md) whenever inspecting or writing Figma nodes.

For a new project, use the [style and concept workflow](../game-ui-ux/SKILL.md) first. If no style is given, ask for a reference or mood in plain language. Create a small original visual example when it helps the user decide. Reuse approved choices. Confirm the chosen visual direction and layout before expanding into final tokens and Atomic Design components. Existing system maintenance can proceed from established decisions.

Use existing Foundations and Components pages. Group tokens, typography, iconography, effects and motion on Foundations. Keep variants and patterns with Components. For a single feature use sections on one page.

## Establish the visual contract

Inspect the supplied references and existing Figma foundations before creating anything. Identify the requested style family, target resolution, primary actions and intended Roblox destination. Separate existing decisions from proposals. An analysis or skill-installation request does not authorize canvas edits.

For reference-driven art direction, extract silhouette, panel proportions, outline weight, highlight/shadow construction, typography proportions and color roles. Do not reduce a style to a bright color plus black outline. Screenshot colors and fonts are estimates until verified; label choices measured, normalized or proposed. Never claim a guessed display font is the source font.

When Brawl Stars or the bright, slanted arcade style is requested, read [the arcade reference profile](references/bright-slanted-arcade.md). Apply it to the current project's content; do not import the reference game's features. Match a representative button and panel visually before expanding the kit. This profile is conditional, not the default for unrelated projects.

Start with a small coherent foundation; avoid a large arbitrary palette or component catalog. Read [foundations and component workflow](references/foundations-and-components.md) before building the system.

## Build in useful increments

1. Discover existing pages, variables, text/effect styles and component sets. Reuse intentional conventions. Record target document/session and returned IDs.
2. Define primitive values, semantic roles and the typography/Roblox font mapping. Create variables and styles before dependent components.
3. Show readable color, font, shape, spacing and elevation specimens on a dedicated foundations page or frame. Match the user's visual direction before expanding components.
4. Build one representative component family with real component properties and relevant variants. Inspect its hierarchy and capture its appearance before reusing it.
5. Preview a normal instance through FigtoBlox; inspect classes, native layout, fonts and raster warnings. Correct the authoring rules before multiplying instances.
6. Add only the component families requested or needed. Use instances when composing screens. A design-system request by itself does not authorize a lobby, shop, icon kit, image upload or Studio import.

Use existing authorization to proceed through requested work. Ask for a design choice only when ambiguity materially affects the result; do not impose approval after every call, a fixed number of calls, or a page per component. If the user asks to review foundations first, stop at that concrete review point.

## Deliver a reusable system

- Primitive and semantic variables, with appropriate scopes and alias bindings where supported.
- Named text and effect styles; a font table that records Figma family/style, resolved Roblox family, fallback and intended usage.
- Component sets with documented size, hierarchy, padding, state and content rules. Keep variant matrices proportional to actual needs.
- Semantic Roblox instance names and supported FigtoBlox operational tags. Use the authoring companion's naming contract, not web-only naming defaults.
- A small export specimen for each layout family in scope: ordinary control, list, uniform grid and bounded scroll viewport as relevant.

Variables, styles, component properties and Figma variants improve authoring consistency. They are not automatically a Roblox theme module, runtime state machine or general prototype compiler. Document the boundary and any remaining adapter work.

## Validate and hand off

Capture specimens at a useful scale. Check shape, type fit, contrast, clipping, long labels/values and state distinction. Inspect variable aliases and style bindings rather than judging only the swatch sheet. Verify that composed controls are component instances.

Keep an ID ledger for longer tasks in the current project's output folder: document/session, source nodes, tokens, styles, components, specimen IDs and completed checks. Avoid duplicate creation after timeouts or context loss; inspect before retrying.

Report the system link, what is proposed versus source-derived, resolved font choices, preview findings and remaining checks. Figma capture and blueprint checks do not establish Studio rendering, interactive scrolling or device performance.

## Interactive component coverage

Use the [shared Atomic Design checklist](../figtoblox-ui/references/figma/atomic-design.md) when building a kit. Separate intent (Primary, Secondary, Success, Danger, Warning, Neutral) from interaction (Default, Hover, Pressed, Focused, Selected, Loading, Disabled). Match supported states to the feature. Demonstrate hover, hold, activation and reset. Reuse bound instances in Hi-Fi and prototype screens, check overlay entry and exit fades, and verify focus and scroll restoration. Keep examples together on the existing Components page.
