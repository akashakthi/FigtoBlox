# Quality review in FigtoBlox 1.2

## Setup and source checks

Follow the [panel walkthrough](PHASE7.md) for connection diagnostics, sample creation, categorized checks and previewing changes. The Review tab includes a copyable developer handoff. Export ZIP also includes asset and binding reports when using the updated bridge.

## Bridge and delivery

Bridge ON is the saved connection preference for this file. The adjacent status becomes connected only after both service health and the exact document poll succeed. ON automatically retries failed registration. Reconnect immediately retries registration and saving. OFF retries an unconfirmed disconnect twice. See [startup and recovery](MCP_CONNECTOR.md#bridge-startup-and-recovery). A failed save remains visible separately from connection state. OFF prevents new polling/dispatch; work already sent may finish.

After Send, the revision shows **Menunggu Studio** until an exact transfer/sequence receipt arrives. Applied confirms importer acknowledgement, not correct appearance or Play interaction. Failed shows the import error. A missing receipt never becomes a success message; automatic checks stop after 40 attempts, and Reconnect resumes them.

Close/reopen the Figma development plugin after building. Restart Studio to load the copied `.rbxm` when convenient; reopening only its panel may retain the old importer. Do not interrupt an ongoing Play session solely to reload this plugin.

## Review tab

- **Export review:** counts native instances and image artwork, identifies source-layer decisions, and links back to source layers. Structure overrides retain their selected value. Editable text keeps native text; Bake PNG preserves decorative text artwork. Generated helper instances have no duplicate source override selector.
- **Responsive preflight:** estimates desktop, landscape and portrait geometry, small controls/text and collapsed stretch constraints. It does not measure glyphs, run Roblox layouts, create breakpoints or prove phone usability.
- **Review changes:** read-only comparison of the current source blueprint to the same document/root's last sent export in this bridge process. It reports additions, removals, property/class/parent/order changes, layout settings and motion. There are no uploads or Studio writes. Image asset mapping is not an artwork-render comparison. Manual Studio edits are not inspected; existing update policies can overwrite managed properties.
- **Compare real captures:** local PNG comparison with no upload or resize. Choose Figma and Roblox captures with identical viewport, crop, UI state and loaded assets. Magenta means a pixel exceeds the chosen channel tolerance. Different-sized captures are rejected. The panel caps inputs at 4 megapixels and 20 MB per file.

Warnings such as `FLATTENED_CONTROLS` identify interactive source children that become artwork. Keep those controls outside a baked group, or restructure the source before export. A font fallback and a successful import do not guarantee matching typography.

## Standalone capture comparison

```powershell
node scripts/compare-ui.mjs path/to/figma.png path/to/roblox.png output/ui-comparison 16 "390x844, default state"
```

Creates self-contained `index.html` with side-by-side images and an opacity overlay, `diff.png`, and `report.json` with dimensions, viewport label, tolerance and pixel metrics. Inputs are limited to 16 megapixels and 50 MB. A mismatch/error exits nonzero. Percentage difference is a diagnostic; antialiasing and fonts need human interpretation.

## Representative acceptance fixtures

Use isolated, named test frames and preserve the production UI:

| Fixture | Source checks | Roblox checks |
|---|---|---|
| Shop | Native prices/buttons plus decorative PNG; custom font fallback versus explicit Bake PNG | Loaded artwork, click/press/hover, long item name, price grows from 9 to 1,000,000 |
| Inventory | Grid/wrap, clipped scroll, one transparent card with layered fill/shadow | Add/remove a row, scroll extent, selection hit area, reimport with developer LocalScript |
| Quest | Mixed text sizes, multiline title, rounded mask, two scroll areas | Text wrapping/baseline, scrolling, Show/Hide interrupted mid-transition |
| HUD | Anchors and viewport edges, repeated counter updates | 1920×1080, 844×390 and 390×844; readable values; mouse/touch/gamepad focus |

Record the source node/document, viewport/crop, active sizing policy, exporter/importer version and transfer receipt alongside both captures. Exporting the same PNG twice is only a tool test, not Figma-to-Roblox fidelity evidence. Physical-device and busy-server performance acceptance remain separate.
