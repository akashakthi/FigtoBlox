# FigtoBlox Design Suite — implementation master plan

**Status** [P8.1–P8.6](PHASE8.md) implemented and tested locally. Advanced ZIP modules remain experimental pending live acceptance. P7.1–P7.5 implemented. The [teammate walkthrough](PHASE7.md#first-project-and-deliberate-warning) is pending. Phase 6 complete for local setup and preview. Host coverage is listed in the [compatibility table](clients/COMPATIBILITY.md). P5.6 remains preview only. Phase 4 verified in DummyUI and local tests. P3.5 awaits a clean Figma duplicate · **Audience** designers, game developers, AI integrators and maintainers

**Repository** [akashakthi/FigtoBlox](https://github.com/akashakthi/FigtoBlox) · **Starting point** local 1.2 documentation and working tree

**Next task** Live acceptance for Phase 8 and P9.1 internal pilot · [Phase 8 evidence](PHASE8.md) · Previous live checks remain open.

A teammate should be able to start with a game idea or an existing Figma file, use one AI skill to explore layouts, choose a direction, build an editable interface, and verify it in Roblox Studio. A designer who only needs a brief, concept review or prototype should be able to stop there.

[Roadmap](#roadmap) · [Designer workflow](#designer-workflow) · [Mega skill](#phase-2--build-the-figtoblox-ui-mega-skill) · [Figma template](#phase-3--build-the-figma-starter-file) · [Client setup](#ai-client-installation-and-connection-matrix) · [First connection](#first-connection-runbook) · [GitHub delivery](#phase-9--validate-with-teammates-and-release-on-github) · [Resume prompt](#resume-prompt)

## Roadmap

Keep the nine phases independently reviewable. Each numbered checkbox can become one GitHub issue. Work in order within a phase unless the issue identifies a different dependency. Completing the planning document does not complete any checkbox.

| Phase | Result | Depends on | Suggested lead | Exit evidence |
|---|---|---|---|---|
| 1 | Reproducible, shareable baseline | Current source | Maintainer | Clean checkout inventory and package review |
| 2 | One portable `figtoblox-ui` entry point | 1 | Skill author | Routing tests and isolated install |
| 3 | Figma starter file and workflow templates | 2 | UX designer | Duplicateable file and sample flow |
| 4 | Foundations, tokens and component kit | 3 and a chosen concept | UI designer | Bound instances and preview report |
| 5 | End-to-end AI design workflow | 2–4 | Design lead | Worked example, prototype and QA |
| 6 | English README, installer and client guides | 1–5 | Developer experience | Independent setup tests per client |
| 7 | Plugin onboarding and design checks | 6 and pilot findings | Plugin developer | Diagnostic fixtures and live checks |
| 8 | Optional advanced conversion | 4, 5 and stable export contracts | Runtime developer | Versioned mapping tests |
| 9 | Team validation and GitHub release | 1–6 for pilot, included features for release | Release owner | Teammate evidence and release manifest |

**Suggested delivery order.** Finish 1–2 first. Run the discovery and concept steps below on the sample during phase 3. Use the selected direction in phase 4. Phase 5 turns this pilot into a repeatable workflow. After phase 6, run P9.1 as an internal pilot. Prioritize phases 7–8 from that evidence. Ship only tested capabilities. Token compilation and cloud connections can remain experimental without blocking an offline design kit.

### How to work through one task

1. Read the task, prerequisites and linked source. Check the branch, existing changes and current release before editing.
2. Record the task ID, owner, scope, expected artifact and test in a GitHub issue or local work log. Preserve unrelated work.
3. Build the smallest usable example. Capture evidence against the exit condition, including failures and untested surfaces.
4. Link the issue, change, documentation and evidence. Tick only the verified task. Record the next open ID and any decision needed.
5. Use separate reviews for package distribution, Figma changes, live Studio delivery and publication. A planning or review request stays read-only.

### Current source and gaps

| Area | Observed baseline | Follow-up |
|---|---|---|
| Product | [README](../README.md) opens with release history and describes a private tool. [MCP guide](MCP_CONNECTOR.md) describes a local connector. | Make first success the entry point. Move historical details to release notes. |
| Skills | [Catalog](../skills/README.md) lists five working-tree skills. Design system and Figma authoring directories were untracked during the audit. | Compare the release commit to the manifest. A local directory does not reach a fresh clone automatically. |
| Installer | [Single-client setup](clients/README.md) supports separate skill and connector installation. | Verify the active profile in the host after a local install. |
| Version drift | [Preset source](../shared/motion-presets.json) lists 12 entries. Older local guidance and the MCP guide still refer to nine. Local game UI instructions also depend on an extra icon skill. | Generate capability lists from source and make optional resources explicit. |
| Transport | [MCP server](../mcp-server/server.mjs) uses local stdio. [Local bridge](../bridge-local/server.mjs) connects exporter panels and Studio receivers. | Keep the separate WebSocket desktop bridge out of the default tutorial. |
| Distribution | The optional UI Resources collection is [excluded from Git](DISTRIBUTION_REVIEW.md#history-and-operational-boundaries). No root license was found in the audit. | Separate shareable work from private assets and resolve distribution terms before wider access. |
| Fidelity | [Quality review](QUALITY_REVIEW_GUIDE.md) covers diagnostics, preview estimates, receipts and capture comparison. | Keep source, Figma, transport, Studio Play and physical-device evidence separate. |

## Phase 1 — prepare a shareable baseline

**Goal** A clean checkout contains everything advertised for the first local example. No dependency on the author's computer.

- [x] **P1.1 Inventory the release.** Compare tracked files, local edits, installed Codex/Hermes skills, plugin builds, schema, examples and generated files. Record versions and differences in a proposed `docs/RELEASE_INVENTORY.md`. Review the two pending skills, their references, license files and installer edits together. Exclude session logs.
- [x] **P1.2 Define distribution boundaries.** Classify code, documentation, fonts, icons, artwork, upstream skills and fixtures as project-owned, permitted with conditions, internal only or unresolved. Record source, permission, attribution and owner. Keep private libraries, vault content, credentials, personal paths, project-specific scripts and captures out of the shareable package. Review repository history before changing visibility. A release ZIP alone cannot clean a repository's history.
- [x] **P1.3 Standardize names.** Use **FigtoBlox** for the product, **FigtoBlox AI** for the workflow, **FigtoBlox Bridge** for connectivity, **FigtoBlox Design Kit** for Figma assets and **FigtoBlox Docs** for guides. Retain existing plugin IDs, tool names, schema fields and receiver identities until a tested migration exists.
- [x] **P1.4 Separate maintained paths.** Identify production bridge modules, tests, samples, experiments and historical research. Move project-specific scripts only after checking imports. Preserve links or add redirects. Ignore generated logs and keep credentials local. Use a credential-free example by default.
- [x] **P1.5 Establish repeatable checks.** On a clean checkout install locked dependencies, build the exporter, run the MCP suite and installer tests, check plugin artifacts and verify documentation links. Record versions, commands, outcomes and skipped live tests. Confirm the test build does not unexpectedly change release artifacts.

**Exit** A reviewer can reconcile every packaged file to its source and permission, see which features exist in the release commit, and reproduce the no-upload baseline. Flag unresolved items explicitly.

## Designer workflow

This is the user's creative process. It is separate from the engineering roadmap. A design project moves through W1–W10 even if the software is already installed.

| Step | AI work | Required output and decision |
|---|---|---|
| W1 Understand | Read the brief, existing game, documents, assets, constraints and intended audience. | Source list, confirmed facts, assumptions, missing decisions and success criteria. |
| W2 Define | Write a PRD for a product or feature. For a game, start with the GDD, core loop and player context. Link the feature spec to it. | Objectives, actions, scope, priority, non-goals, data ownership and acceptance checks. |
| W3 Direct | Inspect visual references, gameplay environment, tone and existing brand. Identify material, silhouette, density and readability requirements. | Moodboard with provenance and art-direction hypotheses. Keep exact palette and component values open. |
| W4 Map | Break features into actions, screens, information hierarchy, navigation, failure paths and device requirements. | Feature map, user flow, screen inventory and state matrix with stable IDs. |
| W5 Sketch | Explore grayscale wireframes with real labels, content limits, focus order and safe zones. | Compare arrangements cheaply. Resolve missing actions before polishing. |
| W6 Explore | Generate several **layout concept images** from the same brief and content. Show meaningful alternatives and trade-offs. | **Stop for the designer to choose, combine or revise concepts.** Save the choice and rationale. |
| W7 Systemize | Derive color roles, type, geometry, spacing, iconography, materials and motion from the selected concept. | Bound foundations and a representative button, panel and card. Check fidelity before expanding. |
| W8 Compose | Build a representative editable Hi-Fi screen, compare with the selected direction, then extend the approved patterns. | Desktop, mobile, tablet and console arrangements as required. Record intentional differences. |
| W9 Interact | Connect flows, simulate outcomes and test the main task, cancellation, failure and recovery. | Playable prototype, interaction matrix, review findings and fixes. |
| W10 Deliver | Preview export, check the selected receiver, import within scope and verify in Studio. | Handoff with design links, blueprint, asset mapping, receipt, runtime checks and open gaps. |

**Respect the entry point.** An existing approved reference can go straight to a measured audit. A project with an established system reuses it. An audit produces findings without edits. A request for concepts ends at W6. If image generation is unavailable, deliver labeled layout sketches and generation briefs, then record that concept images remain pending. Never silently choose a direction on the designer's behalf.

### Style selection for first-time users

At W3, ask for the user's preferred style in their own words or accept a screenshot, sketch or link. If they are unsure, make two or three small examples showing different visual directions for the same action. Reuse an approved reference without asking twice. Show what changes with their selection. Compare layout concepts at W6. Final palette, tokens and atomic components follow their choice at W7. Test the workflow with a beginner who has no design vocabulary.

### Worked decision example

Use a fictional equipment inventory. Every concept contains the same 24 items, item name, rarity, stat comparison, selected character, Equip action and Close action. Keep the camera context and data stable.

| Option | Structural difference | Question for the designer |
|---|---|---|
| A · Character first | Character centered with equipment around the silhouette | Does avatar identity matter more than scanning many items? |
| B · Inventory first | Dense grid beside a persistent comparison panel | Can players compare two items without losing their position? |
| C · World first | Equipment bench in the game environment with a compact overlay | Does the environment help immersion without hiding stats? |
| D · Compact | Item grid opens a focused detail sheet | Is one extra step worth the larger touch targets? |

For each image show the intended reading order, strongest action, mobile adaptation, asset cost, likely export fallback and principal UX risk. A color swap does not count as another layout. Record the selected option, elements borrowed from others, rejected details, unresolved risks and the next artifact. Reopen the choice only if a new constraint changes the design.

## Phase 2 — build the figtoblox-ui mega skill

**Goal** Give the user one skill name. Load only the references needed for the current task. Keep platform-specific installation instructions outside the skill.

- [x] **P2.1 Define the entry point.** Write `skills/figtoblox-ui/SKILL.md` with a concise name, description, mode selection, required inputs, workflow, stop conditions and evidence rules. Document the minimum supported skill format. Keep optional UI metadata client-specific.
- [x] **P2.2 Merge knowledge deliberately.** Map each existing skill to a maintained reference. Keep compatibility paths for existing users during migration. Generate portable bundles from the same source. Record upstream terms and remove dependency on personal vault paths.
- [x] **P2.3 Implement modes.** Support Discover, Plan, Explore, Design System, Design, Prototype, Review, Improve, Export, Verify and Full Workflow. Map plain-language requests to these modes. A design request does not imply Studio delivery or asset upload.
- [x] **P2.4 Add project memory files.** Use a project-owned brief, decision log, screen inventory and verification report. Store accepted direction, design IDs, last completed step, unresolved questions and next task. Refresh transient session and receiver IDs before live work. Keep private records out of public bundles.
- [x] **P2.5 Test routing.** Run positive and negative prompts in a fresh workspace with only the packaged skill. Check missing references, optional providers, stale decisions, scope changes, unsupported requests and offline behavior.

### Phase 2 evidence

The [portable skill](../skills/figtoblox-ui/SKILL.md) and [installation guide](../skills/README.md) are available in the working tree. Run `python scripts/package_ui_skill.py` for the internal ZIP. The package includes 18 reachable files. The client installer also retains the five compatibility skills.

| Check | Observed result |
|---|---|
| P2.1–P2.2 | Rebuilt the ZIP from the extracted skill. Bytes matched. Required links resolved. An unlinked private note stayed out and removing the brief template failed the build. |
| P2.3–P2.5 | Isolated tests exercised 11 modes, English and Indonesian prompts, style and layout decisions, unavailable image tools, stale choices, review-only scope and unsupported work. A temporary client home received the same package twice without duplicate backups. These checks exercise the helper and files. Cross-client model behavior still needs validation. |
| UI animation | The five [motion examples](../skills/figtoblox-ui/references/roblox/motion.json) passed MCP validation and a round trip through the built exporter with simulated Figma nodes. Button samples returned to rest. Studio Play, physical touch and controller behavior still need live checks. |
| Bridge | Headless Edge passed simulated OFF retries, late registration, reconnect, failed polling, delayed settings, stale results and rapid toggling. An isolated Node process launched and reused the real local service without uploads. [Recovery guide](MCP_CONNECTOR.md#bridge-startup-and-recovery). |
| Live read-only check | Two panel sessions for one file were listed. The older session stopped responding. The current session answered an exact document and session probe in about 2.8 seconds. A live panel reload and toggle cycle remain unverified. No design edits, Studio sends or uploads were made. |
| Regression | On the local working tree over f4e71f2, `python scripts/check_phase1.py --worktree` passed 56 Node tests, 6 Python tests, SHOP01 and both plugin builds. This is internal test evidence. No release or installation on teammate machines was performed. |

**Offline walkthrough.** Example brief INV-01 asks players to compare Reef Blade with the equipped item and recover if Equip fails. On desktop, compare an item grid with persistent stats against a character-first layout. On touch, keep the selected item visible while the detail sheet opens. Stop for the layout choice. In review mode, flag an ambiguous locked state without changing the design. If no Figma session replies, hand off a motion map for Equip_button and Inventory_panel and leave live delivery pending.

Proposed package layout, with each directory created only when it has useful content.

```text
skills/figtoblox-ui/
  SKILL.md
  agents/openai.yaml                 optional client metadata
  references/
    workflow/                        discovery, PRD/GDD, UX, concepts, handoff
    knowledge/                       perception, composition, typography, color
    figma/                           organization, layout, components, prototypes
    platforms/                       desktop, phone, tablet, console
    patterns/                        game screens, states and interaction recipes
    styles/                          optional visual profiles
    roblox/                          connection, export, motion, runtime, QA
    review/                          critique, scoring, device and export checks
  assets/templates/                  reusable project documents and examples
  scripts/                           only validated, deterministic helpers
```

### Source ownership and conflict resolution

| Existing material | Retain | Adaptation rule |
|---|---|---|
| [FigtoBlox](../skills/figtoblox/SKILL.md) | Session selection, sizing, motion, delivery and receipt handling | Verify capabilities against the exporter, schema, runtime and tool responses. |
| [Game UI/UX](../skills/game-ui-ux/SKILL.md) | Game context, input, states and visual QA | Make visual generation conditional on scope and available tools. |
| [Juice Animation](../skills/juice-animation/SKILL.md) | Interaction timing, cancellation and reduced motion | Query available presets. Identify game-specific runtime work. |
| `figtoblox-design-system` and `figtoblox-figma-authoring` | Tokens, component specimens, editable layers and export constraints | Carry approved references and licenses into the bundle after P1.1. |
| `roblox-gdd`, LihFolk UI, Figma and UI Builder | Player decisions, grouping, safe areas, controller flow, component anatomy and QA | Author original portable guidance. Keep private source files optional. FigtoBlox suffixes govern exports. |
| Casual, RPG, Wave, arcade and icon skills | Art-direction comparisons, icon inventory and material recipes | Load a style only when it fits the project. Prefer approved project artwork and avoid unrelated regeneration. |

Project requirements determine the experience. The approved reference determines visual intent. The current exporter determines technical support. If these conflict, show the limitation and a feasible trade-off before changing the design.

### Knowledge syllabus and practical checks

| Module | Teach | Check on a real screen |
|---|---|---|
| Product and game design | Vision, personas, player motivation, core loop, progression, economy, monetization, stories, priorities, acceptance criteria | Each screen serves a documented player task. |
| UX research and navigation | Journey map, sitemap, information architecture, task flow, decision tree, progressive disclosure, usability testing, heuristics | Follow the main task, a failure and the return path. |
| Psychology | Hick, Fitts, Jakob, Miller, Doherty, Von Restorff, Zeigarnik, peak-end, serial position, affordances and recognition | Explain a concrete design decision. Avoid treating heuristics as universal numeric laws. |
| Gestalt | Proximity, similarity, common region, figure-ground, continuity, closure, connectedness, symmetry and common fate | A player can tell which price, reward and action belong together. |
| Composition | Golden ratio, rule of thirds, Fibonacci, optical center, balance, scale, weight, contrast, negative space, depth and reading patterns | Compare compositions against scan speed and gameplay visibility. Use ratios where useful. |
| Grid and rhythm | 4/8-point spacing, columns, margins, gutters, modular grids, baselines and optical corrections | Align the dense and sparse versions of the same panel. |
| Color | Hue, saturation, value, temperature, harmony, optional 60/30/10, gradients, surfaces, contrast, accessibility and semantic roles | Selection, rarity, cost and danger remain distinct without relying on hue alone. |
| Typography and content | Pairing, hierarchy, modular scales, weight, tracking, leading, alignment, numerals, localization, truncation, fallback and microcopy | Test long translations, large counters, mixed weights and the mapped Roblox font. |
| Art direction | Reference provenance, shape language, silhouette, material, light, texture, ornament, illustration, icon family and density | Compare a button, panel and card to the chosen reference at normal and thumbnail size. |
| Figma craft | Pages, sections, nested frames, Auto Layout, grids, wrap, min/max, constraints, masks, vectors, variables, modes, styles, properties, variants, slots, instance swaps and prototype reactions | Change a token and a component property. Check downstream instances and export results. |
| Game UI patterns | Combat HUD, reticle, skills, bosses, inventory, shop, rewards, quests, collection, social, matchmaking, FTUE, dialogue, loading, results and world-space UI | Document hierarchy, live data, states, occlusion, input and common mistakes per pattern. |
| Motion and accessibility | Feedback, interruption, reduced motion, large text, focus order, redundant cues, safe areas and performance | Repeat inputs rapidly, close mid-transition and navigate without a pointer. |

**Exit** The installed skill can produce a brief offline, stop after multiple concepts, audit an existing file without edits and explain why a live export is unavailable. A clean install resolves every required reference without the original developer's home directory.

## Phase 3 — build the Figma starter file

**Goal** A new designer can duplicate the file, identify its status and navigate from a feature requirement to an exportable screen.

- [x] **P3.1 Create two starter layouts.** Offer one compact page with the same ten groups as sections. Offer the full page map below for larger projects. Use sections for small features and omit irrelevant pages.
- [x] **P3.2 Create navigation and status conventions.** Add cover thumbnail, quick links, owner, date, status legend, version, platform badges and prototype entry. Use Draft, In Review, Approved, Implemented and Verified with explicit meanings.
- [x] **P3.3 Create reusable planning templates.** Supply editable PRD, GDD, feature map, user flow, state matrix, wireframe, concept comparison, change log and decision record. Link to maintained source documents instead of maintaining conflicting copies.
- [x] **P3.4 Run W1–W6 for the equipment inventory.** Demonstrate one primary path, locked item, pending operation, rejected action and return to the same selection. Collect the designer's choice before finalizing the kit.
- [ ] **P3.5 Validate duplication.** Duplicate into a clean workspace. Verify page links, prototype starts, fonts, variables, local components and missing-library warnings. Record how to relink optional dependencies.

### Phase 3 evidence

The [City Watch starter](../templates/figma-starter/README.md) builds two layouts from one source. Use the [sample PRD](../templates/figma-starter/PRD.md) and the route map on 06. Anime art direction was chosen after a first review. The Bag example uses categories, 24 slots and a persistent comparison panel. Three concept layouts remain available for review. The original reference screenshots are excluded.

- **P3.1 and P3.2** · Both layouts have 82 frames, a cover, status legend, local links and two prototype entries. Tests check the page list against this table and check all destinations.
- **P3.3 and P3.4** · Editable planning boards, five Lo-Fi and five Hi-Fi device drafts, raised button examples and 32 connected prototype states. Edge exercised the main paths, negative outcomes, filters, settings, Daily, Claim Reward and Shop in the local preview.
- **P3.5 in progress** · The ZIP was unpacked and checked in isolation. A simulated Figma API exercised clean builds, stale links, missing fonts, remote components and rollback. The original DummyUI file passed all 82 board checks, including its thumbnail and two flow starts. Inspect the independent duplicate for missing libraries, crops, font rendering and fidelity in Present. Run Check this copy in the duplicate. Verify the public view link signed out before adding it to the README.

| Pages | Required material in the full template |
|---|---|
| 🖼️ 00 - Cover & Overview | Cover, navigation, owner, status, brief, PRD and GDD |
| 🎨 01 - Moodboard & References | Art direction, references, attribution and alternative concepts |
| 🔀 02 - User Flow & IA | Feature map, information architecture, routes and recovery |
| 📐 03 - Wireframes & Safe Zones | Lo-Fi, device sketches, insets and orientation |
| 🎨 04 - Foundations | Color, typography, spacing, iconography, effects and motion |
| 🧩 05 - Components (UI Kit) | Components, states, live specimens, comparison and empty patterns |
| ✨ 06 - Hi-Fi UI Screens | Desktop, both phone orientations, tablet and console together |
| ▶️ 07 - Interactive Prototype | Named starts, playable routes, overlays, interaction states, motion and usability tests |
| 📦 08 - Dev Handoff & Specs | Roblox export, asset library, bindings, developer notes, QA and changelog |
| 🧪 99 - Sandbox & Archive | Experiments and retired directions with reasons and replacement links |

Use one page with sections for small features. Default to at most ten pages for the full kit. Keep device and state variants together. Avoid blank separators.

### Minimum template fields

- **PRD/GDD** — objective, player context, loop, problem, user story, requirements, data source, scope, dependencies, failure modes and acceptance criteria.
- **Art direction** — reference IDs, tone, silhouette, material, lighting, color roles, type, density, motion, must-keep details and exclusions.
- **Screen inventory** — feature ID, screen ID, device, entry, primary action, data owner, states, exit, prototype link and export root.
- **Flow** — actor, trigger, decision, response, failure, recovery, Back behavior, restored selection and test case.
- **Decision log** — options, selected direction, reviewer, date, reason, affected screens and next milestone.

**Exit** A reviewer can trace `INV-01 → Browse → Select → Compare → Equip → Pending → Success / Error → Return` through the file. A duplicate remains usable without private libraries.

## Phase 4 — create the design system and component kit

**Goal** The selected concept becomes an editable, testable system.

- [x] **P4.1 Extract foundations.** Mark values as measured, normalized or proposed. Define color roles, type scale, spacing, grid, icon sizes, stroke, radius, depth, materials, motion and layering. Record Roblox font fallback and visual impact.
- [x] **P4.2 Bind tokens.** Build primitive values, semantic aliases and component exceptions. Add modes only for actual themes. Inspect bindings and verify propagation by changing a test variable in a duplicate.
- [x] **P4.3 Build atomic components.** Start with one button, panel and item card. Validate a normal instance in FigtoBlox before scaling up. Use meaningful properties and variants. Avoid unused combinations.
- [x] **P4.4 Document and test patterns.** Include anatomy, role, properties, state rules, content limits, examples, interaction, accessibility, native/raster boundary and runtime mapping. Test long text, large values, empty and full grids.
- [x] **P4.5 Validate naming and structure.** Audit duplicate names, accidental tags, generic layers, detached instances, literal colors, font fallback, unbounded scroll and flattened controls. Preserve existing node identity when improving a live design.

| Level | Example |
|---|---|
| Primitive → semantic → optional component | `blue/500` → `color/action/primary` → `button/primary/fill` |
| Atoms | Icon, label, button, badge, divider, checkbox, toggle |
| Molecules | Currency display, search field, stat row, price control |
| Organisms | Item card, inventory grid, quest list, shop header |
| Templates | Grid and details, centered dialog, comparison sheet |
| Screens → flows | Inventory → compare equipment → equip → result |

### Naming and editable export rules

| Object | Example | Rule |
|---|---|---|
| File and page | `Skybound — Game UI`, `06 - Hi-Fi UI Screens` | Use product and purpose, then numbered pages. |
| Section and screen | `Inventory / Equipment`, `Inventory / Default` | Keep review labels separate from the exported layer name. |
| Component and variant | `Button/Primary`, `Size=Medium, State=Focused` | Expose label, icon visibility and icon swap using properties. |
| Variables and styles | `color/text/primary`, `Heading/Large` | Use stable roles and bind actual values. |
| Export root and children | `InventoryScreen`, `ItemDetails`, `Quantity` | Use semantic PascalCase. Reserve underscores for supported tags. |
| Interaction | `Equip_button`, `Shop_panel`, `OpenShop_button_open:Shop`, `Close_button_close` | Check target identity, exported class and behavior. A `btn_` prefix alone is insufficient. |
| Layout and artwork | `Items_scroll`, `Stats_list`, `ItemCards_grid`, `Artwork_img`, `Guides_exclude` | Confirm the blueprint. Keep live text and hit targets outside baked groups. |

```text
InventoryScreen
  Header
    Title
    Close_button_close
  Content
    Items_scroll
      ItemCard01
        Artwork_img
        ItemName
        Quantity
    ItemDetails
      StatRows_list
      Equip_button
        Label
```

Use bounded scroll viewports, intentional Hug/Fill/Fixed sizing and regular grid cells. Test the first and last item, trailing padding and dynamic content. Record which layout policy preserves the required behavior. Export the intended instance or screen, excluding documentation and component grids.

**Exit** A reviewer can update one token and one component, see linked instances change, and inspect a preview with the intended editable classes, layout and documented fallbacks.

### Page consolidation and visual review

- [x] Merge 33 original topics into ten pages in DummyUI. Preserve all 93 top-level node IDs, the thumbnail, links and both flow starts. Remove only the 23 empty pages.
- [x] Apply the same map to the starter, documentation and skills. Compact keeps ten sections on one page. Add checks for overlaps, page counts and prototype destinations.
- [x] Review the [HUD](images/city-watch-hud.png), [Daily](images/city-watch-daily.png) and [Victory](images/city-watch-victory.png) captures. Use a transparent menu atlas, dedicated hero crops, ink outlines, halftones and separate editable text. Keep the interactive example on 07.

### Phase 4 evidence · City Watch

- **Foundations and components** · The [component guide](../templates/figma-starter/SYSTEM.md) covers the measured Bag draft, normalized roles and proposed runtime feedback. At the end of Phase 4, DummyUI contained 29 system variables, four text styles, six button states, four item states, interchangeable glyphs and an equipment panel. The comparison row is on 05.
- **Propagation** · A temporary component copy and a separate two-variable collection changed the linked face from gold to blue. The instance also inherited the master opacity of 0.55 while the original gold stayed intact. Both temporary resources were removed. This did not test whole-file duplication.
- **Preview before expansion** · A regular Equip instance produced a TextButton with an editable Oswald Bold TextLabel. The [equipment pattern](images/city-watch-equipment.png) produced 157 nodes including 26 TextButtons, 43 TextLabels, a ScrollingFrame, native six-column grid and vertical list. The three shadow warnings describe separate silhouettes. No font fallback warning appeared. The live preview predated the centered-pivot scroll fix. The rebuilt exporter passed the exact-fit and overflow fixtures locally. Recheck after reloading the plugin.
- **Audit** · The library and patterns passed the structure audit across 41 instances, 31 controls, 24 slots, 74 labels and 258 solid paint bindings. Verified the empty filter state, long text, 999,999,999 credits, 9,999 units and the final row. The separate flat study on 08 has unique export names. Prototype mockups and worksheet examples retain independent styling.
- **Interactions** · Five actions now open Figma overlays. Cancel and close dismiss the applicable dialogs. Readback confirmed hover and press variant reactions. The [HUD](images/city-watch-hud.png) and [button states](images/city-watch-buttons.png) are Figma captures. Present, runtime motion, Studio import and device tests are outstanding.

## Phase 5 — make the AI workflow repeatable

**Goal** Demonstrate W1–W10 on a real, reviewable example. A teammate can repeat the process with a different art direction.

- [x] **P5.1 Write the prompt cookbook.** Include starting from scratch, continuing an approved file, auditing a reference, generating alternatives, choosing a hybrid, revising one component, prototyping, exporting and resuming. Specify expected outputs and where to stop.
- [x] **P5.2 Build the representative Hi-Fi screen.** Use the approved kit and actual instances. Compare against the chosen image at source size and thumbnail scale. Fix composition and legibility before adding detail or expanding to other screens.
- [x] **P5.3 Adapt by platform.** Produce the required variants and document reflow, safe zones, scroll behavior, focus order, shortcuts, glyphs and alternate inputs. Test input changes independently of screen dimensions.
- [ ] **P5.4 Prototype complete tasks.** Wire overlays, opening and closing, selection, tabs, confirmation, scroll retention, cancel, retry and focus restoration. Read back reactions and exercise the flow in Figma Present. Label simulated outcomes.
- [x] **P5.5 Review and revise.** Capture issues by screen, severity, observed problem, player impact, fix and retest. Run the rubric below. Compare an alternative genre to catch a hardcoded default style.
- [ ] **P5.6 Deliver one vertical slice.** Preview a screen, send to an authorized test receiver, verify the receipt, inspect the hierarchy, compare matched captures, exercise controls in Play, reimport and check developer children. Document runtime work still required.

### Phase 5 evidence · City Watch

Design lead · local main worktree · Windows. Use the approved Bag direction and existing DummyUI pages. Check the prompt package, native instances, device layouts, playable routes, rubric and a scoped Studio delivery independently.

- P5.1 · [Nine prompts](../skills/figtoblox-ui/references/workflow/cookbook.md) with explicit outputs and stopping points.

- P5.2 · [Bag](images/city-watch-bag.png) and [desktop](images/city-watch-desktop.png) checked at full size and 25%. Phase 5 expands the collection to 37 variables. The [atomic button matrix](images/city-watch-actions.png) contains six intents, seven states and six feedback pairs. The file now has 114 boards across the same ten pages.
- P5.3 · [Eight viewport measurements and input tests](../templates/figma-starter/WORKFLOW.md). Keyboard, mouse, emulated touch and synthetic gamepad events tested independently of viewport size.
- P5.4 · The latest DummyUI readback reached 32 screens from the HUD. It found 238 click targets and 241 Dissolve routes, including four conditional returns on the Item Locked X. All 30 dialog examples across Hi-Fi and Prototype share the Close master. The [overlay guide](../skills/figtoblox-ui/references/figma/overlays.md) records the example values. Local preview handlers passed. Visual playback in Figma Present remains unverified.
- P5.5 · [Review, fixes and genre comparison](../templates/figma-starter/WORKFLOW.md#review-findings). No overall acceptance score until remaining live checks pass.
- P5.6 · Preview only per owner. Equipment_panel produced 157 nodes, 27 images and three shadow warnings. No uploads, Studio transfer, receipt, Play or reimport. Defer these steps until requested.

### Platform and state test matrix

| Target | Suggested starting viewports | Critical checks |
|---|---|---|
| Desktop | 1366×768, 1920×1080, 2560×1080 | Mouse, keyboard, shortcuts, Escape, hover-independent actions and ultrawide anchors |
| Phone landscape | 667×375, 844×390, 932×430 | Thumb reach, notch on both sides, jump/stick zones, tap spacing, drag versus activation |
| Phone portrait when supported | 390×844 | Reflow, detail sheets, virtual keyboard, Back, scrolling and orientation changes |
| Tablet | 1024×768 | Touch targets, whitespace, split panes and connected controllers |
| Console / TV | 1920×1080 at viewing distance | Initial focus, directional traversal, selection visibility, scroll-to-focus, confirm, Back and restored focus |

Start with a proposed internal floor of 44 drawn pixels for touch targets, 8 pixels between adjacent targets and 12 drawn pixels for the smallest text. Measure after scaling. Adjust for audience, reading distance, platform and usability findings. Record the actual measurements. Test large text, non-color cues, reduced motion and rapid input. Emulator and physical-device results occupy separate rows.

For each applicable control, cover default, hover, focused, pressed, selected, disabled and locked. For data-driven features add loading, skeleton, empty, pending, success, error, offline, insufficient currency, owned, claimed and expired where meaningful. Document the trigger, visible response, allowed next actions, data owner and recovery for each state.

### Design critique and acceptance

Reject generic decoration that competes with gameplay, inconsistent lighting or icon families, arbitrary token values, weak grouping, invented features and identical hierarchy across unrelated games. Require an observable reason for every critique. A decorative gradient is appropriate when it supports the chosen material and contrast.

| Review dimension | Points | Evidence |
|---|---:|---|
| Art direction | 15 | Side-by-side reference and screen |
| Visual hierarchy | 15 | Primary task identifiable at a glance |
| Layout and spacing | 10 | Grid, alignment and safe-area review |
| Typography | 10 | Real labels, counters and fallback test |
| Color and contrast | 10 | Contrast review and redundant state cues |
| Component consistency | 10 | Instance and token inspection |
| UX and interaction | 10 | Completed task and recovery path |
| Responsive design and accessibility | 10 | Platform results and outstanding gaps |
| Roblox export readiness | 5 | Blueprint and warning review |
| File organization | 5 | Navigable pages, names and handoff |
| **Total** | **100** | **Proposed internal target of 85 or higher** |

Use the full score only when all categories were reviewed. For partial work, report evidence and untested categories separately. A lost action, unreachable focus, clipped critical text, flattened interactive element or wrong destination blocks acceptance regardless of score.

### Starter prompts for the future README

**Explore**

> Use FigtoBlox UI for a fantasy equipment inventory. Read the GDD and existing visual references. Map the player flow and sketch low-fidelity layouts. Generate four structurally different concept images using the same item data. Explain trade-offs for touch and controller. Stop for my selection before creating tokens or editing Figma.

**Continue after selection**

> Use concept B with the character framing from A. Record that decision. Build foundations, a primary button, a panel and an item card in the designated Figma file. Check variable bindings and preview one instance. Show the comparison before expanding the kit.

**Prototype and review**

> Create desktop, phone landscape and console versions of the selected flow. Prototype equip, cancel, rejection and retry. Check focus restoration, scrolling and long item names. Report which checks you completed in Figma and which require Studio.

**Inspect only**

> List connected Figma documents. Identify the named file and its current session, inspect the selected frame and preview its blueprint. Report font, layout and raster warnings. Leave Figma and Studio unchanged.

**Exit** The package contains a complete example with decision history, source links, component specimens, device designs, prototype, review and handoff. A second designer can explain how the selected direction shaped the output.

## Phase 6 — publishable English documentation and per-client setup

**Goal** A first-time user can choose a client, install the workflow, understand its limits and reach a verifiable first result. Write and test these guides before linking them from the live README.

- [x] **P6.1 Package the skill.** Generate one versioned folder, host-compatible upload archives and a plain Markdown prompt pack from the same source. Include required references and allowed templates. Test archive roots, relative links, encoding, checksums and absence of private content.
- [x] **P6.2 Improve the installer.** Add independent client selection, skill-only and connector-only modes, dry-run, setup diagnostics, version reporting, repair, upgrade and uninstall. Preserve unrelated settings and detect duplicate skill copies. Back up changed config, validate before writing and roll back partial failures. Never require another AI client.
- [x] **P6.3 Build the client guides.** Cover each row below with prerequisites, tested app version, OS, exact skill placement or upload, connector settings, reload, first prompt, expected status, recovery, upgrade and removal. Distinguish capabilities provided by the host from results tested with FigtoBlox.
- [x] **P6.4 Rewrite the root README in English.** Keep a short first-run path, screenshots from the actual release and direct links to detailed guides. Preserve useful existing documentation and separate plans, release history and legacy research.
- [x] **P6.5 Ship two tutorials.** Start with a no-key Settings panel using editable labels and controls. Follow with the full Inventory example. Show the expected output after each action, including a screenshot of the selected target and resulting hierarchy.
- [x] **P6.6 Test installation in isolation.** Use clean profiles, paths with spaces, a single installed client, missing dependencies, existing unrelated MCP servers, duplicate installs, interrupted updates and uninstall. Verify a second installation makes no unexpected changes.
- [x] **P6.7 Record compatibility.** Track skill discovery, reference loading, image capability, tool discovery, Figma roundtrip, preview, import, receipt, Play and uninstall individually for each client. Attach tested version and date. Use Verified, Partial, Untested or Unsupported per capability.

### Two onboarding paths from one clone

Use [Start here](START_HERE.md) as the manual and AI-assisted baseline. P6.2 must support a single natural-language setup request after cloning. Detect the OS and active AI client, validate prerequisites, install selected skills and MCP, build or locate both plugins, reuse a healthy bridge and verify a Figma selection and Studio test receiver. Explain and resume after unavoidable login, plugin import or permission steps. Preserve existing work and keep uploads off. P6.5 must cover the same outcome with step-by-step manual instructions. Test both paths on clean profiles, including a user with no second AI client. P7.1 should surface the same readiness checks in the panel.

### GitHub README outline

| Order | Reader question | Required answer |
|---|---|---|
| 1 | What does it do? | One sentence, real Figma-to-Studio comparison, supported workflow and current limitations |
| 2 | Which route should I use? | Skill only, local AI + MCP, manual JSON/ZIP, or optional hosted integration |
| 3 | What do I need? | Tested clients, OS, prerequisites, optional credentials, repository access and release link |
| 4 | How do I install? | Release download for designers, source checkout for contributors, per-client skill and connector links |
| 5 | How do I connect? | Start bridge once, open exporter, select document/session, verify Studio and preview |
| 6 | How do I use AI? | First copyable prompt, concept selection, expected artifact and next step |
| 7 | How do I send safely? | Receiver selection, upload defaults, export warnings, import policy, receipt and recovery |
| 8 | What if it fails? | Symptom table, diagnostics, update, uninstall, backup and restoration |
| 9 | Where do I go deeper? | Folder tree, architecture, naming contract, API, templates, contribution guide, licensing and changelog |

Proposed documentation paths under `docs/` include `getting-started/`, `clients/`, `design/`, `ai/`, `developers/`, `examples/` and `releases/`. Keep one authoritative connection runbook. Link to it from every client guide. Keep the README and supported commands synchronized in the same change. Do not advertise a global npm command until a package and executable exist.

### AI client installation and connection matrix

The [client guides](clients/README.md) distinguish provider capabilities from [tested results](clients/COMPATIBILITY.md). Recheck official instructions before each release.

| Client guide | Install the workflow | Connect tools and prove it works |
|---|---|---|
| `clients/claude-code.md` | Copy the complete folder to `.claude/skills/figtoblox-ui/` for a project or `~/.claude/skills/figtoblox-ui/` for personal use. Confirm discovery with a planning prompt. [Claude Code skills](https://code.claude.com/docs/en/skills) | Register the local Node entry point using the [Claude Code MCP guide](https://code.claude.com/docs/en/mcp). Check server status and list documents from Claude Code. |
| `clients/claude.md` | Upload the reviewed skill ZIP in the available Skills interface. Confirm account and organization permissions. [Claude skills](https://support.claude.com/en/articles/12512180-use-skills-in-claude) | Test [Claude Desktop local MCP](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop) separately. Evaluate a desktop extension if useful. For browser-only sessions offer planning and file exchange until a supported remote route has been tested. |
| `clients/chatgpt.md` | Where enabled, use Skills → Add → Upload from your computer. Test the packaged format and reference access. Offer the prompt pack if uploads are unavailable. [ChatGPT Skills](https://help.openai.com/en/articles/20001066-skills-in-chatgpt) | Evaluate an authorized [custom MCP connection](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) using a compatible remote server or [Secure MCP Tunnel](https://developers.openai.com/plugins/deploy/connect-chatgpt) where available. Start with inspection only. Keep manual file exchange usable without connector access. |
| `clients/codex.md` | Test `.agents/skills/figtoblox-ui/` at project scope or `~/.agents/skills/figtoblox-ui/` at user scope. Detect the existing installer location and avoid duplicate discovery. [Codex skills](https://developers.openai.com/codex/skills/) | Document the current TOML target and supported local stdio setup using [Codex MCP](https://developers.openai.com/codex/mcp/). Reload and verify in a new session. |
| `clients/antigravity.md` | Install in workspace `.agents/skills/figtoblox-ui/` or the supported personal location. Explain local and remote environments separately. [Antigravity skills](https://antigravity.google/docs/skills/) | Use MCP Servers to locate the active configuration, add the local stdio entry and check the tool list. Verify the exact App, IDE or CLI used. [Antigravity MCP](https://antigravity.google/docs/mcp/) |
| `clients/hermes.md` | Preserve current home overrides and install the bundle under the selected Hermes skills directory. Verify that all references resolve. | Preserve unrelated YAML settings. Test the current [installer](../scripts/install_mcp.py) in a fixture and the new Hermes-only path in a clean profile. |
| `clients/custom-ai.md` | For compatible agents, load the whole skill folder. Otherwise supply a project brief, mode instructions and relevant Markdown references. | For local stdio launch the Node entry point, initialize MCP, list tools and issue a read-only probe. For HTTP-only hosts evaluate an approved MCP adapter. For chat-only tools exchange briefs, screenshots and handoff files manually. [MCP transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) |

#### Configuration examples to validate

The following paths are examples. Replace them with the local absolute paths. Merge only the named entry into the client configuration. A remote host cannot resolve a path on a teammate's workstation.

```json
{
  "mcpServers": {
    "figtoblox": {
      "command": "C:/Program Files/nodejs/node.exe",
      "args": ["C:/Projects/FigtoBlox/mcp-server/server.mjs"]
    }
  }
}
```

For Claude Code, test this local registration form in the desired project and document the chosen scope.

```powershell
claude mcp add --transport stdio figtoblox -- node "C:/Projects/FigtoBlox/mcp-server/server.mjs"
claude mcp list
```

For Codex, test the equivalent TOML with the active profile.

```toml
[mcp_servers.figtoblox]
command = "C:/Program Files/nodejs/node.exe"
args = ["C:/Projects/FigtoBlox/mcp-server/server.mjs"]
```

**Hosted integrations.** The skill supplies design instructions. The MCP connection supplies tools. Keep the bridge on loopback. Port 8790 serves the bridge protocol and cannot be pasted into a hosted MCP form as a working MCP endpoint. Before offering hosted access, test workspace permissions, identity, revocation, isolated user sessions, approved tool exposure and logs. Restrict arbitrary Figma execution, upload and Studio writes until explicitly enabled for the intended deployment. Never distribute a shared creator key.

### First connection runbook

This source-checkout path documents the current architecture for future tutorial testing. A packaged designer release should avoid source build steps when the required artifacts are bundled.

```text
Local AI client → MCP over stdio → mcp-server/server.mjs
                                      ↓
                              bridge-local/server.mjs
                              127.0.0.1:8790
                                ↙          ↘
                      Figma exporter      Studio importer
                      document/session    receiver/receipt
```

1. Obtain repository access if needed. Use GitHub's normal authentication or an approved release archive. Never place a token in a copyable clone command. Use Node.js 20+ for the combined local stack. Use Python 3.11+ for the installer and PyYAML for the Hermes connector.
2. Prepare a source checkout. Skip cloning if already inside the intended checkout.

```powershell
git clone https://github.com/akashakthi/FigtoBlox.git
Set-Location FigtoBlox
npm ci --prefix bridge-local
npm ci --prefix mcp-server --ignore-scripts
node figma-plugin/build.mjs
```

3. Follow the [client guide](clients/README.md) for the chosen profile. Review the dry run, apply the installation and reload that client.
4. Check whether a healthy bridge already owns port 8790. If absent, run `node bridge-local/server.mjs` once in a dedicated terminal. Keep it running. The AI client launches the stdio server separately.
5. In Figma Desktop import [the exporter manifest](../figma-plugin/manifest.json) as a development plugin. Open the intended test file, run **FigtoBlox — Roblox UI Bridge**, enable Bridge and keep the panel open. Select the sample frame.
6. From a second terminal at the repository root run the probes below. Replace sample IDs with the exact values from the first response.

```powershell
node mcp-server/probe.mjs
node mcp-server/probe.mjs --figma --document "<documentKey>" --session "<sessionId>"
```

7. Repeat through the AI client. Call `figtoblox_list_documents`, then `figtoblox_status` with `probeFigma: true` for the exact session, then `figtoblox_inspect_figma`. Save the selected node ID. A successful terminal probe alone does not establish client registration.
8. Run `figtoblox_preview` with explicit sizing and layout settings. Review native nodes, images, fonts, scroll behavior, flattened controls and warnings. Stop here for a Figma-only session.
9. For Studio work on Windows, review and run [the Studio installer](../install-studio-plugin.ps1) or copy the reviewed packaged plugin to the local Studio plugin directory. Reload Studio when safe. Open a test place in Edit mode, open FigtoBlox, allow local HTTP and enable Live Sync and Auto-Sync. Confirm the place and `receiverId`.
10. For an authorized test send, call `figtoblox_send_to_roblox` for the exact target with image uploads off. Save `transferId`, `seq`, `rev` and import code. Poll `figtoblox_transfer_status` for that transfer and sequence. Check the imported hierarchy, capture and Play interaction separately.
11. Teach the offline route alongside live sync. Export a JSON blueprint and optional image ZIP, import the blueprint through Studio and map authorized image IDs manually. Document missing images. Keep optional Open Cloud setup in its own guide with scoped credentials, rotation and local configuration.

### Troubleshooting by symptom

| Symptom | First check | Recovery and evidence |
|---|---|---|
| Skill absent | Folder depth, frontmatter, selected profile and workspace settings | Fix placement, reload, run a planning prompt and confirm an included reference loads. |
| Skill works, no MCP tools | Host capability, active config, Node path and server path | Check client logs and tool listing. Continue offline if the host lacks MCP. |
| Port busy or timeout | Existing listener and bridge response | Reuse a healthy bridge. Identify a stale process before restarting anything. |
| Empty document list or expired request | Exporter panel, Bridge toggle and current session | Reopen the intended panel, relist documents, probe and inspect again. |
| Multiple files or Studio windows | Current document/session, node and receiver identity | Resolve exact IDs and place before any mutation. |
| Write timed out or document busy | Scoped node state and existing operation | Inspect before retrying. Avoid duplicate Figma nodes and repeated sends. |
| No receiver | Studio plugin version, local HTTP, Edit mode and Live Sync | Verify the correct place appears in status. Figma-only work can continue. |
| Pending, failed or superseded | Exact transfer ID and sequence | Pending means queued. Inspect failure details or identify the newer revision. Applied confirms importer acknowledgement only. |
| Incorrect appearance | Fonts, raster warnings, sizing, asset permissions and matching captures | Fix the source or mappings, re-preview and compare equivalent states in Play. |

**Exit** A new user can follow one guide without installing an unrelated client. Each advertised route has an actual tested result or an explicit limitation and fallback. The root README links only to resources present in the release.

## Phase 7 — improve plugin onboarding and design checks

**Goal** A designer can identify a connection, design or export problem from the panel and recover without guessing.

- [x] **P7.1 Setup and diagnostics.** Show installed versions, dependency health, bridge availability, document registration, last roundtrip, Studio identity and last receipt separately. Include reconnect, copyable redacted diagnostics and a link to the relevant guide.
- [x] **P7.2 Guided first project.** Add a sample selector, optional cover and page scaffolding, foundation specimens, device frames and a read-only preview before applying changes. Re-running setup must preserve existing work and avoid duplicate components.
- [x] **P7.3 Design lint.** Flag generic or duplicate names, unsupported tags, missing properties, detached instances, hardcoded colors, inconsistent spacing, missing states, font substitutions, contrast concerns, overflow and small targets. Separate measurable failures from design suggestions.
- [x] **P7.4 Improve export review.** Build on [existing checks](QUALITY_REVIEW_GUIDE.md). Link diagnostics to source nodes. Show expected classes, baked artwork, changed properties, unsupported effects and affected controls. Provide safe previews for fixes and preserve Undo where supported.
- [x] **P7.5 Improve handoff.** Produce an asset dependency report, hierarchy summary, binding checklist and Figma/Studio comparison instructions. Mark generated files, source owners and the effect of reimport.

**Acceptance fixtures** Include a clean panel, duplicate names, two identical file names, an unavailable receiver, an expired session, a bad font, a button inside a baked group, an irregular grid, a clipped long label and an out-of-bounds scroll item. The panel must identify the affected target and useful recovery without modifying unrelated content.

**Exit** Automated checks and live results are recorded separately.

- [ ] A teammate completes first connection and corrects a deliberate design warning using only the panel and [linked guide](PHASE7.md).

## Phase 8 — add optional advanced conversion

**Goal** Reduce repetitive developer work without silently changing runtime behavior. Treat each item as a separately versioned, opt-in capability.

- [x] **P8.1 Publish a compatibility table.** For every feature classify native conversion, raster fallback, metadata only, adapter required or unsupported. Cover variables, styles, variants, layout, fonts, masks, scrolling, interactions and motion. Link to source and fixtures.
- [x] **P8.2 Prototype token export.** Map supported primitive and semantic types into an optional Luau theme module. Define alias resolution, modes, stable names, missing values, collisions and upgrade behavior. Compare output against fixtures and test a round trip through a sample component.
- [x] **P8.3 Map component states.** Start with a single button family. Define default, focus, press, disabled, selected and pending behavior. Test actual input blocking, cancellation and focus restoration. Keep generated presentation code separate from developer-owned scripts.
- [x] **P8.4 Map prototype actions.** Start with open, close, tab and back. Define supported triggers, transitions, scroll retention and unsupported reaction reporting. Add an explicit handoff for custom gameplay actions. Purchases, rewards, ownership and persistence remain with existing game systems.
- [x] **P8.5 Validate responsive and motion behavior.** Compare Scale/Fit, Design, Constraints and Offset. Document measured Hug versus dynamic sizing. Test rapid interruption, reduced motion, idle cleanup and input changes. Require explicit device layouts where reflow is necessary.
- [x] **P8.6 Preserve compatibility.** Version the blueprint and runtime where needed. Test old fixtures, repeat imports, stable identities, developer children, Undo, rollback, asset mapping and unsupported-version messages.

**Exit** Each released mapping has a documented input, expected output, fallback, migration strategy and live evidence. Do not describe general Figma prototype compilation or automatic mobile reflow as supported based on one fixture.

- [ ] **Live acceptance before release.** Record a real Figma export and permitted Studio import, Play, device, reimport and Undo evidence for each proposed mapping. Local simulations cover only the experimental implementation.

## Phase 9 — validate with teammates and release on GitHub

**Goal** A teammate can use the release without the original author's setup or live coaching.

- [ ] **P9.1 Run an internal pilot after phase 6.** Recruit a designer for a skill-only brief and concept choice, a developer for a local Figma-to-Studio sample, and a reviewer for the prototype and handoff. Use fresh profiles. Log time to first result, blockers, help requests and misleading instructions.
- [ ] **P9.2 Triage and repeat.** Treat failures that prevent setup, route to the wrong document, lose work or expose private content as release blockers. Fix the smallest relevant issue, rerun the failed task and retain remaining limitations in the compatibility table.
- [ ] **P9.3 Prepare the GitHub change.** Target [akashakthi/FigtoBlox](https://github.com/akashakthi/FigtoBlox). Confirm the default branch and intended audience. Create a scoped branch and PR when requested. Include the English root README, catalog, skill, allowed examples, installation guides, test evidence and release notes for the actual scope. Review staged files and generated artifacts against P1.2.
- [ ] **P9.4 Prepare release assets.** Produce versioned skill archives, prompt pack, starter template or authorized duplicate link, compatible exporter bundle, Studio plugin, bridge package or source instructions, checksums, attribution and compatibility manifest. Provide a rollback path and previous-version link. Test the downloaded package independently from the working tree.
- [ ] **P9.5 Publish within the approved scope.** Confirm the release commit, audience and rights. After publication verify links, archive contents, installation and one sample workflow from the release. Repository visibility changes, merging and public distribution are separate decisions.
- [ ] **P9.6 Maintain the release.** Assign owners for workflow, Figma assets, plugins and client docs. Recheck client setup after host updates. Track broken steps, drift between installed and shipped skills, new unsupported cases and migration notes.

### Release verification checklist

| Layer | Minimum evidence |
|---|---|
| Package | Clean archive listing, version manifest, provenance and no required personal paths |
| Documentation | Working relative links and anchors, English examples, accurate feature status, tested installation and uninstall |
| Skill | Fresh discovery, successful reference lookup, correct stopping point, offline fallback and no duplicate entry points |
| MCP | Tool listing from the selected AI client, exact Figma roundtrip and targeted inspection |
| Figma | Source capture, design decision, bound component instance, naming audit, working prototype and recorded exceptions |
| Blueprint | Expected editable hierarchy, sizing, font and raster decisions, asset report and warning disposition |
| Studio | Matched receiver, applied receipt, hierarchy, screenshot, reimport and preservation of developer children |
| Play and devices | Actual inputs, focus, scrolling, resize, motion, cancellation, emulator and physical device results labeled separately |
| GitHub | Reviewed diff, release manifest, working download, compatibility table, rollback instructions and unresolved issues |

Use these existing checks as starting points after installing dependencies. Run build-producing tests in a clean validation checkout. Record failures against the same baseline before attributing them to a change.

```powershell
npm --prefix mcp-server test
python -m unittest discover -s scripts -p "test_install_mcp.py"
git diff --check
```

Consult [MCP verification](MCP_VERIFICATION.md), [multi-file behavior](MULTIFILE_FIGMA.md), [polish boundaries](POLISH_GUIDE.md) and [responsive motion verification](RESPONSIVE_MOTION_VERIFICATION.md). Historical results provide context. Every new release needs its own evidence.

**Exit** The exact release candidate passes the promised routes on clean profiles. Unverified clients and devices remain clearly labeled. A teammate can reproduce the sample, locate the workflow and remove the installation without affecting other clients.

## Decisions to record as work proceeds

| Decision | Proposed starting point | Resolve by |
|---|---|---|
| Distribution audience | Internal team pilot with an explicit file allowlist | P1.2 |
| Source of truth | One portable skill with modular references and compatibility paths | P2.2 |
| Design approval | Designer chooses the layout before final palette and component production | W6 |
| First sample | Settings for first connection, Equipment Inventory for full workflow | P3.4 and P6.5 |
| Platform scope | Document Windows first from existing tooling. Add other OS instructions after testing. | P6.3 |
| Hosted AI access | Start with skill-only and manual exchange. Validate a controlled connector independently. | P6.7 |
| Release scope | Ship the tested core first. List advanced mappings individually. | P9.3 |

### Task evidence template

```markdown
### Pn.n — Task title
- Status and owner
- Branch, revision and environment
- Scope and prerequisites
- Changes and artifact links
- Checks performed and observed results
- Unverified areas, blockers and rollback
- Designer decision or review link, where relevant
- Next open task ID
```

## Resume prompt

> Read docs/FIGTOBLOX_UI_MASTER_PLAN.md and inspect the current branch and working tree. Work on the next unchecked task only, or the task ID I explicitly give you. Check prerequisites and preserve unrelated edits. Produce the artifact and evidence required for that task. Update only its verified checklist entries and record what remains untested. End with the next open task ID. Keep designer choices, installation, live writes and GitHub publication within the scope I requested.
