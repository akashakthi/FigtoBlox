# Game UI patterns and checks

## Art direction and tokens

Derive the direction from the game's world and actions: materials, silhouette, atmosphere, rarity, character identity and progression. A fantasy achievement menu can use parchment, emblematic frames and gold accents; a tactical HUD prioritizes aim-space, concise telemetry and alerts. Match existing project art when supplied. Do not average unrelated styles into every panel.

Keep a small set of roles: background/surface/raised surface, primary/secondary text, actionable accent, focus, selection, disabled, danger and rarity. Include spacing, radii, stroke, icon scale, type role, motion and layering. Pair fonts only after checking both Figma availability and Roblox mapping; rasterize a deliberate display treatment if fidelity outweighs editing, and label that tradeoff. Sample content should cover long names, large counters, empty inventory and dense rows.

## Information and input

| Screen | Primary concern | Useful checks |
|---|---|---|
| Combat HUD | Preserve the view of threats and aim | Stable positions, glanceable values, alert priority, thumb/reticle occlusion |
| Inventory/equipment | Compare and act on items | Consistent slots, selection separate from rarity, readable stat deltas, sort/filter, empty/loading/error states |
| Achievements/quests | Understand requirement, progress and reward | Row hierarchy, completed/claimable/locked distinction, visible scroll affordance, truthful Claim state |
| Shop/reward | Understand cost and outcome | Clear cost/ownership, pending/rejected state, confirmation appropriate to the transaction, server-authoritative purchase |
| Modal/settings | Complete or cancel without losing context | Back/Escape/B, explicit close, restored focus, preserved prior state |

Mouse hover is supplemental; touch needs clear pressed/selected feedback and comfortable target spacing. Judge hit areas in the actual device viewport after scaling, not just in the source artboard. Gamepad requires an explicit, predictable selection graph, focus styling, sensible default focus, scroll-to-selected behavior and focus restoration. Avoid gating all interaction behind pointer-specific events.

Use a non-color cue for important states: text, icon, shape, count or position. Rarity should not be confused with selected state. Number updates need context. Keep action labels intact where practical and provide the full meaning when truncation is unavoidable.

## Layout and scrolling

Define reference resolution and safe-area policy, then choose the resizing contract:

- Fit scales an authored composition uniformly; it can enlarge on a large monitor.
- Design/shrink-only preserves the maximum 1:1 artboard size while fitting a smaller viewport.
- Fluid constraints pin edges, preserve margins or stretch selected panels; fixed text and pixel metrics can remain readable while containers change.
- Mobile portrait may need a different layout/variant. Uniform shrink does not prove usable touch targets or readable type.

A ScrollingFrame's visible window and content canvas are separate. Preserve row spacing, clipping, scrollbar visibility, wheel/drag input and scroll offset through state transitions. Animate CanvasPosition for explicit scroll-to actions; cancel a previous scroll tween when a new scroll action arrives. Test top/bottom limits and fast reverse input. Do not animate every row's physical layout position merely to decorate scrolling.

On Roblox, verify the engine's actual denominator instead of assuming all Scale values use the visible window. Native layout and padding can change a child's reference box. Keep intended child identity and developer scripts during reimport.

## Feedback and performance

Read the installed juice-animation skill for the user's rulebook. Input feedback is prompt and interruptible. Distinguish local acknowledgement from a confirmed reward. Honor reduced motion; keep the same semantic result when motion is off.

Budget animated elements and overlays; use a shared clock or the game's existing presentation scheduler. Reuse resources for frequently repeated feedback. Release tweens, connections and references on destroy/reimport. Use a lowest-target-device/full-server test before claiming production performance; a web mockup or Studio emulator alone is insufficient.

## From-zero Figma brief

Capture only what the task needs: screen/action, theme and existing tokens, primary/secondary information, target resolution/devices, art assets or generation needs, required interaction states, sizing policy, scroll/content limits, and Roblox binding/authority boundary. Then build and inspect the actual Figma frame. A generated concept image is a design reference, not a functioning prototype or an import receipt.
