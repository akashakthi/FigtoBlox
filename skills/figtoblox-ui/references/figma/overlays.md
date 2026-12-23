# Overlays, Close controls and depth

Start with the approved screen at its design size. Compare the smallest confirmation, largest settings panel and a result over both light and dark backgrounds. Record the existing Close master, hit area, anchor, backdrop, effects and exit destinations. Scope shared edits by inspecting which instances inherit them. Keep existing overrides, names and interaction targets. Use a scoped variant if editing the master would change unrelated screens.

## Build one dialog family

1. **Keep the original screen visible.** In Hi-Fi, show the actual parent state under the dialog. In the prototype, use a transparent overlay over the live parent or a matching full-screen state that includes the parent. Use exactly one scrim. A blank destination, a second scrim or a different crop causes a flash when the result appears.
2. **Separate the layers.** Order them as parent, scrim with background blur, sheet with shadow, header, contents, actions and Close. Blur the scene behind the scrim. Keep type and controls sharp. Block clicks and focus behind a modal through the end of the exit. When swapping dialogs, keep the parent stable and fade the changing content.
3. **Reuse Close.** Use an instance of a vector X inside a fixed hit frame. Anchor its center to the header's upper-right corner with the same inset for every dialog at that breakpoint. Reserve space for the longest title. Let the icon overhang the sheet without clipping its hit area or focus ring. Keep Back as a separate directional control. Never substitute a text glyph or scale Close in proportion to panel width.
4. **Keep input predictable.** Hover, focus and press affect the icon face, while the target stays fixed. Check its rendered size after scaling. Aim for at least 44 × 44 on touch and enlarge the hit frame when needed. Keep it inside the safe area. Give a mandatory choice or a pending operation an explicit safe exit policy. Closing must never imply purchase, claim or cancellation of a submitted transaction.

## Use shared visual styles

Create or reuse named paint and effect styles by role. Keep the same stop order, direction, opacity and light source across the family. A press can shorten a shadow without moving the hit area. Keep gradients, strokes, text and artwork editable. Check against the approved style before adding ornament.

| Role | City Watch example at 1920 × 890 | Check in the rendered frame |
|---|---|---|
| Navigation/Close | 105 × 105 hit frame, centered 80 × 80 vector. Center sits 14 px left of the header's right edge and 14 px below its top. | Compare Shop, Settings and Equip side by side at the same zoom. Verify the instance link, dimensions, anchor and click target. |
| Dialog / Backdrop | Radial navy scrim from 47% opacity at the center to 73% at the edges, 12 px background blur | The parent remains recognizable. Use a readable tint alone where blur is unavailable. |
| Dialog / Navy header | Horizontal stops at 0%, 34%, 62%, 100% with `#122342`, `#264B80`, `#294C80`, `#152B50`. Add a subtle top highlight. | Preserve title contrast across the entire span. Fade halftone dots away from text. |
| Sheet shadow | Dark contact edge at (0, 9), blur 0, opacity 30%. Soft shadow at (0, 16), blur 36, opacity 43%. | Apply once to the outer silhouette. Look for clipped corners, doubled shadows and dirty seams. |
| Result / Amber wash | Mirror warm edges around a dark center. Use a gold rim, a localized glow behind the prize and a downward gold gradient on the title. | Keep rays and glints clear of text. Give old value, arrow and new value separate bounds. |

These values describe one art direction. When a project has different tokens or viewport sizes, preserve its visual language and define consistent values for that project.

## Wire both halves of the fade

Use Dissolve for opening and returning in Figma. Check the actual action at the destination as well as the entrance. Respect explicit static or reduced-motion requirements. Use the project's motion tokens first. The following durations are starting points from City Watch.

| Change | Duration | Behavior |
|---|---:|---|
| Open a dialog | 240 ms | Ease out while the sheet and scrim appear together. |
| Close, Cancel, Back or return | 180 ms | Fade away to the correct parent. Restore focus, selection and scroll. |
| Show a result | 280 ms | Crossfade from the previous state without a blank frame. Continue leads to the updated state. |
| Switch a preference | 130 ms | Change only the selected state. Keep the panel still. |
| Reduced motion | 80–120 ms | Use a short opacity change without travel or overshoot. Honor an instant setting where requested. |

For shared dialogs, list each opener and its expected return. Use the native reverse transition when it preserves the route and fade. Otherwise record the origin on entry and route X through explicit conditional dissolves. Inspect every branch after writing it. For example, Item Locked can open from Browse, Compare, Return or Weapons. X returns to the opener. **Back to Reef Blade** always opens Compare.

## Verify before handoff

- Compare matching Hi-Fi and prototype states at the same size. The live parent or a scroll container can change the layer tree. Compare the displayed content and bounds. Inspect every Close instance, including alternate settings and error states.
- Walk the graph from each start. Include nested buttons, conditional branches, keyboard and controller exits where supported, retry, insufficient funds, success and Continue. Flag missing targets, instant dismissals, duplicate triggers and accidental clicks through the scrim.
- In Present, try open → X → reopen, Cancel, Back, rapid input and success → Continue. Watch for a single-frame flash, a jump in brightness or a stuck backdrop. Test reduced motion separately. If playback is unavailable, report the graph and stills checked and leave playback unverified.
- For Roblox, follow the [motion guide](../roblox/motion.md). Give one controller ownership of panel visibility. On interruption, stop the old tween and continue from current opacity. Hide only after fade-out completes. Confirm that a stale completion cannot hide a reopened panel. Check shadow support and editable controls in the blueprint, then verify runtime input and effects in Play when authorized.
