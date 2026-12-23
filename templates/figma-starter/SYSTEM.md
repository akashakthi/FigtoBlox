# City Watch · Equipment UI

Open **05 Components (UI Kit)** to change the library. Inspect **Patterns** on the same page to see what those changes do to a full inventory, empty results and a confirmation dialog. Use **07 Interactive Prototype** for the playable routes. The device drafts, prototype and original reference panel on 08 are separate examples. The patterns on 05 demonstrate the full export system. The device designs and playable screens reuse the action, illustration and panel masters.

## Try one change in a copy

1. Open local variables and select **City Watch**. Change `gold/500` temporarily. Inspect `action/primary` → `button/face`, the rule above the item details and the Equip instance. Restore the original gold.
2. Edit the Button/Primary master's **LowerEdge** opacity. Check the normal **Equip_button** instance and the full pattern, then undo. Use **Label** on an instance to change just that action.
3. Run **Check this copy** before changing the example content. The checker expects the original screen names, component relationships and sample data. The generated kit carries shared identifiers so the starter plugin can recognize copies created through the bridge.

## Why these values

| Source | Decision | Test |
|---|---|---|
| Measured in the Equipment draft | 1920 × 890, 245 px category rail, six columns of 144 px tiles on a 165 px pitch. The item atlas has six columns and four rows. | Preserve slot order and keep the name next to the preview. |
| Normalized for reusable patterns | A 4 px rhythm, 12 px grid gap, 16 px outer padding, 2 px strokes and a 3 px button radius. Use 24 px action glyphs and 32 px status marks. | Check the first and last tile and the 16 px trailing space. |
| Normalized for export | Oswald Bold at 36/48 and 28/40 replaces the original Anton study. Inter Bold at 20/28 and 16/24 maps to Builder Sans. | Oswald has an exporter mapping. Inter fallback can widen a caption. Inspect baseline, truncation and spacing in Studio. |
| Proposed for runtime | A 48 px minimum target in the adapted design, 1.04 hover scale, 0.96 press at 150 ms, 0.90 panel entry at 240 ms. | Test on each device. Reduce motion by keeping outlines and labels while skipping scale and travel. |

**Tokens.** The local collection contains 15 primitive colors, 18 aliases and four numeric variables in one mode. Use ink on paper or gold, white on navy and a blue ring for controller focus. Selection has a gold border and marker. A locked item has a level requirement. Positive and negative changes have explicit signs. Keep the document navigation color independent. Fixed shadow opacity and offset are effect settings. Bind solid fills and strokes in the component library to local colors.

## Interactive actions

On 05, select **Atomic Design / Interactive buttons**. In Present use the bottom row to hover, hold and click. Click again to reset the simulated feedback. The six samples use a separate two-state feedback component so the production instances can retain their own navigation. On 07, open Bag → Reef Blade → Equip to try Cancel, Reject or Accept. A claim uses Success. A shortage uses Warning. The label and pressed shape provide cues independent of color.

Use **Button/Action** for screen actions. Choose Intent (Primary, Secondary, Success, Danger, Warning or Neutral) and State (Default, Hover, Pressed, Focused, Selected, Loading or Disabled). Set Label on the instance. Loading has fixed copy. Hover takes 120 ms and press takes 80 ms. Focused and Selected are explicit design states. The earlier Button/Primary specimen on 05 still models icon swapping and the export pattern. Keep the hit area steady as the face moves. Review the screen in Present and test actual input, focus and repeat prevention separately in game.

## Screen library

Page 05 groups the menu art, 24 gear illustrations, action buttons, navigation arrows and panel surfaces by purpose. Page 06 shows the 32 playable states as separate editable designs with the parent visible behind dialogs. Page 07 owns the reaction graph. Keep these three views in sync. Use the five Equipment layouts to review device-specific changes.

## Component contract

| Component | Editable anatomy and limits | Interaction and runtime |
|---|---|---|
| Button/Primary | A stable hit area contains FocusRing, Face, Highlight, LowerEdge, Icon and Label. Toggle Show icon and swap Glyph on actionable variants. Use one short verb. Allow up to 222 px for the label at default width. | Rest, Hover, Pressed, Focused, Busy and Disabled. Hover and press use 120 ms Smart Animate. Busy and Disabled have fixed messages. Block repeat activation in game code. Keep a TextButton with an editable TextLabel. |
| Item/Slot | Override Artwork_img with the cropped illustration. Count fits through 9,999. Use Rest, Selected, Locked or Equipped. | Make each slot a button. Use a visible requirement for locked gear. Return to the last usable item. Keep text outside baked art. |
| Panel/Equipment | A sheet, inset line, header, trim and Title contain the comparison. Keep the title on one line in 374 px. | Use the panel instance as the backdrop. Place editable stat rows and the primary action beside it in the same parent. |
| Stat/Comparison | Set Stat, Current, Next and Delta. Align numbers right. Give the signed delta its gain or loss role. | Two rows sit in a fixed vertical list. Read the current stat before the proposed one. |
| Equipment and Filtered | 24 uniform 120 px cards, 812 × 548 viewport, 780 × 516 wrapping grid. The empty sheet includes a long search term and a focused reset. | Keep Equip outside the scroll region. For longer inventories, expand grid height per row and move Tail with it. Reset the filter before restoring focus. |
| Confirmation | State what changes, show signed stats, and expose Cancel and Equip separately. | Use an explicit choice. Wait for the inventory service before changing gear. Preserve selection on rejection. |

## Game art

Use the dedicated transparent menu atlas for navigation, currency, stars and chests. Each sprite occupies one of four columns and three rows. Keep the six-column inventory atlas for gear. The HUD avatar and training result use different crops of the rooftop illustration. Layer ink outlines, halftones and angled plates behind editable text. Keep decorative badges separate from reward actions.

## Walk the example

- On 07, start at **City Watch / Main HUD**. Select Bag → Reef Blade → Equip. Try Reject, then retry and choose Accept. The server responses are simulated.
- In Shop, choose Buy. Cancel or close the overlay, then try Buy again. In Upgrade, try both Enhance and the shortage case. In Daily, claim once and continue to the claimed state.
- The generated starter uses five Figma overlay destinations, a translucent scrim, 14 px backdrop blur and a 220 ms dissolve. The HTML walkthrough uses screen changes. Figma reactions do not implement Roblox input or game logic.
- The [live DummyUI example](https://www.figma.com/design/pwcWKmg9GssDEukgneNX6M/DummyUI?node-id=3-11623) includes a later polish pass. Compare the 105 × 105 Close instances in Shop and Settings. Look for one scrim with 12 px background blur, 240 ms dialog entry, 180 ms dismissal and a 280 ms result transition. Open Item Locked from different inventory views and check that X restores the opener.

## Preview boundary

Select **Equipment_panel** on 05 alone for a hybrid FigtoBlox preview. Inspect Items → ItemCards, StatRows, Close and Equip. The expected classes include ScrollingFrame, UIGridLayout, UIListLayout, TextButton and TextLabel. The 24 item illustrations and three shadow silhouettes need image handling. Verify the shadows against a bright scene. Keep foreground controls native. Re-export after silhouette changes. A flat face with a hard lower edge is the inexpensive fallback. Check the blur separately in the intended game.

The original **Inventory_panel** on 08 demonstrates a flat layout for comparison. Its static colors and drawn controls are reference material. Do not export an entire worksheet, component set or prototype graph.
