# Bright slanted arcade reference profile

Use when the user asks for Brawl Stars style, especially bright blue menus and visibly slanted controls. Derived from the user's supplied menu, event, character, shop, settings, reward and result screenshots on 21 October 2026. Values below are proposed authoring values, not exact samples or a claim to the original font.

## Match the visual grammar

| Element | Direction | Initial values at 960 x 540 |
|---|---|---|
| Menu backdrop | Saturated royal blue, luminous cyan focal area, large faint repeating original motif | Blue `#0756D9`, cyan `#00C8F5`; motif opacity 4-8% |
| Control silhouette | Parallelogram: both side edges lean in the same direction; top and bottom stay horizontal | Side inset 6-12 px on a 208 px button; low radius 0-3 px |
| Primary | Broad yellow face, pale top strip, orange bottom edge, black contour | `#FFD600`, `#FFF176`, `#CC7400` |
| Secondary / close | Royal blue secondary; red close/danger; lime confirmed/upgrade | Blue `#2476FF`, red `#F1352C`, lime `#18DF00` |
| Reward / cosmetic | Purple or magenta fields and ribbons; bright showcase area | `#A516EE`, `#F128CF` |
| Panel construction | Bright blue body, darker blue separators, occasional black heading rail; hard offset depth | Outline 2-3 px, depth 4-6 px, no broad blur |
| Type | Chunky, broad, mostly upright white display; black outline and short dark offset; solid readable body | Start Luckiest Guy for display and Roboto Condensed Bold for body/data; verify actual mapping and captures |
| Progress / settings | Slanted block tracks, outlined numbers, clear ON/OFF segments | Avoid thin progress strokes and modern pill switches |

Typography and panel proportions matter as much as color. Bangers' narrow italic comic shape is a poor default for matching these particular references. Do not italicize every label or replace a slanted plate with rotated text. Keep text baselines horizontal. Use near-white main text, pale blue secondary text, and dark text only where the bright face supports it. Do not turn every caption into a large outlined heading.

Menus should read bright at thumbnail size. A mostly navy/slate screen with one yellow button does not satisfy this profile. Dark strips support hierarchy; they should not dominate the composition. Use generous illustration/showcase space when requested, without adding empty sales categories or a new icon-production assignment.

Use an original project motif (e.g. a toy bolt/gear), content and artwork. Reference screenshots guide appearance; do not paste a full screenshot as the UI or copy skull logos/character art. Gameplay HUD backdrops remain transparent over the world. Reward bursts belong to reward surfaces; they do not imply implementing new reward flows.

## Keep the geometry exportable

Keep native axis-aligned hit targets, labels, content flow and bounded scroll viewports. Build slanted faces/depth as isolated vector artwork beneath the label. Rasterization of a decorative plate is acceptable when verified and reported; flattening the entire control or scrolling ancestor is not. Avoid skewing/rotating the root or adding absolute decorative siblings directly into a native list/grid. The companion authoring skill explains the fixed wrapper + inner flow option.

## Visual acceptance

Capture a real instance and a compact panel, not only the palette board. Check: visibly parallel leaning side edges; yellow/blue/red role distinction; upright chunky readable text; hard depth/top highlight; bright blue dominant backdrop; faint motif; no clipped glyphs or tiny wrapped CTA. Verify selectable versus locked and pressed versus normal beyond color alone. Check price/description defaults across every variant: changing a bound text node can change a shared component-property default globally.

Then preview: native button and labels remain, inner Auto Layout still exports as intended, and scroll/grid canvas remains dynamic where required. Record decorative image count and warnings honestly. A zero-image export is not a reason to erase the requested silhouette. Studio/device appearance and input require separate evidence.
