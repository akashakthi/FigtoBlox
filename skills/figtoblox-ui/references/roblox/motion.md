# Interaction motion for Roblox

For a new interactive UI intended for Roblox, include motion in the design pass by default. Follow explicit static-only or reduced-motion requests and preserve existing motion direction. Choose feedback to explain a state change. Do not add animation to unrelated nodes or modify Figma during a preview-only, review-only or send-only request.

## Apply the actual effects

1. Resolve the live file and node IDs, inspect the interactive hierarchy and read figtoblox_motion_presets. Preview the whole screen first. Record existing motion lists before changing them. Prefer the current host's supported presets and parameters.
2. Use the [starter motion data](motion.json) for editable UI. Put buttonScale on a native TextButton or ImageButton such as Equip_button, Close_button_close and tabs. The hover target is 1.04 and the pressed target 0.96. Use the quieter button variant for dense lists. Keep locked controls visually distinct and avoid promising an unavailable action.
3. Put modal on the actual panel root (Shop_panel), not every child. Use slide for directional drawers or pop for a prominent reward, never multiple visibility writers on the same target. A slide inside Auto Layout may need an inner content frame. Avoid clipping focus rings and input targets.
4. For each approved target, merge its compatible existing entries with the desired effect. Submit the **complete list for that node** to figtoblox_set_motions with documentKey, current sessionId, nodeId and motions. The tool replaces the list. An empty list removes effects. Skip identical effects and preserve unrelated entries. Respect the returned limits, currently 8 per node and 128 per screen.
5. Re-preview the entire export root. Verify motionVersion, targetNodeId, preset and preserved unrelated entries. A Figma prototype transition, a panel draft or a visual mockup alone does not install runtime motion. If tools are missing, supply the per-node mapping as a pending handoff.
6. For authorized delivery, send that same root and check its receipt. Confirm the imported screen contains the managed FigtoBloxMotion runtime. Do not install a second hover tween or motion loop. If a custom controller already animates the same properties, coordinate ownership first.

## Runtime behavior

Mouse enter/leave and controller selection gain/loss drive hover. Mouse down, touch and gamepad A drive press and release. Touch does not require hover. Hiding and showing the panel must be connected to the intended action. A preset alone cannot choose which panel a button opens. Validate OpenShop_button_open:Shop and Close_button_close against the actual resolved target.

The runtime observes visibility. For custom navigation or a rapid reopen during an exit, the game's client controller can use the imported BindableEvent. Substitute the actual panel FigmaNodeId from the blueprint.

```lua
local motion = screen:FindFirstChild("FTB_MotionControl")
if motion then
    motion:Fire("Show", panelId) -- on open
end
-- On a later close request, call motion:Fire("Hide", panelId).
```

Keep the panel mounted until the exit completes. Hide uses the existing visibility effect. For an urgent reopen signal Show even when Visible is still true. Let the game decide confirmed results. An Equip press can respond immediately while pending, then report success or rejection from game state.

## Feel and acceptance

Use one clear response per frequent action. Optional tilt fits playful controls. Use an infrequent reveal for confirmed rewards. No decorative loop on every item. Keep typography readable and safe areas stable. Avoid stacking scale, rotation and motion owned by other systems. Audio, haptic and camera effects require separate integration.

Test pointer out while held, touch cancel, focus loss, repeated press, rapid close/reopen, scrolling, disabled states, hiding a parent, reduced motion and reimport. Check FTB_ReducedMotion and the player preference. Retain state cues without movement. Report blueprint, panel preview and Play results separately.
