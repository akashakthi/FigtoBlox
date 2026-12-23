# Roblox authoring contract

This contract is based on the local exporter, not generic Figma-to-web conventions. For current behavior, find the repository via the sibling `figtoblox/references/local-install.md` when installed, then inspect `figma-plugin/src/code.js`, `fidelity.js`, `shared/export-policy.cjs`, `docs/POLISH_GUIDE.md` and `schema/blueprint.schema.json`. The repo's source/layout tests take precedence over stale prose.

## Names and hierarchy

Use stable semantic PascalCase base names such as `Header`, `Content`, `Play`, `RewardCard`. Reserve underscore suffixes for supported operational tags: the parser is case-insensitive and scans underscores anywhere, so imported web conventions such as `_Button/Slot` can accidentally mark a node as a button. Do not rename existing assets in bulk for cosmetic consistency.

| Figma name / structure | Export intent |
|---|---|
| Ordinary container `Content` | `Frame`, subject to appearance/opacity rules |
| Native frame `Play_button` | `TextButton` root with separate editable child label |
| Text node `Play_button` | `TextButton` containing that text |
| `Play_imagebutton` | Raster artwork button; check holder/class and image requirements |
| `Artwork_img` or `Artwork_bake` | Rasterized `ImageLabel`; descendants are artwork |
| `Shop_panel` | Panel metadata; not automatically a distinct GUI class |
| `OpenShop_button_open:Shop` | Button with supported panel-open metadata |
| `Close_button_close` | Native button with close metadata |
| `Rewards_scroll` / `_scrolly` | Vertical `ScrollingFrame` intent |
| `Rewards_scrollx` | Horizontal `ScrollingFrame` intent |
| `RewardRows_list` | Native list-layout intent; set the actual direction/layout |
| `RewardCards_grid` | Grid intent; regular cell geometry is still required |
| `Search_textbox` | `TextBox`; designed text becomes placeholder |
| `Notes_exclude` | Omitted from export |

Plain containers need no `_frame` suffix; it is not a class tag. Overrides are separate plugin metadata. Some supported tags are not stripped identically from output names; inspect `blueprint.root` and its descendants before documenting final Roblox paths. Do not manually strip tags and assume the result. Match open-target names to the actual panel identity, checking metadata in the blueprint.

Example export hierarchy:

```text
MainHUD
  Header
  Content
    Rewards_scroll
      RewardCard01
        Artwork_img
        Title
        Claim_button
          Label
      RewardCard02
  Footer
    Play_button
      Label
```

Keep documentation and component-set grids separate from `MainHUD`. The exported root's GUI type follows exporter settings/tags, not just the name `MainHUD`.

## Auto Layout and sizing

- Structural rows/columns use `HORIZONTAL`/`VERTICAL` Auto Layout with intentional padding, gap and alignment. Eligible layouts become `UIListLayout` plus `UIPadding`; main-axis Fill can add `UIFlexItem`.
- Use fixed or bounded parent dimensions for Fill. Avoid a child filling the same axis that its parent sizes from Hug: this creates circular intent or measured fallback.
- A label can Hug its content while its control has a minimum/intended hit area. A responsive container can Fill available width while rows keep an intended height.
- Eligible uniform wrap/grid layouts become `UIGridLayout`. Cell sizes/order/gaps must be regular; `_grid` does not repair uneven cards. Unequal wraps and unsupported row gaps require diagnostics review.
- Absolute, rotated or masked direct children can make an Auto Layout export use measured placement (`LAYOUT_MEASURED`). Put decorative offsets inside a normal flow item where possible. Audit the intended root and nested item separately.
- Offset/constraints can export Hug as `AutomaticSize`. Scale Fit/Design preserves measured Hug dimensions and emits `HUG_SCALED_SNAPSHOT`; dynamic text/row growth must not be promised for that snapshot.
- Use `fit`, `design` or `constraints` deliberately. Constraints may produce mixed Scale/Offset UDims. Proportional scaling is not mobile reflow or a guarantee of comfortable touch targets.

