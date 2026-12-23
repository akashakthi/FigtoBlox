# FigtoBlox panel guide

![Setup, proposed rename in Checks and developer handoff in Review](images/phase7-panel.png)

*Offline render of the built panel at 420 × 640 per tab. The selection and connection state are simulated.*

## First connection

1. Follow [Start here](START_HERE.md) and open a spare editable file in Figma Desktop. After upgrading, reopen the development plugin from the rebuilt manifest. Restart the bridge from this checkout when no transfer is in progress. Reload the new Studio importer separately if using Studio. Older builds may show unknown versions or omit reports from ZIP files.
2. Open **Setup**. Turn Bridge on. Look for **Online** and **Registered**, then match the file name and session suffix. If two files have the same name, compare the full session and document pair in the [connection probe](MCP_CONNECTOR.md#check-a-connection). A successful poll checks registration. The AI roundtrip records the last acknowledged request from this panel, including failed operations. It can be empty even when the exporter is connected.
3. Ask the connected local AI to inspect the current frame with uploads off. Confirm the roundtrip time advances. Without AI, proceed to the starter and inspect the local preview manually.
4. For an optional Studio check, match the place ID and receiver suffix with the intended test place. Place 0 can indicate an unpublished place. Ready requires an active receiver polling with Live Sync and Auto-Sync. The last receipt belongs to the last tracked transfer from this open panel. Pending is still waiting. Applied confirms importer acknowledgement only.

| What you see | Recovery |
|---|---|
| Off or unavailable | Check the listener before starting another bridge. Use **Turn Bridge on** or **Reconnect**. The manual route still works. |
| Unknown dependencies | Verify the bridge was restarted from the updated checkout. Run [setup doctor](clients/README.md#install-a-local-profile) and check Node 20+ and locked packages. Package presence alone cannot prove client registration. |
| Waiting or unverified session | Keep the file and exporter visible. Reconnect and list documents again. Reopening creates a new session. |
| No Studio receiver | Check the importer, Edit mode, HTTP access and sync switches. Continue Figma-only work without sending. |
| Missing receipt | Check the exact transfer and sequence before retrying. See [recovery](MCP_CONNECTOR.md#after-an-authorized-send). |

Use **Copy redacted report** for support. It omits file names, paths, place and session IDs, creator settings and raw errors. The handoff report contains design names and mappings. Review it separately before sharing.

## First project and deliberate warning

1. Under **Setup → Start a project**, choose Settings or Inventory. The default uses the current page. Cover, a single dedicated page and three device frames are optional. Device frames show safe-area specimens for touch, mouse and keyboard, and gamepad. They do not adapt the sample automatically.
2. Click **Preview setup**. Check the destination and the list of additions. Nothing has been added yet. Click **Apply** once. The sample, foundation specimens and primary component are editable. Repeat preview on the same destination. Expect **Keep** for generated items, even after renaming. Unmarked name collisions stop setup. Keep your existing work and choose another destination.
3. In this disposable example, rename a row to `Frame 1`. Select the whole sample and open **Checks → Recheck selection → Design suggestions**. Find **GENERIC_NAME**, type a meaningful name such as `Music row`, then click **Preview rename**. The original should still be present. Cancel once, preview again, then apply. Verify only that row changed, rerun Checks and try Figma Undo.
4. **Show layer** changes the Figma selection. Select the sample root again before reviewing the whole export. A changed selection or conflicting source edit can invalidate a pending fix. Recheck before applying.

**How to read the checks.** Measured issues cover specific source conditions such as missing targets, duplicate sibling names or geometry outside clipping bounds. Suggestions include a four-unit spacing heuristic, local paints, a 44-unit touch target and contrast estimates for solid fills. Check intentional exceptions at the actual device scale. Component checks can flag unresolved masters or frames that retain instance provenance. An arbitrary detached frame may be indistinguishable from an ordinary frame. Font fallback and estimated contrast still need visual inspection.

## Review and handoff

- **Tree** lets you preview export overrides. **Checks** offers a preview for scroll bounds and restoring excluded layers. Read the expected class, geometry and warnings before applying. Scroll fixes store an export window without resizing the authored layer.
- **Review** lists artwork, expected classes and effects. Compare changes against the previous send to see property keys. Keep controls outside baked containers. See [quality review](QUALITY_REVIEW_GUIDE.md) for responsive estimates and real capture comparison.
- **Developer handoff** works with a local selection. Copy its preview report or use **Export ZIP** with the updated bridge. Inspect `HANDOFF.txt`, `handoff.json`, `images-manifest.json`, `blueprint.json` and any PNGs. Check missing assets before import. Map approved image IDs and assign gameplay bindings in the game.
- The selected reimport policy affects existing managed UI. Back up the target, compare matching states in Figma and Studio and test interactions and reimport in a test place only when authorized.

## Phase 7 verification

**Scope** Local build, test fixtures and offline interface checks. No production file or Studio changes.

**Automated run · 23 December 2026.** The isolated worktree check passed 18 starter tests, 18 Python tests and 68 Node tests, including a local bridge with simulated clients. It checked 309 file links in 59 Markdown files and matched the rebuilt exporter and importer. The built exporter corrected a deliberate warning in a simulated Plugin API. The panel was rendered offline in Chrome. A Windows directory lock interrupted one validation attempt. The validator now copies the temporary dependencies when a rename is blocked.

**Implementation checklist**

**Live verification** The updated builds have not been loaded into a live editor for this pass.

- [x] P7.1 — Setup shows runtime packages, bridge, session, last poll and acknowledged AI request, Studio place and importer, and panel receipt separately. Same-name, stale-session, unavailable receiver and redaction fixtures passed. Both plugins built.
- [x] P7.2 — Settings and Inventory share a primary component. Preview, stale options, repeat setup, preserved edits, optional cover, starter page and device frames passed in a simulated Plugin API.
- [x] P7.3 — Checks separates observed issues and suggestions. Fixtures cover names, tags, states, missing component links, marked detached frames, fonts, color, contrast, spacing, clipped labels, scroll bounds, irregular cells and controls inside artwork. No source writes.
- [x] P7.4 — Review links warnings, expected classes and artwork to layers. Changes list exact property keys. Tree overrides, scroll fixes and renames now have previews and stale-selection guards. Fix and review suites passed with a simulated Undo boundary.
- [x] P7.5 — Panel preview and ZIP reports cover hierarchy, assets, bindings, source owners, generated files, reimport and screenshot comparison. Offline ZIP, missing PNG and policy tests passed.

- [ ] Live exit check with a teammate on a spare Figma file. Record the app versions, time to first connection, warning fixed and remaining blockers.
