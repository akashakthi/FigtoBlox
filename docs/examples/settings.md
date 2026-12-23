# 01 · Preview Settings without an API key

**Goal** Find a real button and its editable label in the export tree. Figma Desktop and the exporter are enough. No Studio place, cloud account or upload is required.

1. Follow [Start here](../START_HERE.md) to build and import `figma-plugin/manifest.json`. Open a working copy of [Preferences 1 in DummyUI](https://www.figma.com/design/pwcWKmg9GssDEukgneNX6M/DummyUI?node-id=9-877) where you can run plugins. **Check** that the Settings dialog includes Music, Graphics, Reduced motion and Done. If you lack access, build the small exercise below.
2. Run **FigtoBlox — Roblox UI Bridge**. Select the whole `Hi-Fi / SET-01 / Preferences 1` frame. **Check** the target reads 1920 × 890. A small selection usually means you picked a nested layer.
3. Choose Editable, Scale and Fit proportional. Open **Tree** (Structure Tree). **Check** for a Frame containing Music as a TextLabel, Done as a TextButton with a Label child, and Dismiss as a separate TextButton. Expand the children or inspect Copy JSON locally. The right column below shows selected branches only.
4. Open **Checks → Conversion Diagnostics**. **Check** the reference returned 140 nodes, 46 images and 28 warnings. Eighteen concern measured Hug sizes, eight concern shadow images, one concerns a gradient and one concerns blur. These images are export layers. Previewing them makes no network upload. Recheck dynamic text at smaller widths and keep artwork separate from interactive parents.
5. If using [local MCP](../MCP_CONNECTOR.md), enable Bridge and paste the prompt below. **Check** the frame name and button classes against the tree. Stop here. Reaching the button in a preview does not implement its game behavior.

> List Figma sessions and probe the one I selected. Inspect the selection. Preview only that frame using figtoblox_preview with mode editable, sizingMode scale and layoutPolicy fit. Show the Done label, close control and warning groups. Do not edit, upload or send.

![Settings selection and native controls in the read-only preview](../images/preview-settings.png)

The [comparison view](preview.html#settings) pairs a Figma capture with selected rows from the returned blueprint. The terminal `--verify` command uses Hybrid, so its totals can differ.

## Small exercise without artwork

Create a 640 × 440 frame named `Settings_panel`. Use a flat fill, a text layer named `Music` and two child frames named `On_button` and `Done_button`. Put one text layer called `Label` inside each button. Add `Close_button_close` with a text ×. Skip bitmap fills, effects and image tags. Repeat steps 2–3 with this smaller selection. Look for three independent buttons and editable text. If everything becomes a single image, check the export mode and remove any bake tag from the parent. The screenshot counts apply only to the full reference.

Next, [preview Inventory](inventory.md).
