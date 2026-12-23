# From game to design brief

Use the shortest path to a meaningful player decision. For an existing project, read the current GDD, feature code or UI inventory and the latest user decisions first. Mark each uncertain claim as an assumption. Do not create a parallel spec when a maintained one exists.

**Discover.** Identify the player, where they are in the loop, what they must notice, what they can do, input devices, missing data and the cost of a wrong action. In a product brief capture problem, desired outcome, scope, non-goals and success criteria. In a game add the core loop, progression, economy, active camera, interaction frequency and source of truth for rewards and purchases.

**Plan.** Assign feature, screen and state IDs. For each, record trigger → information needed → choice → response → recovery → return destination. Include interruption, denied action, empty data and Back. Trace one primary flow to the real UI and server action where available. Use grayscale wireframes with plausible labels and large numeric values. Identify safe zones before polishing.

Example inventory flow: INV-01 opens with the last valid selection. Compare Reef Blade (+6 attack, −2 speed), choose Equip, show pending, then either confirm the server response or show a reason and allow retry. Return focus to the selected row. Treat a locked item as an explanation, not a clickable purchase.

**Check.** Can someone identify the action and consequence? Does each screen have an entry, useful exit, failure path and device strategy? Are optional ideas separated from requirements? Do not turn a planning brief into an edit request.
