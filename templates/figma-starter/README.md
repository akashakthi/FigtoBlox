# FigtoBlox Design Kit · City Watch

Open **preview.html** locally and choose **Play from HUD** or **Try inventory**. This is a self-contained example. Nothing connects to a game, publishes assets or changes saved equipment.

## Create an editable Figma starter

1. Extract this entire folder. In Figma Desktop import a development plugin from the included manifest.json. From a source checkout first run `node templates/figma-starter/build.mjs` and use the manifest in `output/figtoblox-starter/`.
2. Open a new empty Figma Design file. Run **FigtoBlox Design Kit — Starter** and choose **Compact** for ten sections on one page or **Full** for ten pages. Use Compact if page limits apply. Creation is restricted to an empty file.
3. Review the cover, owner, date, status and version. Follow **Open the kit** to the contents. Use the text links to jump between frames in the editor. To play in Figma, select **HUD-01 / City Watch** or **INV-01 / Browse** under Prototype and use Present. A text link in the editor and an interaction in Present serve different purposes.
4. Replace the example answers in the editable text layers. Link the original brief in 00, record the source IDs in 01 and put approvals and their reasoning in 08. Keep the source of truth in your project. Use 01 for visual alternatives and 07 for the interactive example.
5. For a FigtoBlox preview, select **Equipment_panel** under 05. The static **Inventory_panel** under 08 is a separate layout study. Confirm the native item details, image crops, Equip and Close controls. The action model is on 07. The panel is a visual handoff. Implement inventory logic in the game.

## Navigate the file

| Topic | What to inspect |
|---|---|
| 🖼️ 00 - Cover & Overview | Cover, navigation, owner, status, brief, PRD and GDD |
| 🎨 01 - Moodboard & References | Art direction, references, attribution and alternative concepts |
| 🔀 02 - User Flow & IA | Feature map, information architecture, routes and recovery |
| 📐 03 - Wireframes & Safe Zones | Lo-Fi, device sketches, insets and orientation |
| 🎨 04 - Foundations | Color, typography, spacing, iconography, effects and motion |
| 🧩 05 - Components (UI Kit) | Components, states, live specimens, comparison and empty patterns |
| ✨ 06 - Hi-Fi UI Screens | 32 editable screen states plus Equipment on desktop, both phone orientations, tablet and console |
| ▶️ 07 - Interactive Prototype | Named starts, playable routes, overlays, interaction states, motion and usability tests |
| 📦 08 - Dev Handoff & Specs | Roblox export, asset library, bindings, developer notes, QA and changelog |
| 🧪 99 - Sandbox & Archive | Experiments and retired directions with reasons and replacement links |

Use the labels under the three studies to open their details. The ten Compact sections contain the same 114 boards and additional component examples as Full. The prototype is a landscape flow. The separate device drafts demonstrate composition and input requirements.

## Try the component library and device controls

Open **Atomic Design / Interactive buttons** on 05. The bottom row has six resettable click examples. The component set above it is organized by intent and state. For screen use, override the label and give each instance its own action.

Open **equipment.html** or choose **Test inputs** in the local preview. This independent browser exercise uses dummy stats and a scrollable inventory. It recognizes mouse, touch, keyboard and standard gamepad events. Press the arrows or D-pad to move, Enter or A to select, E or X to equip, and Escape or B to go back. Tap the locked bow, then close it. Scroll down, choose another item and cancel. Check focus and scroll before trying Reject → Retry → Accept. See [verification and decision notes](WORKFLOW.md).

## Try the example

Open Equipment, select the turquoise Reef Blade in slot 03 and compare both stats. Select the locked bow in slot 04, then return. Equip and choose **Reject** to simulate a failed response. Check that slot 03 remains selected. Retry, choose **Accept**, and tap the success overlay. The new stats should be 24 and 10. Close the panel using the yellow arrow. Test Weapons, Armor, Charms and All separately.

This is a guided scenario. The other tiles show density. The wallet is illustrative. The anime example combines a category rail with a fixed comparison panel. Concepts A, B and C remain available. See the [City Watch system](SYSTEM.md) for the component library, overlay behavior and export checks. Device drafts still need individual playtests.

## Check a duplicate

Duplicate the generated file to a clean workspace. Before editing, run **Check this copy** in the duplicate. Review the result and the developer console for details. Check the thumbnail, Contents → Brief → Flow → Browse, the named flow start, the main mark component and its instances, the local navigation color, the image crops and missing fonts. Run Present and both response branches. Check the library panel for missing or remote dependencies. Record file revision, result, reviewer and date in QA on 08. The checker expects the starter's original names and layer order.

The kit uses local images, a local mark and a documentation color variable. It requests Inter Regular and Bold. Oswald Bold is optional and falls back to Inter Bold. For a missing font, use Figma's font replacement dialog. If a team adds an external library later, enable the approved library in the destination workspace, swap affected instances and rebind styles and variables. Compare component states and Present again. A copied frame alone does not include every linked page.

The six original AI-generated PNGs are reference art for this internal example. The source screenshots and retired directions are excluded. Review before broader distribution. The plugin uses the [Figma Plugin API](https://developers.figma.com/docs/plugins/api/figma/) for thumbnail, local variables, navigation and prototype setup.

## Link the public example

After checking a separate public-safe copy, share view access as the owner intends. Test the design and Present links signed out. With the approved links, run the command below at the repository root. It updates the README only. It cannot grant access or publish the file.

```powershell
python scripts/link_figma_example.py "<design link>" --prototype "<prototype link>"
```

Maintainers can rebuild the internal ZIP with `python scripts/package_figma_starter.py`. For an optional browser smoke test, point FTB_NODE_MODULES to a directory containing Playwright and run `node templates/figma-starter/test-preview.cjs` with Edge available.
