---
name: game-ui-ux
description: Design or review game HUDs, menus, inventory, achievements and shops in Figma, then prototype and export to Roblox. Use for game UI from zero or faithful reference recreation, including mouse/touch/gamepad states, art direction, responsive layout and visual QA.
---

# Game UI / UX

Create an interface that belongs to the game's world and helps the player act quickly. This adaptation selects useful reasoning from UI UX Pro Max and taste-skill; it does not install their website stack or searchable datasets. Read [sources and adaptation decisions](references/sources.md) when provenance or an upstream rule matters.

Read the project's README/current UI, the user's brief and actual assets first. Identify the screen's purpose, primary player action, input devices, art direction, authoritative data and target viewport. Reuse established tokens and controller/presenter pipelines. Ask only for information that blocks the requested result; state reasonable assumptions and continue.

## Ask about style before designing a new UI

Start with a short, plain-language question if the user has not supplied a style. “What should it feel like? You can share a screenshot, sketch, Figma link or a few words. What do you want to keep or avoid?” Match the user's language. Use an existing choice or approved reference directly. Avoid asking people to name fonts, design frameworks or hex values.

If they are unsure, make two or three original visual examples for the same game action. Describe the trade-offs in everyday language and let them choose or combine details. If they supply a reference, identify its distinctive shapes, spacing, materials, icon style and hierarchy. Preserve what they like while using the project's real features.

After style selection, compare several structurally different layout concepts with the same content. Show them before committing to a final palette, typography, tokens, Atomic Design components or full screens. Record the selection, then build a small specimen before scaling up. Respect an already approved layout or an explicit request to delegate the choice. Setup, review and export tasks do not restart visual discovery.

## Choose the design mode

**Reference recreation:** measure the supplied image's canvas, panel bounds, rows, type, spacing and artwork. Keep that reference as the visual target. Do not replace it with a generated design just because image generation is available. Choose native, hybrid or raster deliberately; disclose which content remains artwork and which is editable. A raster background with interactive overlays is a hybrid prototype, not proof of native typography/layout parity.

**Design from zero:** define a game-specific direction from its setting, materials, progression and interaction frequency. Pick color/type/spacing/surface/icon roles before building the main screen in Figma. Use actual game content or clearly labeled fixtures. Generate missing artwork or a readable concept image when that improves the result, then translate it into editable Figma layers; never leave the entire finished UI as one flat concept image when functional controls are requested.

For either mode, read [game interaction and layout](references/game-patterns.md) for HUD density, touch/gamepad navigation, scroll behavior and state coverage. Keep the composition readable before adding motion. Game-appropriate gradients, material textures, frames, repeated inventory cards and rarity ornaments are legitimate when they carry information; website house-style bans are not global game UI rules.

When a design needs a concrete example, create a small original UI specimen, [layout sketch](references/equipment-example.md), concept image or missing decorative asset without waiting for a separate request. Use the available image generation tool when illustration helps. Compare genuinely different layouts with the same content and let the designer choose before finalizing a new direction. If image generation is unavailable, show a labeled sketch and record what remains. A supplied approved reference stays the visual target.

Inspect generated artwork before assembly and record its origin. Keep decoration separate from editable text, rows, buttons and scrolling. Example generation does not authorize changing a live file, uploading or sending to Studio. Respect explicit audit-only and no-generation scopes.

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

## Interactive component coverage

Use the [shared Atomic Design checklist](../figtoblox-ui/references/figma/atomic-design.md) when building a kit. Separate intent (Primary, Secondary, Success, Danger, Warning, Neutral) from interaction (Default, Hover, Pressed, Focused, Selected, Loading, Disabled). Match supported states to the feature. Demonstrate hover, hold, activation and reset. Reuse bound instances in Hi-Fi and prototype screens, check overlay entry and exit fades, and verify focus and scroll restoration. Keep examples together on the existing Components page.
