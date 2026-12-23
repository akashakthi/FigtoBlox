# Editable Figma production

Treat the page map as a reference. Adapt it to the project and keep the page list short. For each requested screen and state, pair an editable Hi-Fi design with its playable counterpart. Show dialogs over their parent in the design gallery. Build recurring artwork, controls and panels from local masters and verify the instance links. Use a short dissolve on overlay entry and exit, including Cancel, Back, success and retry. Test motion in Present and honor reduced motion on the target platform.

Start a small feature on one page with named sections. For a complete kit, use up to ten pages by default and omit unused groups. Add a page beyond this map only for a specific user request or an independent workflow that needs it. Never add blank separator pages, a page per device, or pages just for one worksheet, test, variant or state.

| Page | Keep together |
|---|---|
| 🖼️ 00 - Cover & Overview | Cover, navigation, owner, status, brief, PRD and GDD |
| 🎨 01 - Moodboard & References | Art direction, references, attribution and alternative concepts |
| 🔀 02 - User Flow & IA | Feature map, information architecture, routes and recovery |
| 📐 03 - Wireframes & Safe Zones | Lo-Fi, device sketches, insets and orientation |
| 🎨 04 - Foundations | Color, typography, spacing, iconography, effects and motion |
| 🧩 05 - Components (UI Kit) | Components, states, live specimens, comparison and empty patterns |
| ✨ 06 - Hi-Fi UI Screens | Desktop, both phone orientations, tablet and console together |
| ▶️ 07 - Interactive Prototype | Named starts, playable routes, overlays, interaction states, motion and usability tests |
| 📦 08 - Dev Handoff & Specs | Roblox export, asset library, bindings, developer notes, QA and changelog |
| 🧪 99 - Sandbox & Archive | Experiments and retired directions with reasons and replacement links |

Keep connected prototype frames and their named starts on the same page. In an existing file, follow the owner's organization. For a requested merge, inventory node IDs and links, move existing frames into non-overlapping groups and retain the prototype page. Verify reactions, thumbnail, aliases and component links. Remove only the emptied source pages after these checks.

**System.** After approval extract primitive colors, semantic aliases and justified component overrides. Bind real variables and text/effect styles. Example: gold/500 → color/action/primary → button/primary/fill. Map typography by role, weight, height, tracking, fallback and Roblox font availability. Fit a long action, a multi-digit balance and a translated item name. Specify spacing, radii, light, stroke, materials and icon construction relative to the selected reference.

**Atomic Design.** Start with one button, panel and item card. Make atoms such as icons, labels and buttons. Assemble price controls and stat rows, then a grid and detail panel, reusable layout and real screen. Expose label, optional icon, swap, state and size only where used. Change one bound token and inspect dependent instances. Preview a normal instance through the exporter before scaling up.

**Figma API.** For a requested live edit use the verified FigtoBlox session and plain Plugin API JavaScript. Load fonts before text changes. Append children before setting Fill. Await page changes. Use actual components, component sets and instances. Preserve source IDs. After a timeout inspect the affected nodes before retrying a write. Return changed IDs, dimensions and bindings.

**Export contract.** Library name Button/Primary, variant Size=Medium, State=Pressed, screen instance Equip_button. Reserve underscore suffixes for actual tags. Use stable PascalCase names like ItemDetails. Examples: Shop_panel, OpenShop_button_open:Shop, Close_button_close, Items_scroll, Rewards_scrollx, StatRows_list, Cards_grid, Search_textbox, Artwork_img, Notes_exclude. Inspect classes and target metadata. Names alone cannot prove runtime behavior.

Bound the scroll viewport. Keep regular cells in flow and put decorative offsets inside them. Avoid Fill inside Hug on the same axis without bounds. Put artwork behind editable native targets, never bake their parent. Fit scales the composition. Design caps enlargement at 1:1. Constraints maps anchors and stretch. Offset keeps pixel metrics. Dynamic Hug needs an appropriate Offset or Constraints layout. Scaling cannot supply a new mobile arrangement.

## Depth and prototype checks

Apply the [overlay and depth guide](overlays.md) to confirmations, settings, errors and rewards. Compare Close size and anchor across the whole dialog family, including small panels and alternate states.

For a raised anime RPG button, use one stable native button frame. Keep the label editable. On a child face, try a light-to-dark vertical gradient, a crisp dark stroke, a thin light inset, a deeper lower inset and a short drop shadow. Show Rest, Hover or Focus, Pressed and Disabled side by side. Shorten the lower edge and shadow on press. Preserve the hit area and a clear focus cue. Adapt the effect to the reference. Avoid decorating every surface.

Check the preview for UIShadow, inset flags and any separate Content Shadow image. An exported silhouette can require an image even when the foreground stays native. Compare the actual build before claiming runtime fidelity. Keep the fallback readable without shadow.

For a multi-screen example, map entry, trigger, outcome and return target for each interactive state. Keep connected prototype frames together on one page. Give the HUD a named start. Make cancellation, insufficient materials, already claimed rewards and rejected transactions testable. Rehearse every branch from the start and check for dead ends. Keep platform drafts distinct from tested flows.

Follow the [Atomic Design checklist](atomic-design.md) for reusable controls, intent and state properties, example interactions and acceptance checks.
