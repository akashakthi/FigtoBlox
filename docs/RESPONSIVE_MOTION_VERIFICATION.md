# Responsive layout, motion, library and skills verification

18 October 2026. This report separates static/browser tests, real Studio engine tests and outstanding device/visual checks. No commit or push was performed.

## Implemented

Scale/Offset is explicit in exporter UI, blueprint and MCP. Scale supports Fit, Design 1:1/shrink-only and Figma constraints. One shared layout contract maps constraints into mixed UDims. Scroll canvas and padded native lists use the engine's actual coordinate bases. Older blueprints retain legacy placement.

Nine declarative motion presets share normalization/easing/timing between panel preview and Roblox. The importer installs versioned Runtime/Math/Trove modules and one RenderStepped clock per animated UI. Modern metadata supersedes overlapping legacy decorative effects. Preview playback uses cached artwork instead of exporting each frame. Read [the guide](RESPONSIVE_MOTION_GUIDE.md) for supported values and limits.

## Automated and browser evidence

| Test | Result |
|---|---|
| `npm --prefix mcp-server test` | 25 tests passed: bridge routing/receipts, multi-file sessions/batch, schema and semantic validation, isolated scroll artwork export, constraints and native layout coverage. Pretest builds code and UI. |
| `scripts/test_install_mcp.py` | 2 tests passed: unrelated Codex/Hermes config preserved, repeat install idempotent. |
| `scripts/test-motion-preview.cjs` | Built panel passed modal scrub/reset, hover, pause, reduced motion, portrait Scale/Offset, Design cap and MAX constraint checks. |
| Skill quick validation | `figtoblox`, `juice-animation`, `game-ui-ux` passed. Installed copies exist in Codex and Hermes. |
| `scripts/test-resource-library.cjs` | All 977 downloaded files' sizes/SHA-256 checked; offline gallery search, audio handling, local Effects entries and first image decode passed. |

## Studio engine and Play evidence

Verified Studio: TesUIPlugin, place 112438758014341. Full Studio restart loaded the new importer; merely reopening a plugin panel had retained an older module. Receiver IDs are session identities, not permanent configuration.

- `scripts/test-sizing-studio.luau` loaded actual production geometry functions. Six viewport sizes × Scale/Offset measured maximum error 0.0000152587890625 px. Scroll canvas/children, Design caps, five axis constraint rules and padded list placement passed. Engine probes established that CanvasSize.Scale resolves against the parent, scroll children against canvas, and native list padding against padded content.
- 45 easing samples compared with TweenService: maximum error 2.830749e-8.
- `scripts/test-motion-runtime.luau` ran actual exported modules in Play. All 19 checks passed: one clock, modal, float/spin/flow/drift, bounded beams, hover/press/release, hide/show, overlay fade, reduced position/rotation/overlay, and destruction cleanup of clock/overlay/control.
- Motion fixture `FigtoBlox_Motion_Test` (`3:2`): 20 nodes, nine motions, one PNG, no warnings. Live sequences 11–14 applied across Design, Offset and constraints, ending at Design rev 8. Root, button and custom LocalScript identities survived the switches. The 640×360 Design cap and 1141×674 fluid constraints were observed. This is identity preservation, not a general three-way property merge.
- Open Cloud upload, cache reuse and Decal→Image resolution worked. Drift artwork `rbxassetid://110920201506266` was loaded and animated in Play.

Motion transfer: `lt_b9d3263fd016927f84a6fbddbc689b9da70dde014d667b70`, final seq 14, rev 8. Local ledger: ignored `bridge-local/data/motion-live-ledger.json`.

## Achievement reference integration (initial checkpoint)

See [fixture/readme and prototype](../fixtures/achievement/README.md). Source 1920×1080, Scale+Design: exported 54 nodes, 20 images, ten button motions, no warnings. Native controls and scrolling sit over reference artwork. The first Claim/claimed path and scroll to extra rows were exercised in Figma Present before Roblox delivery.

Transfer `lt_7e3806044b7c3de4569341b860366bd930fdf63ef75e59a5`, seq 15, rev 1, code `ACHIEVE`: **applied**. In the 1141×674 Studio viewport, the imported root measured 1141×641.8125, proportional shrink from 1920×1080. A Play mouse click changed Claim to Claimed and showed a prototype-only notice. A scoped LocalScript implements this fixture's local interactions; native Figma reactions are not a general exporter feature.

At the last screenshot, 17/20 ImageLabels were loaded; one visible row image returned HTTP 502 and two offscreen rows sharing another image were unloaded. This is an asset fetch issue; moderation was not established as its cause. Studio MCP topology subsequently timed out. Roblox scroll/reset/reduced-motion checks and bounded retry of those assets remain pending; do not infer success from Figma's prototype or ACK. Saved screenshots and JSON evidence remain under ignored `bridge-local/data/`.

## Editable remake and generated artwork (current fixture)

