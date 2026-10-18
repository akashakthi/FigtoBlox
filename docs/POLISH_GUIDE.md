# FigtoBlox 1.1 — layout, fidelity and import polish

Implemented from the gaps in `FIGBLOX_STATIC_AUDIT.md`, using our own exporter, bridge and importer. The reference plugin is not bundled or executed.

## Layout

- Figma Prototype Overflow selects ScrollingFrame and X/Y/XY scrolling without a naming tag.
- H/V Auto Layout exports a native UIListLayout. Space-between uses native flex; Fill on the main axis uses UIFlexItem.
- Uniform Grid/Wrap and regular row-major cards in a scrolling frame become UIGridLayout. Unequal wrapped items use native wrapping. Irregular grids, absolute children, rotations or masks fall back to measured placement with diagnostics.
- Hug exports AutomaticSize in **Offset** or **Figma constraints**. Proportional **Fit/Design** keeps measured Hug dimensions and reports `HUG_SCALED_SNAPSHOT`.
- `FigtoBloxLayout` maintains marked grids, dynamic list/grid scroll canvas and mixed RichText sizes in Edit and Play. It reacts to layout/content/viewport changes rather than polling every frame. Preserve this owned LocalScript in the imported ScreenGui.
- Dynamic canvas includes trailing padding. Adding/removing rows changes scroll extent. This does not invent mobile breakpoints or alter an irregular design into a grid.

## Appearance

- Mixed font runs become escaped RichText with family, weight, size, solid color, case, underline and strike-through. Line height and ending truncation are exported. Custom tracking, translucent/gradient runs and unsupported font substitutions report limitations.
- Explicit **Bake PNG** works for decorative text. Circles use UICorner; ellipses/arcs use artwork. Native layered fills retain paint order; strokes are exported individually.
- Relative transforms use the parent-local matrix and center pivot. Raster bounds use a holder to separate artwork extent from its layout footprint.
- Simple rectangular/rounded/circular masks use editable clip carriers. Complex masks and sibling-dependent blending flatten the containing group and emit `GROUP_APPEARANCE_IMAGE`: controls inside that artwork are no longer native controls. Keep interactive controls outside such groups.
- Complex own fills/blur use an artwork background with editable child controls where possible. Background-dependent blur/blending still needs visual review; no claim of arbitrary Figma renderer parity.
- Drop shadows are rendered separately with matching foreground bounds. The bridge subtracts foreground coverage, leaving an image shadow beneath editable foreground content. Changing the text/silhouette later needs re-export. Inner shadows remain the native UIShadow approximation.
- `_gray` produces a white alpha mask for Roblox tinting. Transparent-edge cleanup bleeds adjacent RGB into zero-alpha pixels; it preserves alpha and does not remove intentional outlines.

Native text uses Roblox fonts and rasterization. A font alias such as Inter → BuilderSans is not pixel-identical typography. Visual holders for layered artwork use the authored footprint; complex Hug + artwork combinations require review.

## Authoring and diagnostics

Structure supports Auto, Button, Bake PNG, Scroll, TextBox, Frame, CanvasGroup, ViewportFrame and Exclude overrides. Click reactions and common button names are recognized. Existing tags still work; additional tags include `_gray`, `_exclude`, `_ignore`, `_uilist`, `_uigrid`, `_scrollx`, `_scrolly`, `_canvasgroup`, `_viewportframe`, `_imagebutton` and `_imagelabel`.

Diagnostics can select the source layer. An oversized scroll window offers **Fix scroll**; the fix changes exported dimensions through plugin metadata, leaving authored geometry intact. **Reset** removes the fix. Excluded overrides offer **Include layer**; name tags must be edited in Figma.

ViewportFrame is an editable host; the exporter does not automatically populate it with a 3D scene. Button detection chooses a GUI class; it does not invent gameplay actions.

## Images, handoff and import policies

1. Figma **Export ZIP** creates `blueprint.json`, `images-manifest.json`, deduplicated SHA-256 PNGs and a readme. It does not upload assets.
2. Upload the PNGs through Roblox Asset Manager and insert them in Studio. Keep their hash filenames for deterministic matching.
3. Open **FigtoBlox Assets → Assets**, paste `blueprint.json`, then **Load blueprint** and **Scan inserted images**. Scan looks in ServerStorage, ReplicatedStorage and Workspace, preferring `Loaded` folders.
4. Assign numeric asset IDs, use gallery selection/drag to a mapping row, or paste IDs manually. Hover highlights matching imported objects; **Pin** keeps the selection. Assignment Undo retains up to 100 steps.
5. Import using a policy, or put mapped JSON in the text box and copy it. Up to eight recent payloads are stored locally with a combined size budget.

