---
name: figtoblox
description: Inspect/edit Figma, choose Scale/Offset, configure motion presets and panel previews, export editable animated Roblox UI, and verify delivery through the local FigtoBlox MCP.
---

# FigtoBlox

Use the `figtoblox` MCP for the local Figma exporter → HTTP bridge → Studio importer workflow. This connector runs through the **FigtoBlox exporter plugin**, not the separate Figma Desktop Bridge WebSocket plugin. They are different workflows. Never assume one plugin's Connected indicator proves the other works.

For designing a game UI from zero or recreating a supplied reference in Figma, read the installed [game-ui-ux skill](../game-ui-ux/SKILL.md). Use [juice-animation](../juice-animation/SKILL.md) for feedback timing and motion decisions. This skill handles conversion and delivery evidence.

The installer records the repository path in `references/local-install.md` on the target computer. For setup or offline recovery read [references/setup.md](references/setup.md).

For a clone-and-setup request, follow `docs/START_HERE.md` in the repository if present. Select the requested client only, preserve existing configuration and distinguish skill discovery, bridge availability, Figma roundtrip and Studio receiver readiness. Guide the user through any remaining login or interactive permission step. Finish with a read-only preview. For a fresh UI request, use the game UI skill's style question and visual examples before defining tokens or components.

## Inspect and identify

- Discover tools by suffix, since clients add namespace prefixes. Call `figtoblox_list_documents`, choose the intended `documentKey` and `sessionId`, then inspect/probe that target. Require a responsive roundtrip; HTTP health alone is insufficient.
- Multiple Figma files can stay open with a FigtoBlox exporter in each. The registered session transport has one queue per panel, exact session replies and no shared dispatch broadcast. Prefer one panel per file; duplicate names/panels require an explicit session. Old plugin builds only support the legacy single-panel path and need reload.
- Use the returned canonical `documentKey` (file key or persistent local document ID), `sessionId`, verified `nodeId`, and explicit Studio `receiverId`. Names are compatibility aliases only when unambiguous. Sessions/receiver IDs change on reload; inspect current identities before sending. Match the intended Studio via place information/selection when several are open.
- Setup requests do not authorize redesigning existing files. For live tests, create an isolated named test frame and preserve source designs.

## Optional image uploads

For Roblox API key, .env or upload-access requests, follow [local image upload setup](references/image-uploads.md). Guide the owner through Creator Hub and private entry. Never request, read or echo the key. Check only the readiness Boolean. Keep setup, preview, upload and Studio delivery separate. The manual Send button may upload once configured.

## Preview and send

1. Call `figtoblox_preview` for the intended node. Review `stats`, warnings, font substitutions and image fallbacks. Preview leaves the canvas selection intact and does not upload images or import to Studio.
2. For requested Figma edits, use `figtoblox_execute_figma` with the exact documentKey and scoped IDs. Code accepts top-level await/return. Load actual fonts before editing text; do not close the plugin. After a timeout, inspect the affected IDs before retrying because execution might already have begun.
   For independent edits to several files, `figtoblox_execute_batch` takes up to eight document/session/code operations. Combine ordered edits for one file in one operation. Batch is not atomic: inspect every result, and do not repeat successful writes after another file failed. A busy document does not authorize interrupting its existing work.
3. Send via `figtoblox_send_to_roblox`. Use `uploadImages:true` only when the user requested image uploads; credentials stay in bridge-local `.env`. The default saves PNGs locally and leaves unmapped images blank with warnings. `figtoblox_send_blueprint` accepts prepared blueprints with mapped image IDs.
4. Retain `transferId`, `seq`, `rev` and import `code`. Poll `figtoblox_transfer_status` using the exact transferId and seq. `pending` means queued; `applied` means Studio acknowledged that revision; `failed` needs its error reviewed; `superseded` means a newer send replaced it. Do not resend just because acknowledgement is delayed.

## Responsive sizing and motion

