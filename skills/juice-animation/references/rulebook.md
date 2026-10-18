# Juice Rulebook adaptation

Source: user attachment `C:/Users/akama/Downloads/Juice-Rulebook (1).pdf`, **JUICE — How we make our games feel good**, studio rulebook v1, September 2026, 9 PDF pages. Read in full; timing diagram on PDF page 4 visually checked. SHA-256: `15245b60c9447e9c662d252884fa30648cf09d5cecbf3fe8b5091808ee2bb68d`.

This is a task-focused paraphrase, not a replacement license or a claim that FigtoBlox implements all seven feedback channels.

## Meaning, timing and intensity (PDF pages 2–6)

- Feedback should communicate the event, its magnitude and whether the outcome is desirable. Remove decoration that obscures that information.
- Establish responsive input and an enjoyable basic loop first. Animation polish cannot repair an unresponsive action.
- For a core action, synchronize the chosen channels within roughly 2–3 frames. At 60 fps this is about 33–50 ms; measure on the actual target device rather than treating all frame rates as equal.
- Give frequently repeated, meaningful actions the most attention. Scale feedback by outcome magnitude and rarity, keeping room for major milestones.
- Match the tone: arcade can be energetic, cozy restrained and warm, horror quiet and selective. Avoid forcing an energetic visual preset onto every project.
- The rulebook's four-output review criterion applies to a game's Tier 1 action. It is not a minimum effect count for every menu control.

## Frequency tiers (PDF page 5)

| Tier | Design use | Animation decision |
|---|---|---|
| 1 | Repeated core action | Immediate, varied, brief, no blocked input |
| 2 | Rewards/upgrades | Escalate by importance/rarity without overwhelming ordinary play |
| 3 | Rare major moments | A deliberate 2–5 second sequence may be appropriate when the user flow allows it |
| 4 | Menus, shop, loading glue | Fast and readable; if longer than about 150 ms, the next input must be able to interrupt |

The document gives both general short-effect guidance and explicit longer Tier 3 exceptions. Apply those by context, rather than imposing a 300 ms limit on every loading loop or reward sequence.

## Starting ranges, not universal defaults (PDF pages 4, 6–7)

| Feedback | Rulebook starting point | FigtoBlox use |
|---|---|---|
| UI press | Around 0.95 scale, immediate reaction | buttonScale pressScale; supported easing only |
| Reaction/anticipation | Ease-out for response, ease-in for preparation | Quad/Sine Out or In; Linear for intentional constant-speed loops |
| Squash/spring | Roughly 150–300 ms return; Back/Elastic suggested | Uniform scale subset only; genuine anisotropic squash/spring needs a separate adapter |
| Repeated burst | Start in 1–3 frames, disappear near 300 ms | Do not mislabel continuous shine/beam loops as particle bursts |
| Informative number | Roughly 500–800 ms | Future requested number/counter adapter; current preset list does not supply one |
| Camera impact | About 100–200 ms, capped decay and off switch | Separate game presentation feature; do not add by default to a UI export |
| Hitstop | Roughly 2–4 frames | Separate animation/VFX adapter; never pause all gameplay or input |
| Sound/haptics | Short synchronized cue; support/toggle checks | Separate integration; preserve existing mixer and accessibility controls |

## Interruption and trust

For rapid repeated input, retarget a reaction from its current pose; do not replay a long queue or swallow the next tap. Cancel stale completion callbacks so an old Hide cannot overwrite a newer Show. Input feedback can be immediate; authoritative validation, currency and item ownership remain with the server. A rejected action receives a truthful correction.

The document recommends variation for repeated core-action sounds/particles (several samples and small pitch/size/rotation variation). Add that only within a requested sound/VFX system, with limits; it does not justify randomizing important layout values or reward amounts.

## Review failures (PDF pages 6–9)

Look for unreadable content, input blocking, frame drops, fatigue, mismatched rarity, unnoticed repetition and discomfort. Reduce coverage, duration, intensity or count when one occurs. Preserve quiet moments. No full-screen white flashes; shake must be capped, decay and have an off switch. Respect reduced motion.

Check mobile thumb occlusion, small-screen readability, rapid input and repeated show/hide. Profile the lowest supported phone with a busy/full server before claiming production performance. Studio emulation is useful evidence but does not satisfy the real-device requirement.

The suggested Pop Bubbles study and external readings are optional design-study references. Do not open/play them, copy their assets or message the team unless the user asks.
