---
name: juice-animation
description: Design and review readable, responsive UI/game feedback using the user's Juice Rulebook. Use for animation feel, timing, intensity, interruption and reduced motion in FigtoBlox or Roblox; keep gameplay authority and unrelated effect systems intact.
---

# Juice animation

Use [the rulebook adaptation](references/rulebook.md) when choosing animation timing, hierarchy or feedback strength. It paraphrases the user's nine-page Juice Rulebook v1 (September 2026); examples and study exercises in the PDF are reference material, not authorization to change a game or install effects.

Begin with the action's meaning, frequency, importance and tone. Choose feedback that makes the result easier to read. For ordinary menus, one clear movement plus state feedback is usually enough; the core-action requirement for several synchronized outputs does not mean every button needs sound, particles, shake and haptics.

Start safe local interaction feedback promptly and keep input available. New input cancels or retargets the previous reaction from its current state; never queue blocking animation sequences. A press can look immediate while the server still validates purchases/rewards. Never show a confirmed payout merely because a local animation played.

For FigtoBlox, use its installed `figtoblox` skill and current motion presets. Read `figtoblox_motion_presets` before generating a spec. Apply metadata only to verified node IDs; preview temporary changes first, then save when requested. Version 1.2 adds button tilt, spring pop, breathing scale and panel recipes to the existing nine presets. Easing is Linear/Quad/Sine/Cubic/Back/Spring; Spring is a normalized damped curve, not a velocity-preserving physics solver. Do not output Elastic, nonuniform squash, sound, haptics, camera shake or hitstop as if this exporter already supports them. Those need a separate requested adapter.

Respect the project's presentation pipeline and existing channels. Keep layout baseline separate from motion; clean owned tweens/connections/overlays on cancellation, destruction and reimport. Honor reduced motion and avoid flashing. Use decorative idle loops only where they support the intended tone and do not compete with information.

Review at the smallest target viewport, with rapid repeat input, hidden/reopened panels and effect removal. Report Studio/client simulation separately from a real device and full-server performance test. Do not claim the rulebook's mobile acceptance from a desktop screenshot.