Policies:

| Policy | Behavior |
|---|---|
| Update existing / `merge` | Reconcile managed instances by source identity, preserving developer-owned children/scripts. |
| Keep both / `keepBoth` | Create a separate copy with a separate identity; later updates to the original cannot select this copy. |
| Replace managed UI / `replace` | Force managed reconciliation even when Sync is disabled. Developer-owned content remains protected; this is not destructive deletion of the entire ScreenGui. |
| Cancel if exists / `cancel` | Reject when a matching import exists; otherwise create it. |

Direct JSON identity uses the document and root node, unless a code is explicitly supplied. Same-named designs in different documents are not intentionally merged. Hash identity is a compatibility key, not a cryptographic guarantee.

Import validates classes, finite geometry, duplicate node IDs and motion before mutation. A ChangeHistory recording wraps the synchronous build/reconcile: exceptions or rejected imports cancel and revert it; success creates an Undo entry. Asset moderation, asynchronous image retries and later runtime/gameplay changes are outside this transaction.

## Validation checkpoint — 18 October 2026

Confirmed:

- 35 Node tests: existing MCP transport/multi-file/motion coverage plus layout inference, scroll/Hug policy, RichText escaping, text-image override, exclusion, layered paints/strokes, local transforms, masks, edge cleanup, ZIP deduplication, separate shadows and alpha subtraction.
- Real Studio Edit mode (`TesUIPlugin`): production modifiers/properties and new runtime pass dynamic list grow/shrink, grid canvas/resize, Hug, Fill, RichText resize and malformed payload checks (`scripts/test-polish-studio.luau`).
- Existing sizing fixture passes Scale/Offset at 1920×1080, 1440×900, 960×540, 640×360, 844×390 and 390×844; worst numeric geometry error <0.000016 px. Design cap, five Figma constraint rules and padded list checks pass. This is geometry evidence, not screenshot equality.
- Production transaction wrapper passes injected exception/rejection rollback and success Commit/Undo/Redo (`scripts/test-import-transaction-studio.luau`).
- Production importer fixture passes Merge, Keep Both, Cancel and Replace while preserving a developer LocalScript (`scripts/test-import-workflow-studio.luau`).
- Studio modules compile through Luau loadstring. Rojo build and local plugin installation completed.
- Actual Figma exporter `figtoblox-1.1.0-polish` exported `FigtoBlox_Polish_Test` (`30:236`) in document `local:mvdydu2q_b8h1v4eg635`: 35 nodes, three artwork images and one motion. Ten warnings describe measured Hug and raster fallbacks. POLISH1 revision 2 received an `applied` acknowledgement; this fixture was absent from StarterGui at the later inspection, so that receipt alone is not current visual proof.
- Installed plugin on `TesUIPlugin` contains `FigtoBloxLayout` in Achievement Native Test. In a real Play client, both scroll panels accepted CanvasPosition.Y=120; all 28 ImageLabels/ImageButtons reported loaded. Motion control changed the tested button from 43.976 px to 45.075 px on Hover and 42.217 px on Press. These were programmatic motion events, not a mouse-input usability test.
- Play-mode Achievement list extent grew 733 → 825 px after adding one temporary row and returned to 733 after removal. A temporary cloned screen was started and destroyed. A viewport screenshot was inspected; no pixel-equivalence claim. Play was stopped and temporary runtime objects were removed.

Still pending at this checkpoint:

- Current bridge image-processing/ZIP route and a fresh dedicated-polish visual comparison. The active port 8790 still returned 404 for `/api/handoff` at the last check. Earlier test image preprocessing was performed explicitly by the local test script, not by that older bridge process.
- Gallery drag/highlight usability, offline ZIP upload/remap and reimport policies through the actual plugin panels.
- Physical mouse/touch/gamepad interaction, extended lifecycle and performance acceptance.
- Live importer reliability: Studio Output recorded `Script timeout: exhausted allowed execution time` in `importOne` (line 13328, invoked from line 13378). The receiver subsequently appeared offline. The root cause is not established; the successful Play tests do not resolve this import failure.

A bridge process restart was rejected by automatic approval review. Manual restart attempts were reported, but the last observed listener was still PID 33008, started at 22:02. Verify the actual listener and `/api/handoff` before continuing. Implementation work was checkpointed for the user's requested push; unresolved items above remain open.
