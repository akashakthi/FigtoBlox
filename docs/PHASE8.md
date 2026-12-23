# Advanced conversion · experimental

The standard exporter still produces a version 1 blueprint. Optional files are separate from that blueprint. A developer must choose and mount the optional modules. No live importer installs them. Keep the standard path for an older deployment.

## Compatibility

| Input | Classification | Result and fallback | Source and fixture |
|---|---|---|---|
| Color, number, string and boolean variables | Adapter required | Optional theme snapshot for supported bindings. The ordinary export keeps resolved values. | [Exporter](../figma-plugin/src/code.js) · [Preview](../mcp-server/test/preview-state.test.mjs) |
| Text, paint and effect styles | Native conversion / raster fallback | Resolved text and simple paints become properties. Complex stacks can create image layers. Shared style identities are not synchronized. | [Fidelity](../figma-plugin/src/fidelity.js) · [Artwork tests](../mcp-server/test/polish.test.mjs) |
| Variants | Metadata only / adapter required | The chosen instance supplies appearance. Optional button mapping handles a limited family. Arbitrary variant graphs are unsupported. | [Panel checks](../figma-plugin/src/panel-core.js) · [Fixtures](../mcp-server/test/panel.test.mjs) |
| Auto Layout, grids, constraints | Native conversion | Supported rules produce layouts or constraints. Irregular groups can keep measured positions. Design separate layouts for device reflow. | [Policy](../shared/export-policy.cjs) · [Layout tests](../mcp-server/test/layout.test.mjs) |
| Fonts | Native conversion / raster fallback | Mapped font or substitution warning. Bake decorative text only when editability is unnecessary. | [Font mapping](../figma-plugin/src/code.js) · [Tests](../mcp-server/test/polish.test.mjs) |
| Masks and blur | Raster fallback | Use clip helpers where representable. Review baked groups for lost controls. | [Fidelity](../figma-plugin/src/fidelity.js) · [Tests](../mcp-server/test/polish.test.mjs) |
| Scrolling and clipping | Native conversion | ScrollingFrame with supported axes and layout maintenance. Check content limits in Play. | [Runtime](../studio-plugin/src/PolishRuntime.luau) · [Tests](../mcp-server/test/polish.test.mjs) |
| Actions and bindings | Metadata only / adapter required | Existing layer tags remain separate from the optional navigation adapter. Gameplay and arbitrary reactions require developer code. | [Importer](../studio-plugin/src/init.server.luau) · [Review tests](../mcp-server/test/review.test.mjs) |
| Motion presets | Adapter required | Versioned motion descriptors drive the bundled motion runtime. Unknown presets must be corrected. | [Motion runtime](../studio-plugin/src/MotionRuntime.luau) · [Tests](../mcp-server/test/motion.test.mjs) |
| Full prototype compilation, automatic breakpoints, purchase authorization | Unsupported | Keep explicit screens, input logic and authoritative game systems. | [Handoff guide](PHASE7.md) |

## Implementation evidence

- [x] P8.1 — Checked source and fixture links across the compatibility table. Optional adapters remain experimental.
- [x] P8.2 — Verified the default ZIP, aliases across modes, invalid bindings and a generated Theme round trip into a TextLabel with Lune.
- [x] P8.3 — Tested generated Button/Primary colors, input guards, cancellation, focus restoration and teardown with Luau signals.
- [x] P8.4 — Tested scoped click navigation, modal blocking, scroll retention, focus and custom-action diagnostics in a ZIP fixture.
- [x] P8.5 — Compared four sizing policies and both Hug paths. Simulated rapid fades, reduced motion, idle teardown and controller, touch and mouse input.
- [x] P8.6 — Ran the legacy shop contract, repeat reconciliation and asset mapping. Verified Commit and Cancel with simulated history and rejected unknown versions. Offline repository validation passed.

- [ ] Validate the new mappings in a live test file and a permitted disposable Studio place before release. Record app versions, transfer receipt, matching captures, device input, Play, reimport, Undo and rollback separately.

## Try an advanced ZIP

Select one root, open **Review**, choose the desired options under **Advanced ZIP** and click **Export ZIP** with the local bridge connected. Check `advanced/report.json` for rejected bindings and actions. The [collector](../figma-plugin/src/advanced.js) reads this subtree. The [writer](../bridge-local/advanced.mjs) produces versioned Luau data and a separate [client runtime](../bridge-local/AdvancedRuntime.luau). Install only reviewed files as ModuleScripts, keep application code outside generated UI and scope the root to one imported copy.

### Theme v1

`Runtime.applyTheme(root, Theme)` returns skipped bindings. A single visible solid fill maps to text or background RGB. Preserve imported opacity, even when the token carries alpha. Text characters, font size and visibility map to string, number and boolean properties. Applying a snapshot overwrites those properties, so run it before live data binding. Images keep baked paint.

The key combines the variable key (local ID fallback) and effective mode for every alias hop. A node without a mode override uses the collection default. Identical display names stay separate. Conflicting identities, cycles, missing modes, mismatched types and aliases deeper than 32 levels produce warnings and leave the affected property alone. Only referenced snapshots are included. Re-export after mode changes or replacing a library. Review changed identities before replacing modules. There is no live token synchronization.

### Buttons v1