- Pass `sizingMode:"scale"` or `"offset"` explicitly to preview/send. Scale uses the source artboard (or the frame itself) and preserves proportions; Offset keeps authored pixel coordinates and may overflow small screens. Neither mode promises responsive column reflow. Older blueprints without the field keep legacy placement.
- For Scale, pass `layoutPolicy:"fit"` (proportional enlarge/shrink), `"design"` (1:1 maximum; shrink only), or `"constraints"` (fluid root, Figma MIN/MAX/CENTER/STRETCH/SCALE, fixed pixel text/margins). Offset ignores the resize policy. Constraints intentionally emits mixed Scale/Offset UDims. Hug is dynamic in Offset/Constraints; proportional Fit/Design keeps the measured footprint with a warning. No invented breakpoints or mobile stacking.
- Read `figtoblox_motion_presets` for supported presets and defaults (12 in 1.2). Use `figtoblox_set_motions({documentKey,nodeId,motions})` to save declarative metadata; an empty list removes modern effects. Re-read the whole frame with `figtoblox_preview` before sending it. This operation returns a subtree and does not deliver it to Studio.
- Presets: buttonScale, buttonTilt, pop, pulse, modal, slide, float, spin, shine, drift, flow, beam. Button motion needs a button target; flow needs a linear gradient; drift needs image artwork. Position motion on a direct Auto Layout child needs an inner content frame. State transitions cannot repeat/reverse. Allowed easing: Linear/Quad/Sine/Cubic/Back/Spring, In/Out/InOut. Spring is a normalized damped curve, not momentum simulation. Max 8 motions/node, 128/UI, 8 beams/effect. Panel recipes preview/apply compatible button/pop/cascade metadata through the same runtime.
- Use the Figma **Motion** tab to select a target, edit parameters, Apply, Play/Pause/Reset, scrub time, simulate states, resize the preview and test reduced motion. Draft parameter changes remain local until Apply. **Load artwork** exports source PNGs once; playback never re-exports each frame.
- **Resource artwork** imports a user-selected PNG/JPG (max 10 MB), with source URL, creator and usage note. UI Resources opens its catalog; this is an artwork import workflow, not an official catalog API or arbitrary CSS/Lottie/script conversion. Preserve provenance; never execute resource scripts.
- The Roblox importer installs its own versioned `FigtoBloxMotion` LocalScript and bundled Runtime/Math/Trove modules. One RenderStepped clock per animated UI composes modern effects; modern metadata takes precedence over legacy decorative tags. Do not delete developer children or replace generated runtime with game economy logic.
- Gameplay can invoke the local `FTB_MotionControl` BindableEvent under the imported ScreenGui: `:Fire("Show"/"Hide"/"Hover"/"Press"/"Release", figmaNodeId)`. Use the event for exit transitions; assigning `Visible=true` while an exit is already keeping it true cannot emit a change signal. `FTB_ReducedMotion=true` disables decorative movement; the runtime also honors GuiService's preference.
- A panel preview is an approximation, especially fonts, clipping and gradients. Verify runtime controls, assets/moderation, lifecycle and reimport in Studio Play separately. Consult `docs/RESPONSIVE_MOTION_GUIDE.md` and `docs/RESPONSIVE_MOTION_VERIFICATION.md` for current evidence and limits.
- For animation feel/timing, read the installed [juice-animation skill](../juice-animation/SKILL.md), adapted from the user's Juice Rulebook. It guides feedback decisions without pretending unsupported sound/camera/haptic/spring features already exist in the exporter.

## Preserve UI and report evidence

- Polish 1.1 adds Prototype Overflow, inferred regular grids, native wrapping/flex, mixed RichText, layered artwork and separate content shadows. Read `docs/POLISH_GUIDE.md` for limits and validation. Simple masks retain native children; complex masks/blends may flatten controls into artwork and must report that downgrade. Re-export after changing a baked shadow's silhouette.
- Pass `importPolicy:"merge"|"keepBoth"|"replace"|"cancel"` on preview/send when needed. Replace means managed reconciliation with developer children preserved. Keep Both uses a separate identity. Synchronous import changes use an Undo recording; later asset retries/runtime effects are not part of that atomic operation.
- Figma Export ZIP is an offline handoff, not an upload. Studio Assets handles image mapping, gallery, assignment Undo and local history. Keep hash PNG names when using Asset Manager for automatic mapping. Verify actual image permissions/moderation after assignment.

- Preserve Figma node identity, instance names, developer scripts and unrelated children. The importer uses `FigmaNodeId` / `FW_Owned`; do not equate this with a three-way property merge or protection of every manually edited property.
- Reuse the existing exporter/schema/importer rather than adding a second converter. The connector's tests validate transport, schema and simulated Plugin API behavior; they do not establish full visual fidelity or Play behavior.
- `figtoblox_capture_figma` verifies source appearance. Verify imported hierarchy and screenshot through the available Roblox Studio MCP or manual Studio checks. Runtime buttons, bindings, animations, Undo and responsive behavior need separate checks when relevant.
- Keep bindings presentation-focused; authoritative economy, purchases and persistence use the game's existing server logic.
- Treat `docs/PROMPT_IMPROVE_AI_FIGMA_ROBLOX.md` as a TurtleRace design preset when that style is requested. Do not force Turtle Turbo Pop colours or jelly buttons onto unrelated projects.
- Report what was changed, the source node and target Studio, exact receipt state, tests actually run, and outstanding live/manual checks. Acknowledge image moderation and font/fallback warnings that affect the result.
