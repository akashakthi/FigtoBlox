# Mode playbook

Read the active request first. These are milestone instructions. The optional [offline helper](../scripts/route.py) suggests an entry point for short English and Indonesian prompts. It cannot grant permission, evaluate an image or replace the user's actual words. Use the guidance directly if Python is unavailable.

| Example | First action | Finish condition |
|---|---|---|
| “Pahami GDD dan HUD ini” · Discover | Compare the supplied design with player tasks and data | State what exists, what is inferred and which gaps change the design. |
| “Map the shop flow only” · Plan | List the screens and draw the decision and retry paths | Show a traceable flow and acceptance criteria. No production art. |
| “Kasih konsep inventory” · Explore | Ask for a reference if missing. Show small style choices to an undecided player. | After style selection, present layout alternatives. Stop at the user's next decision. |
| “Use my kit to build tokens” · Design System | Inspect the approved visual and existing variables | Validate the smallest requested specimen. A foundations-only task can use the supplied style without designing a full screen. |
| “Bikinin menu equipment” · Design | Confirm style and layout, then compose reusable instances | Show an editable screen, intended device states, motion coverage and any warnings. |
| “Make this flow clickable” · Prototype | Map triggers, outcomes, error recovery and back navigation | Re-read reactions and report Present tests separately. |
| “Review dulu, jangan edit” · Review | Inspect the artifacts within scope | Report ranked findings. No edits, image generation, project file updates or sends. |
| “Benerin tombol ini” · Improve | Preserve approved styling and IDs. Isolate the defective state. | Compare before and after on the relevant input. For “add juice” use the [motion pass](roblox/motion.md). |
| “Preview Figma for Roblox” · Export | Verify the intended session and root | End at preview unless delivery was requested. Never infer permission to publish assets. |
| “Cek hasil import di Play” · Verify | Match revision, receiver and target screen | State which layer was observed. An inaccessible device stays unverified. |
| “Dari ide sampai prototype” · Full Workflow | Discover → plan → select look → choose layout → foundations → design → prototype | Stop at the requested milestone. If requested, continue through preview, delivery and verification. |

For a mid-task scope change, preserve earlier compatible decisions. A later “just review” pauses mutations. A new game or conflicting reference invalidates only the affected approval. Keep irreversible actions separate. When tools are unavailable give a concrete fallback, such as a sketch, property table, interaction matrix or motion mapping. State precisely what was not applied.

For a short prompt use `python scripts/route.py "Buat UI inventory" --style --images` from the portable skill folder. Pass --style only when the brief or user supplied the style, --layout for an approved arrangement, --images for an available image provider, --unsure for an undecided user or --stale for conflicting records. A multi-intent prompt needs human-language interpretation even when a helper returns one mode.
