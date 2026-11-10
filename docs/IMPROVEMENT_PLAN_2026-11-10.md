# FigtoBlox reliability, fidelity and motion improvements

Date: 10 November 2026. Scope authorized: write this plan and implement the improvements discussed in this chat. Existing unrelated edits must be preserved.

## Outcomes

1. Bridge ON expresses user intent; Connected is shown only after a successful document roundtrip. Settings acknowledgements, retry, timeout and rapid ON/OFF must not leave stale status or execute queued work while OFF.
2. Selection previews must discard stale asynchronous results and retain the selected export mode. Export diagnostics explain native versus image tradeoffs and identify controls lost to flattening.
3. The supported motion path gains expressive, interruptible interaction/entrance motion with matching browser and Roblox math. Add useful presets/recipes through the existing schema, preview and importer rather than installing a second competing runtime. Audit the separate WispMotion library before integrating any of it.
4. Supply a visual comparison workflow that accepts real Figma/Roblox captures, highlights differences, and records viewport/context. Do not present a panel approximation as a Roblox screenshot.
5. Improve responsive preview checks and reimport visibility. Identify additions/removals/changes before applying; preserve existing import policies and developer children. Do not claim three-way conflict resolution where no baseline exists.
6. Rebuild deliverables and run exporter/schema/transport, browser interaction and available Luau checks. Verify connected apps if available; clearly retain pending live/device checks when they cannot be exercised.

## Implementation checklist

- [x] Bridge states, persistence acknowledgement, reconnect, rapid-toggle regression.
- [x] Ordered selection previews, mode persistence, failure handling.
- [x] Explain export appearance/editability decisions in the panel.
- [x] Motion schema + shared math + Roblox runtime + preview + accessible editor/recipes.
- [x] Responsive preflight and change preview before reimport.
- [x] Reproducible screenshot comparison tool and representative fixture guidance.
- [x] Build, automated validation, verification notes and README addition.

## Acceptance

- Failed service/session/settings requests remain visible, with a recoverable retry; OFF cannot be undone by late responses.
- Rapid selection A→B never shows A after B completes; mode remains consistent when selecting another frame.
- Motion remains interruptible on rapid Hover/Press/Release and Show/Hide; reduced motion resolves immediately; effect removal cleans owned objects/connections.
- Existing nine presets and legacy blueprints remain accepted. New features travel through validation, export and import together.
- Diff and fidelity diagnostics never imply a real Studio render or protection of manually edited properties without evidence.
- Comparison artifacts report image size mismatch, threshold and measured differences; desktop checks are not physical phone/gamepad acceptance.

## Baseline findings and constraints

- Existing panel toggle tests pass against simulated HTTP; the intermittent real-Figma report is not yet reproduced.
- Local MCP bridge was unavailable during the initial audit. No user designs or live UI have been modified.
- Standard motion schema/editor supports nine presets and Linear/Quad/Sine. WispMotion exists separately; its README alone is not proof of production readiness or integration.
- Existing docs already describe Auto Layout/grid/wrap, Hug, RichText, artwork, policies and transactions. Improve these paths instead of rebuilding their foundations.

## Verification log

### Implemented

- Connection status requires a successful exact-document poll, not just health. Registration errors/timeouts, save acknowledgements/failures, retry and stale export generations are handled. OFF/ON cannot restore an old export callback.
- Latest selection preview wins. Slow initialization cannot reset a newer export mode/layout; storage errors leave the panel usable. Stale motion artwork cannot replace a newly selected scene. Source overrides display their saved value.
- Added source decision metadata, editable-text override, generated-helper handling and `FLATTENED_CONTROLS` diagnostics.
- Fixed layered CanvasGroup appearance: fills, foreground and baked background/shadow use the group's opacity once through the visual carrier.
- Added `pop`, `pulse`, `buttonTilt` and Cubic/Back/Spring easing, plus button/panel/cascade recipes. Spring is a normalized easing curve. Recipe writes roll back after a partial failure. Interruption preserves current pose; ancestor reopening restarts entrances; idle motion is not restarted by hover.
- Reviewed separate WispMotion LayoutSlot/Entrances code. Its delayed Cascade callbacks and wrapper lifecycle are not suitable for blindly installing alongside this runtime. This change extends the existing shared contract and single-clock runtime instead.
- Review tab includes native/artwork decisions, responsive geometry estimates, read-only source diffs and local capture heatmaps. Standalone CLI creates HTML with side-by-side/overlay images, PNG heatmap and JSON metrics.
- Send shows pending until the exact Studio receipt becomes applied/failed/superseded. A queued blueprint is not described as already imported.