Use an editable `_button` instance from the starter `Button/Primary` set with one State axis. Keep the solid `Face` child or use a solid root. The adapter changes RGB on this surface only. It does not swap variants, labels, icons or geometry. Rest/Default supplies fallback RGB. Focused/Focus falls back to Hover when available. Pressed/Press follows input, Selected persists until changed, Busy/Loading/Pending and Disabled block input. Add Selected if the starter lacks it. Missing colors produce a report entry. Unsupported or ambiguous sets keep their imported appearance.

```lua
local handle = Runtime.bindButton(root, Buttons, buttonId, onActivate)
handle:setState("pending")
-- After the developer-owned operation resolves
handle:setState("selected")
handle:destroy() -- before a new mount
```

Use one handler per button. `setState` accepts default, selected, disabled and pending. Disabling clears an active press and releases focus. Enabling restores it only if still available. Pointer exit, focus loss and `handle:cancel()` suppress stale activation until a fresh press. The adapter restores original flags and color on teardown. Keep validation in your own code. A disabled control does not revoke server permissions.

### Routes v1

Build direct sibling panels (Frame, CanvasGroup or ScrollingFrame) under one root. Include each destination in the export. Use editable buttons with a single On click reaction. Existing action tags take priority and are excluded. Pass a panel's FigmaNodeId as `startId`. The mounted adapter owns panel visibility and activation for mapped buttons. Use `nav.buttons[id]` for their state instead of binding a second time.

```lua
local Runtime = require(script.Parent.AdvancedRuntime)
local Routes = require(script.Parent.Routes)
local nav = Runtime.mount(root, Routes, startId, {
    buttons = require(script.Parent.Buttons), -- omit if not exported
    reducedMotion = true,
})
-- When settings change, call nav:setReducedMotion(value).
-- Before unmounting this screen, call nav:destroy().
```

| Figma action | Local result |
|---|---|
| Overlay / Close | Show a sibling above the current panel using authored position and Z order. Block underlying buttons. Close pops an overlay and restores eligible focus. |
| Navigate / Swap | Navigate pushes a tab. Swap replaces the top entry. Revisiting a stacked tab unwinds to it. Set preserve scroll to keep the target position on entry. A fresh entry otherwise resets to zero. |
| Back | Pop one entry and retain previous scroll. At the root this is a no-op. |
| Dissolve | Fade a CanvasGroup in and out using the opening duration capped at one second. The app supplies reduced motion. Other transitions report an instant fallback. |

Triggers other than a single click, reaction chains, external destinations and unrecognized actions go into `custom` entries by node ID. Review each entry with the game developer. Wire purchase, reward, ownership and save requests through the game's existing systems and show success only after authorization. Screen navigation never authorizes a transaction. The adapter does not implement global input capture or full prototype playback.

## Sizing and interruption checks

The [geometry estimator](../shared/review-core.cjs) gives these root dimensions for an 800 × 400 canvas. Values are estimates in pixels.

| Policy | 1600 × 900 | 400 × 800 | Use |
|---|---|---|---|
| Scale / Fit | 1600 × 800 | 400 × 200 | Proportional artboard |
| Scale / Design | 800 × 400 | 400 × 200 | Cap enlargement at design size |
| Scale / Constraints | 1600 × 900 | 400 × 800 | Review margins and stretching per child |
| Offset | 800 × 400 | 800 × 400 | Fixed pixels, portrait overflows |

Scale Hug uses the measured snapshot and reports `HUG_SCALED_SNAPSHOT`. Supported Offset Hug can use AutomaticSize. Growing scroll content needs a native layout. Author separate device frames when the hierarchy or reading order must change. Compare long translations and hit areas on each device.

The [adapter fixtures](../mcp-server/test/advanced.test.mjs) drive the generated modules with simulated input, focus and tweens. A new navigation settles the prior transition, reduced motion finishes it immediately, and completion or teardown disconnects the listener. There is no idle frame loop in this adapter. Test native controller selection, touch cancellation and actual overlay stacking in Play before adoption.

## Compatibility and recovery

Blueprint and motion stay at v1. Missing legacy version fields remain accepted. [Studio validation](../studio-plugin/src/ImportContract.luau) rejects unknown versions before editing. The bridge also checks before handoff, preview or export. Each optional module carries its own v1 marker. A mismatch requires compatible versions or a fresh export. Keep a previous ZIP and use the standard blueprint without modules for rollback.

On reimport, destroy existing handles first. Use the same document and layer IDs. Recreate the handles against the updated root. Keep a backup before replacing UI. Check developer children and asset mappings on the [Studio workflow fixture](../scripts/test-import-workflow-studio.luau) and verify [transaction behavior](../scripts/test-import-transaction-studio.luau) in a disposable place when permitted.

### Run the local checks

Run `node figma-plugin/build.mjs` and `node --test mcp-server/test/advanced.test.mjs` with bridge dependencies installed. Put Lune on PATH or set `FTB_LUNE` to its executable. A skipped Luau test is missing evidence. Run `python scripts/check_phase1.py --worktree` for the isolated repository check.

The local suite exercises the actual importer reconciliation, asset mapping and transaction functions with test doubles for surrounding services. The simulated history verifies commit and rollback requests. It cannot establish native Undo, keyboard focus, visual fidelity or device behavior in Studio.