At the user's correction, the screenshot-crop fixture was superseded by `Achievement_Native_Test`, Figma node `10:346`. Text, panels, content rows, two scrolling areas and buttons were recreated from scratch. The first primitive-only ornament draft was rejected; it is archived. Four new image-generation outputs provide the medal, nine-icon atlas, book frame and atmospheric background as separate decorative asset layers. No screenshot crops are used in the current fixture. This is native functional UI with generated decoration, not an entirely vector-native art pack or a flattened screen.

Both independent Claim interactive components changed to Claimed in actual Figma Present. Right scroll-to and left wheel scrolling both reached their extra rows, while the surrounding frame stayed fixed. Screenshots: `achievement-generated-prototype-default.png`, `achievement-generated-prototype-claimed.png`, `achievement-generated-prototype-scroll.png` under ignored `bridge-local/data/`.

Live export revealed that ancestor scroll clipping also clipped Figma's PNG output for offscreen artwork. Export now uses a temporary page-level clone and removes it in finally. A regression checks isolation and cleanup on success/failure. Real re-export made all eight medals share one complete asset and all eight primogems another, including rows below the viewport. The final build exports **151 nodes, 28 decorative images, 12 motions and no warnings**. Left-aligned and count/date labels use measured tight text widths; three explicitly wrapped category titles use separate native line labels so engine line metrics cannot hide their second line.

Canonical transfer: `lt_9b99363d23642b5e7b1b2f4230c9b49ae61d537f8fd749a6`, code `NATIVE`, **seq 1792335768478, rev 4, applied**. Canonical root and demo LocalScript identities survived subsequent reimports through rev 4; all 28 images were cache hits in the final send. The initial name-fallback import became a separate disabled archived ScreenGui when document UUID support was added; identity preservation applies to subsequent canonical reimports, not that one-time migration. Current ledger/receipt: `achievement-native-ledger.json`.

`scripts/test-achievement-runtime.luau` passed **12 checks in actual client Play**: two Claims via mouse input, mouse ScrollNext to the bottom, reset, reduced-motion instant scroll, repeated scroll clamp, sidebar programmatic scroll, thumb anchor alignment, all 28 ImageLabels loaded, one motion clock, three native second lines, idempotent Claim and final reset. A separate real mouse click on Back reset the claims and scroll. The sidebar engine test changed CanvasPosition; it is not a claim of mouse-wheel, gamepad or physical touch testing in Roblox. Both left wheel and right scroll-to were exercised in Figma Present.

Measured Play viewport 1141×674, root 1141×641.8125: exact proportional shrink from 1920×1080. The fixture's thumb adapter accounts for imported AnchorPoint rather than treating Position as its top edge. Local evidence: `achievement-runtime-evidence.json`, `achievement-generated-roblox-default.png`, `achievement-generated-roblox-claimed.png`, `achievement-generated-roblox-scroll.png`, and `achievement-generated-final.png`. Final ScreenGui is also saved as [AchievementPrototype.rbxm](../fixtures/achievement/AchievementPrototype.rbxm). Studio was left in Edit after testing; bridge stays running.

## Multiple Figma documents

[Multi-file guide and evidence](MULTIFILE_FIGMA.md): registered document/session routing, exact-session replies and concurrent independent batch edits passed actual readback in Learn Roblox To Figma and Learn UI Last Roblox. MCP exposes 12 tools. Each intended file must run the exporter; batch is not atomic. Names can be ambiguous and sessions change on reload.

## Private resource library and adapted skills

UI Resources snapshot: 1134 catalog records, 977 unique explicit public download URLs, all 977 saved locally (377078391 bytes). Metadata-only website/plugin/tutorial references remain links. [Offline gallery](../library/ui-resources/index.html), [manifest/provenance/usage](../library/ui-resources/README.md). Per-resource permissions still apply; private GitHub storage is not a redistribution license.

Three skills are installed in Codex and Hermes: `figtoblox` (conversion/delivery), `juice-animation` (user rulebook adaptation), and `game-ui-ux` (Figma-first game UI). Selected UI UX Pro Max and taste-skill source text is pinned with MIT notices under `third_party/design-skills/`; upstream datasets/CLI are not installed. [Sources and adaptation decisions](../skills/game-ui-ux/references/sources.md).

## Limits still open

- No every-pixel parity claim: fonts, masks, multi-fill, complex Auto Layout, artwork fetch and clipping need representative QA.
- Scale preserves geometry, not automatic breakpoint reflow. Fluid constraints are a separate contract with fixed pixel typography/margins.
- Actual motion removal/re-add through live reimport is not yet tested; destruction cleanup and cross-policy identity are tested.
- No physical phone, gamepad navigation, multiplayer, full-server performance, exhaustive Undo, SurfaceGui or BillboardGui acceptance.
- The current achievement fixture uses generated decorative artwork over native functional layers; its claims are local demo feedback with no economy or persistence. The screenshot-crop fixture is historical.
- Hermes configuration and copied skills are validated locally; a fresh Hermes conversation has not independently run the whole live workflow.

The local bridge stays running. Temporary source servers used for validation should be stopped when engine testing is complete; reproducible scripts remain in the repository.