## Scroll that can be verified

1. Define a bounded visible viewport. A vertical scroll frame must not Hug its entire content height; horizontal scrolling needs a bounded visible width.
2. Mark scroll intent through a supported suffix or Figma Prototype Overflow and choose X/Y/XY intentionally. Set clipping for the visible window. Keep headers/footers outside it unless they should scroll.
3. Prefer direct flow children under the scrolling frame, with Auto Layout/list or a regular grid on that viewport. With an inner content wrapper, inspect its sizing and the generated canvas policy instead of assuming recursion infers layout at the viewport.
4. Add enough content to overflow, preserve semantic order, set trailing padding, and keep cards readable. A single clipped row cannot demonstrate scroll extent.
5. Preview the verified frame. Eligible scroll lists/grids export native layout, dynamic canvas metadata and `AutomaticCanvasSize` for the intended axis. Irregular placement can have a measured canvas; adding rows then needs separate placement/canvas work.
6. Review `SCROLL_OUTSIDE_PARENT`, `SCROLL_FIX_STALE`, `LAYOUT_MEASURED` and sizing warnings. A diagnostics Fix can change only exported bounds; re-inspect authored versus exported viewport sizes.
7. When Studio testing is requested, check first/last item reachability, end padding, scrollbar/input, viewport resize and row add/remove. Preserve the importer-owned `FigtoBloxLayout` runtime. A Figma prototype or preview alone is not that test.

## Fonts, visuals and states

Check available Figma fonts together with `ROBLOX_FONT_MAP` / `resolveRobloxFont`. For example, current mappings include Bangers and Luckiest Guy; Inter aliases to BuilderSans. Lilita One is not an explicit family mapping in the inspected exporter. Recheck source before relying on this list and report `FONT_FALLBACK` from preview. Mapped font rendering still differs across engines.

Native dynamic text is preferable for labels, counters and localized copy. Custom tracking, mixed text fills, text silhouettes and shadows can require approximations/artwork. Keep a display artwork layer separate from the interactive control. Complex masks/blends can emit `GROUP_APPEARANCE_IMAGE` and flatten descendants; treat that as an interaction concern.

Figma variants and reactions do not automatically become a runtime state machine. `_disabled` metadata alone is not proof that activation is blocked. Use supported tags/bindings/motion deliberately; query actual presets for requested feedback. Authoritative currency, rewards and purchases remain in the game's server logic.

## Decorative geometry and component defaults

When an actual slanted silhouette is required, use a polygon face with horizontal top/bottom and parallel leaning sides, a short offset depth plate, and a thin top highlight. Keep root rotation zero. A fixed transparent component root can contain an isolated decorative plate and an inner Auto Layout frame with the original padding/gaps and children. Set the inner frame's constraints/stretch deliberately, then preview its native layout at both baseline and compact sizes. Do not insert absolute artwork as a direct child of the scrolling list/grid.

When creating vector paths with offset coordinates, normalize path points to the local minimum and assign the node's x/y explicitly; otherwise the depth and highlight can lose their intended offset. Set scale constraints on plate artwork. After adding new artwork to an already resized instance, inspect the nested vector dimensions too: a correctly resized art frame can still contain source-sized vectors. Some descendant x/y transforms cannot be overridden inside instances; edit placement on the main component and preserve supported content/size overrides.

Inspect `COMPONENT_SET.componentPropertyDefinitions` when editing variants. A text node bound to a TEXT property can update the shared default when `.characters` is written. For state-specific prices/descriptions, either use explicit instance properties, distinct appropriate properties, or unlink that text reference before setting each variant's own value and remove unused definitions. Do not claim correct states after checking only one variant. Preserve native editable text; no need to rasterize it to avoid this authoring issue.

## Preview record

For each specimen, record source node, export mode, expected versus actual root/control class, list/grid/padding modifiers, sizing/canvas policy, resolved font, image fallbacks and unresolved warnings. Inspect descendants: artwork holders may wrap the expected control. State exactly which findings are source/blueprint evidence and which have Studio/Play/device evidence.
