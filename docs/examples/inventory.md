# 02 · Preview the Equipment inventory

**Goal** Keep a 24-item grid, the current selection and an Equip action editable. Complete [Settings](settings.md) first or follow the [connection runbook](../START_HERE.md).

1. In Figma Desktop, open the [Equipment panel](https://www.figma.com/design/pwcWKmg9GssDEukgneNX6M/DummyUI?node-id=3-13849) on page 05 in a working copy. Select `Equipment_panel`. **Check** for the 1440 × 754 frame with a yellow selection around Reef Blade. The full prototype screen includes other controls and gives different totals. If the file is unavailable, follow the [starter guide](../../templates/figma-starter/README.md) and compare structure instead of IDs or exact counts.
2. Run the exporter. Select Hybrid, Scale and Fit proportional. **Check** for `Equipment` as the exported root, `Items` as a ScrollingFrame, and `ItemCards` containing `Item01` through `Item24` as individual TextButtons. The screenshot shows the first and last card. Confirm Balance, Close, StatRows and Equip are outside the scroll area.
3. Expand Equip and inspect its Label. **Check** for a TextButton with an editable TextLabel. Check the comparison values in Figma. Attack changes from 18 to 24 and speed from 12 to 10. Keep the signs visible alongside color.
4. Open **Checks → Conversion Diagnostics** or paste the prompt below into the connected local AI. **Check** the reference returned 157 nodes, 27 images and three `CONTENT_SHADOW_IMAGE` warnings. Keep the shadow layers separate from foreground labels and refresh them after changing silhouettes. If the item grid becomes one bitmap, remove any image tag on its parent and preview again.

> Verify my current file, session and selection. Preview Equipment only in hybrid mode with scale sizing and fit layout. Count selectable cards, find the Equip label, list warnings and report any flattened controls. Keep uploads off and stop before sending.

![Equipment selection and preview tree with scroll container, cards and Equip label](../images/preview-inventory.png)

The [comparison view](preview.html#inventory) shows a Figma capture beside selected rows from the actual preview. No Studio import was performed.

## Check the flow and plan the handoff

5. Open the [interactive prototype](https://www.figma.com/design/pwcWKmg9GssDEukgneNX6M/DummyUI?node-id=3-11623) and present the Bag flow. Compare Reef Blade, try the locked item, reject an equip attempt, retry and close the result. **Check** that failed attempts preserve the old item and success updates the selection. These outcomes are simulated. The game needs its own validation and persistence.
6. For a read-only connection check, use `node mcp-server/probe.mjs` and repeat with `--verify --document "<documentKey>" --session "<sessionId>"`. Optionally add `--receiver "<receiverId>"` for one known test place. **Check** that the frame matches and sent and uploaded are false. Stop here for a preview-only review.
7. For a future authorized delivery, use the [manual JSON or live transfer steps](../START_HERE.md). Map approved image IDs manually or review [optional upload setup](../../skills/figtoblox/references/image-uploads.md). **Check** the [receipt for that exact transfer](../MCP_CONNECTOR.md#after-an-authorized-send) for live sync. In Studio separately inspect the hierarchy, test scrolling, focus, equip, retry and close in Play, then reimport into the same test target and check for duplicate controls. These checks remain open for the reference.
