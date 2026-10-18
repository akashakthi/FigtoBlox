---
name: game-ui-ux
description: Design or review game HUDs, menus, inventory, achievements and shops in Figma, then prototype and export to Roblox. Use for game UI from zero or faithful reference recreation, including mouse/touch/gamepad states, art direction, responsive layout and visual QA.
---

# Game UI / UX

Create an interface that belongs to the game's world and helps the player act quickly. This adaptation selects useful reasoning from UI UX Pro Max and taste-skill; it does not install their website stack or searchable datasets. Read [sources and adaptation decisions](references/sources.md) when provenance or an upstream rule matters.

Read the project's README/current UI, the user's brief and actual assets first. Identify the screen's purpose, primary player action, input devices, art direction, authoritative data and target viewport. Reuse established tokens and controller/presenter pipelines. Ask only for information that blocks the requested result; state reasonable assumptions and continue.

## Choose the design mode

**Reference recreation:** measure the supplied image's canvas, panel bounds, rows, type, spacing and artwork. Keep that reference as the visual target. Do not replace it with a generated design just because image generation is available. Choose native, hybrid or raster deliberately; disclose which content remains artwork and which is editable. A raster background with interactive overlays is a hybrid prototype, not proof of native typography/layout parity.

**Design from zero:** define a game-specific direction from its setting, materials, progression and interaction frequency. Pick color/type/spacing/surface/icon roles before building the main screen in Figma. Use actual game content or clearly labeled fixtures. Generate missing artwork or a readable concept image when that improves the result, then translate it into editable Figma layers; never leave the entire finished UI as one flat concept image when functional controls are requested.

For either mode, read [game interaction and layout](references/game-patterns.md) for HUD density, touch/gamepad navigation, scroll behavior and state coverage. Keep the composition readable before adding motion. Game-appropriate gradients, material textures, frames, repeated inventory cards and rarity ornaments are legitimate when they carry information; website house-style bans are not global game UI rules.

When the user requests generated icons, ornaments or backgrounds, use the imagegen skill/tool for those decorative assets and inspect them before assembly. Keep them as separate layers; text, content rows, buttons and scrolling remain editable. Do not substitute crude programmatic shapes for requested illustrated artwork, or hide a flattened screenshot behind controls while describing the result as a from-zero remake.

## Build in Figma, prototype, then export

1. Build a clearly named artboard at the verified source resolution. Name semantic groups and controls so another developer can inspect the hierarchy. Preserve existing designs and IDs; put new tests in isolated marked frames.
2. Keep interactive controls and scrolling native where possible. Separate decoration from content. Build the needed default, focus/hover, pressed, selected, disabled, pending and result states; include only states relevant to the requested screen.
3. Make a Figma prototype for the requested actions. Use native overflow for scrolling, explicit click/press transitions and preserved scroll offsets where supported. Read back reactions after setting them; a successful API write is not an interaction test. Open Present and exercise the critical path before export when browser/app access is available.
4. Use the installed `figtoblox` skill for the supported exporter/MCP contract. Pick Scale/Offset and Fit, Design 1:1/shrink-only or Figma constraints consciously. Check the blueprint and diagnostics before sending. No automatic mobile breakpoint/reflow is implied by Scale.
5. Use `juice-animation` for timing, interruption and reduced motion. Query the actual preset list; keep unsupported audio/camera/haptic/spring behavior out of a motion spec. Do not queue feedback that blocks the next input.
6. Send to the verified test Studio and require an applied receipt. Inspect hierarchy and source-to-target geometry, then test buttons, focus, scrolling, lifecycle and reimport in Play. Native Figma reactions are not generally translated by the current exporter; identify a supported binding or add a scoped presentation adapter when requested. A demo Claim state must never grant real rewards or imply server validation.

## Review and handoff

Look at screenshots at the source size and representative smaller/larger viewports. Judge panel geometry, text readability, clipping, alpha, safe areas, icon weight, primary action and dense content; fix the largest visible differences first. Check rapid repeated input, cancel/reopen, scroll position, controller focus restoration and reduced motion when in scope. Do not add decorative motion to satisfy a numeric effect quota.

Report the Figma node/prototype link, chosen sizing policy, artwork provenance, native/hybrid boundary, import receipt, tests actually run and remaining device/visual gaps. Distinguish a measured 1:1 geometry result from per-pixel rendering, desktop Play from a physical phone, and a prototype adapter from general exporter capability.
