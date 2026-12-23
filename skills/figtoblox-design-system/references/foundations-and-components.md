# Foundations and components

## Token layers

Prefer two levels for a small game UI: primitive values and semantic aliases. Add component tokens only for a real exception or reusable family. Preserve an existing naming system rather than renaming unrelated assets.

| Layer | Examples | Meaning |
|---|---|---|
| Primitive | `yellow/500`, `ink/900`, `space/8` | A raw, reusable value |
| Semantic | `color/action/primary`, `color/text/primary`, `color/surface/panel`, `color/border/strong` | A role aliased to a primitive |
| Component, when needed | `button/primary/fill`, `button/pressed/depth` | A component-specific decision |

Create only colors present or needed: background, surfaces, primary/secondary text, strong/subtle border, primary/secondary action, disabled, success, warning and danger as applicable. Premium, rarity and currency roles are game-specific. Theme modes are optional; do not invent light/dark modes for a single-theme game.

Use suitable scopes for each variable: fill, text fill, stroke, gap, padding, corner radius, font size and so on, checking current Figma API definitions when uncertain. Bind semantic values to their primitives, then bind nodes to the semantic variables. `setBoundVariableForPaint` returns a new paint; assign it back. Do not claim a literal value with a token-looking name is bound.

Record Roblox token paths such as `UiTheme.Color.Action.Primary` as documentation unless the project already has an actual module. Figma variables do not generate that module through the current exporter. Do not force CSS `var(...)` syntax, Tailwind scales or React props into a Luau handoff.

## Typography first

Inspect available Figma fonts and the current `ROBLOX_FONT_MAP` / `resolveRobloxFont` in `figma-plugin/src/code.js`. Pick by silhouette, width, weight, legibility and target support together. A display font and a readable body family are often sufficient; do not add families without a role.

For each style, record family, style/weight, size, line height, tracking, case, fill, outline/shadow and Roblox mapping. Useful roles include `Display/Hero`, `Heading/Panel`, `Label/Button`, `Body/Default`, `Value/Currency` and `Caption/Hint`, limited to scope. Font availability in Figma is not evidence of Roblox support. Mapping is not a promise of identical metrics.

Load fonts before editing text and styles. Check a long action label, a multi-digit value and body copy at intended scale. Keep dynamic values native. If decorative display text requires raster fidelity, preserve a separate editable source and document the tradeoff. Do not rasterize an entire interactive component to fix its font.

## Shape and elevation

Specify outline color/weight, radius or corner geometry, shadow offset/blur, highlight thickness and depth in relation to component size. Sample the reference at comparable scale. A slanted face can be decorative artwork beneath an unrotated native hit target; a skewed layout root can force a raster or measured fallback.

Keep body, artwork, label and badge responsibilities separate. Solid/linear-gradient surfaces are simpler to export natively. Complex vectors, radial gradients, masks, blur and layered effects may require artwork. Retain native text, hit targets and scroll structure around them. Preview before promising editable parity.

## Components and properties

Use `figma.createComponent()` and real component sets when a family needs variants. Useful axes are `Style`, `Size`, `State`; add only meaningful combinations. Expose label text, optional content and icon swaps where appropriate. Place variants after `combineAsVariants`, then inspect dimensions and children. Avoid detached clones masquerading as reusable components.

Separate library names from export names. A set may be `Button/Primary`, and its variant may be `Size=Medium, State=Default`. The screen instance intended for export can be `Play_button`. Export the intended screen/frame or instance, not the entire component-set documentation grid.

Document relevant default, hover/focus, pressed, selected, disabled or pending appearance. A static disabled variant does not prevent Roblox activation; a Figma prototype reaction is not a runtime binding. Use FigtoBlox motion only when requested and supported. Do not add purchase, reward or persistence behavior to a visual specimen.

## Scroll-capable specimens

Use the companion authoring skill's scroll contract. Test vertical list, horizontal rewards or a uniform grid only when needed. Distinguish viewport bounds, content extent and row/card footprint. Include enough sample content for overflow, a last item with trailing padding, and a long label.

Read-only blueprint checks should identify the expected `ScrollingFrame`, direction, `UIListLayout` or `UIGridLayout`, padding, canvas policy and warnings. A visually clipped list is not proof that wheel, touch, gamepad or dynamic row addition works.

## Small review sequence

For a reference-based kit, a useful sequence is palette/type comparison, a representative button/panel, then list/scroll specimens. Reuse the chosen direction. If a specimen is rejected, revise that family before spreading it across screens. Do not add icon generation or full screens merely to populate a style-guide page.
