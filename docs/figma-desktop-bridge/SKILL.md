---
name: figma-desktop-bridge
description: "Read and edit native Figma Design layers through the local figma-console MCP and Figma Desktop Bridge. Use for direct canvas edits, components, tokens, assets, responsive frames and prototype scroll wiring. Complements Figma Plugin API skills; does not implement designs into Roblox or other runtime code."
---

# Figma Desktop Bridge

Use the connected local bridge for editable Figma deliverables without mouse automation. Work only on the file and scope authorized by the user. A request to document/setup the bridge does not authorize demo canvas mutations.

## Connect and identify

1. Discover the current client's tools matching `figma_get_status`, `figma_list_open_files`, `figma_navigate`, `figma_search_components`, `figma_execute` and `figma_capture_screenshot`. The namespace depends on the client; do not invent a missing tool or assume the official Figma connector is the same server.
2. Call `figma_get_status({probe:true})` and `figma_list_open_files({})`. Require a responsive roundtrip and the intended file key/name before edits. A plugin screenshot or Connected badge alone is insufficient evidence.
3. Supply `fileKey` on `figma_execute`; pin the destination with `figma_navigate({url,lock:true})` when using tools without a fileKey parameter or when multiple files are connected. Recheck the target after reconnection. This navigation switches a connected target; it does not launch Figma or run the plugin.
4. If offline, ask for the concrete human step: open the destination in Figma Desktop, run Plugins → Development → Figma Desktop Bridge, leave its panel open. Use `get_status`'s pluginPath for manifest setup. Continue independent preparation and probe after the user reconnects. Do not launch duplicate MCP servers or kill other clients' processes to resolve a connection routinely.

For setup on Windows, client config examples and version/port troubleshooting, read [usage.md](references/usage.md).

## Inspect before editing

- Read relevant official Figma API/workflow skills when available: `figma-use`, plus `figma-generate-design` for composed screens or `figma-generate-library` for components. Use their API typings for unfamiliar properties. This skill adds local bridge operations, not a replacement API.
- Search local components at session start. Inspect the requested frame and reuse its libraries, variables, styles and existing artwork. Read source when matching a running product. Capture the target before visual changes.
- Select the page with `await figma.setCurrentPageAsync(page)` in each script; page state may reset between calls. Use async ID lookups. IDs in old handoffs are discovery hints: verify the live node, name, type and parent before mutation.
- Avoid full-document dumps. Return scoped IDs, component properties, bounds and counts. Read `componentPropertyDefinitions` on the component set, or a standalone component, rather than on a variant child.

## Edit and retain evidence

- Run mutations sequentially. `figma_execute` takes plain JS with top-level `await` and `return`; do not wrap an async IIFE, close the plugin, or use `figma.notify`. It has a maximum timeout of30000ms in the verified local server.
- Use native text, Auto Layout, components and vectors for UI geometry; raster assets are separate image fills. Put new work inside a named Section away from existing content. Preserve existing references and unrelated designs.
- Reuse semantic tokens and styles. Before any text/font operation, await the node's actual fonts from `getStyledTextSegments(['fontName'])`. For a new text style, verify the family/style with `listAvailableFontsAsync` if unknown.
- Override instance text and artwork through `instance.setProperties`, using the actual property keys including any suffix. After cloning components, explicitly recreate and bind TEXT/INSTANCE_SWAP properties on the new owner. In the verified local API, cloning alone lost those definitions. Read back both the property value and rendered content.
- `resize` is not `rescale`. Fixed child constraints can leave a small card floating within a widened instance. Set appropriate constraints/layout in the master. A rescaled nested badge can retain scaled text despite a fontSize write; inspect effective sizes and correct the instance scale before resizing its box.
- Return all created/mutated IDs and explicitly removed roots. Save the result ledger locally. Check nested `success`, `error` and `resultAnalysis.warning`, not just MCP transport success.

## Validate and finish

- Screenshot after a coherent composition, fix demonstrated issues, and capture the changed result once. Inspect long names, clipping, close buttons, disabled/pending states, text size and primary hit areas. Avoid repeated unchanged screenshots or broad unrelated tests.
- Responsive screens need real layout/reflow, not uniform shrinking. A clipped scroll viewport is expected: its content must extend beyond its fixed height and overflowDirection must match the intended axis. Wire tabs with `SCROLL_TO` if the source uses jump anchors. Test interaction in Present when available; editor screenshots only verify the initial viewport. See usage.md for native scroll examples and limits.
- Report actual file/frame links, modifications, validation and unresolved limits. Figma layout/prototype checks do not certify Roblox/runtime/device behaviour. Do not claim purchase/backend behaviour from a mockup.

## Recovery

- A timeout may occur after a successful write. Read the exact target and returned IDs before retrying; never rerun the generator blindly. Remove only verified partial work created for the current operation. After a disconnect or unexpected rollback, re-probe and re-read the live canvas before continuing from a ledger.
- An image of a child under a clipping ancestor may export blank or truncated. Temporarily clone the needed content into a named QA container, capture it, then remove that exact temporary container.
- Reuse imageHash or existing preview components before uploading. If image-fill upload times out, a verified fallback is `figma.createImage(figma.base64Decode(base64))` in `figma_execute`, followed by an IMAGE fill. Validate byte/base64 lengths before sending: shell tool output can truncate large payloads. Never print asset base64 to the conversation. Read the asset section in usage.md for chunked transport.

## TurtleRace context, when applicable

The current documented destination is `gkT5hX8kXC0C0XgQ3p0x5G` (Turtle Race Design); confirm it live. In `D:/Axentive/Tools/TurtleRace`, read `AGENTS.md`, `design system.md` and `docs/design-system/FIGMA-MCP-GUIDE.md`. For continuation use the latest `artifacts/figma-handoff/STATUS.md`, `TOONY-HUD.md`, `STORE-POLISH.md` and final ledgers. Scoped HUD/Store polish is complete; the older full screen-system task remains partial. Do not rerun old generators merely because a handoff script exists.

The user's visual direction is vivid toony colour with readable light/dark contrast, original images and clean spacing. Avoid decorative line art for missing illustrations. Reuse authorized TurboIcons/TurboArt and game renders; generate only genuinely missing raster assets using the available image-generation skill/tool. Runtime recommendations use Frame modal roots, preserve gameplay data/mechanics, and follow the source's screen architecture.
