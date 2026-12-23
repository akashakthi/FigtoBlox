---
name: figtoblox-ui
description: Guide game UI from a brief or visual reference through layout concepts, design systems, editable Figma screens, prototypes and optional FigtoBlox delivery to Roblox. Use for overlay fades, consistent Close controls, gradients and shadows, Roblox UI animation, hover and press feedback, controller focus, scoped UI reviews, bridge recovery and export verification.
---

# FigtoBlox UI

Start from the user's requested outcome. Match their language, explain design choices in terms of player actions, and keep the user's current style decision across turns. This folder works independently. Use the available host tools only for the requested actions.

## Choose a mode

Use the [mode playbook](references/modes.md) for examples, mixed scope and offline support.

Use the most specific action in the latest request. “Only”, “first”, “stop after”, “don't edit” and their equivalents limit the current step. If a task combines several modes, follow the requested sequence up to the first unresolved choice. Plain language is enough.

| Mode | User intent | Deliver and stop at |
|---|---|---|
| Discover | Understand a game, feature or reference | Documented goals, observed constraints, art cues and unknowns |
| Plan | PRD, GDD, navigation, wireflow or UX | Prioritized tasks, screen inventory, recovery paths and Lo-Fi layouts |
| Explore | Find a style, generate examples or compare layouts | Original visual directions or layout concepts for selection |
| Design System | Define a palette, type scale, tokens or kit | Bound foundations and representative components when editing is requested |
| Design | Compose a screen from the chosen direction | Editable screen or offline specification with device adaptations |
| Prototype | Make a flow clickable | Interactions and testable scenarios, with simulated responses labeled |
| Review | Audit an existing design, file or export | Evidence, prioritized issues and proposed fixes only |
| Improve | Fix an existing layout or component | Scoped correction, comparison and regression checks |
| Export | Preview, deliver or troubleshoot the bridge | Requested stage only. Setup and preview end before sending. |
| Verify | Prove visual fidelity, import state or device behavior | Separate results per environment with remaining gaps |
| Full Workflow | Work from an idea through the requested milestones | Follow the choices below, resume after each selection and respect the delivery scope |

## First exchange

Read any supplied brief, approved references, project records, current implementation and existing component library that are relevant. Extract the screen's purpose, main player action, content and constraints. Ask only for missing decisions that change the next artifact. Never restart discovery for an approved layout, a focused fix or a connection check.

For a new design without an established visual direction, ask **“What should it look and feel like? A screenshot, sketch, link or a few words are enough. I can show you a few ideas if you're unsure.”** Wait for the answer before defining final tokens or building screens. If the user already says they are unsure, show choices immediately. Avoid requesting font names, exact colors or design vocabulary from a beginner.

1. **Frame the task.** Establish the product or game loop, feature list, target inputs and content. Map the main path, failure and return path. Keep an explicit planning request in planning.
2. **Choose a look.** Use the user's reference or mood. When helpful, create original small UI examples or images without waiting for another prompt. For an undecided user, compare two or three directions on the same game action. Explain differences in ordinary language. Let the user pick.
3. **Choose a layout.** Compare structurally distinct layouts with the same real content and context. Show images when available. An offline sketch must be labeled. Stop for selection before the final palette, Atomic Design components or full production. An existing approved choice or explicit delegation satisfies only that decision.
4. **Build selectively.** Derive foundations from the selected visual, validate one button, panel and card, then compose the representative screen. Adapt for touch, desktop and controller as required. Prototype interactions and verify them within scope.
5. **Deliver deliberately.** A Figma edit requires the intended file and scope. Preview before an authorized Studio send. Image uploads need their own authorization. Preserve existing work and developer scripts. Never request credentials in chat.
6. **Leave a handoff.** Give the result, decisive evidence, open choices, untested layers and next step. If a capability is unavailable, provide the useful offline portion and identify the exact live step still pending. Never claim an image, prototype, connection or test that did not happen.

Keep a review, setup, documentation or troubleshooting request separate from artwork generation. Avoid activating for unrelated server logic, general Git work or unrelated art tasks.

## Organize Figma files

Group related work on a single canvas. Start small features with sections on one page. Use the [ten-page map](references/figma/authoring.md) as the default ceiling for full kits. Keep devices together, states beside their components, testing with the prototype, and export notes with QA. Respect existing organization unless asked to reorganize it.

## Keep dialogs consistent

For dialogs, overlays, results or a visual polish pass, use the [overlay and depth guide](references/figma/overlays.md). Inspect the shared masters and existing routes first. Reuse one Close component per size class, a single backdrop and shared gradient and shadow styles. Fade both entry and exit, including X, Cancel, Back, errors and success. Preserve the originating screen and its selection. Apply approved fixes to matching Hi-Fi and prototype states within scope. Check every return path, including shared dialogs opened from multiple screens. Report wiring and observed playback separately.

## Load relevant guidance

Use the [prompt cookbook](references/workflow/cookbook.md) for copyable requests, expected results and stopping points. For ongoing work, read the [project records guide](references/records.md) and reuse the current brief.

- Discover and Plan → [game and feature brief](references/workflow/discovery.md).
- Explore → [style, composition and layout examples](references/knowledge/visual-direction.md).
- Design System and Design → [editable components](references/figma/authoring.md) and the [Atomic Design checklist](references/figma/atomic-design.md). For shared UI kits, separate button intent from state, demonstrate hover, press, click and reset, and verify each Hi-Fi and prototype instance.
- Prototype, Review and Improve → [interaction and devices](references/platforms/interaction.md).
- Export, Verify or connection recovery → [delivery](references/roblox/connection.md).
- Interactive Design, Prototype, Improve and Full Workflow → [UI motion](references/roblox/motion.md). Include native hover, focus, press, release and panel transitions by default when creating interactive Roblox UI. Apply them only to the requested controls and verify the full blueprint. For static-only work skip motion. During export-only work inspect existing metadata and report gaps before making any additional edit.
- [Source map and notices](references/sources.md) for provenance or compatibility questions.