### Observed validation — 10 November 2026

| Check | Result |
|---|---|
| `node --test mcp-server/test/*.test.mjs` | **51/51 pass**: transport/routing, settings, preview races, exporter/fidelity, recipes/rollback, schema, read-only review and pixel math. |
| `scripts/test-figma-bridge-toggle.cjs` | Pass on actual built panel with simulated HTTP: registration/poll failure, persistence ACK/error, rapid toggles, reconnect, stale replies/exports and OFF dispatch. |
| `scripts/test-motion-preview.cjs` | Pass on actual built panel: legacy playback, pop overshoot, recipe scale/tilt, reduced motion, viewport policies and clearing selection. |
| `scripts/test-export-review.cjs` | Pass on actual built panel: decisions/overrides, portrait risks, source diff, capture comparison/size rejection and receipt display. HTTP/receipt data is simulated. |
| `scripts/test-capture-comparison.cjs` | Pass: CLI emits self-contained HTML/overlay, heatmap and JSON; rejects size mismatch. Synthetic inputs, not game fidelity evidence. |
| Roblox engine, isolated Edit simulation | **14 checks pass** using production Runtime/Math/Trove on unparented temporary instances and an injected clock. Checks include interruption, ancestor reopen, reduced motion and cleanup. Temporary instances destroyed. No place content or Play session changed. |
| Browser ↔ Luau math / importer validation | **144 easing samples + 60 preset/time samples**, max difference **0**; four runtime/installer modules compiled and generated motion specs accepted by production installer validation. |
| Figma build / Rojo package | Both succeeded. Latest `dist/FigtoBlox.rbxm` copied to the local Roblox Plugins folder; SHA-256 matches the installed copy. |
| Local bridge | Running in managed terminal session. Health reports **1.2.0**, `exportReview:true`, `documentConnection:true`. Background launch was rejected by automatic review; direct managed-terminal launch succeeded. |

Engine evidence: ignored `bridge-local/data/reliability-motion-engine-2026-11-10.json`. Browser screenshots: ignored `bridge-local/data/figma-bridge-toggle.png` and `export-review-panel.png`. Usage and representative fixtures: [QUALITY_REVIEW_GUIDE.md](QUALITY_REVIEW_GUIDE.md).

### Remaining live acceptance and limits

- No Figma exporter sessions were online after starting the bridge (`documents:[]`). Fresh real-Figma reproduction of the reported intermittent toggle and a complete Figma→Studio visual comparison remain unverified.
- Reload the Figma development plugin to load rebuilt assets. Restart Studio when its ongoing work/Play sessions are finished to load the newly installed binary; no Studio session was interrupted.
- Source diff compares with the last sent blueprint in this bridge process. It does not detect or merge manual Studio property edits, compare artwork pixels or guarantee a successful import. Existing policies and developer-child preservation are unchanged.
- Responsive preflight is an estimate. Real phone/gamepad/touch, long-text/dynamic-content acceptance, real RenderStepped performance and long-running reimport/removal remain separate checks.
- Composite artwork holders can leave a companion shadow outside a source node's motion. Review those designs in Play; this change does not promise complete renderer or Framewisp parity.
- Existing unrelated documentation, installer and skill-authoring edits were preserved. No commit, push or publish was performed.
