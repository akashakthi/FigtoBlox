# FigtoBlox

Design a game menu in Figma, preview its Roblox hierarchy and import the approved frame into Studio. You can use a local AI assistant or work directly with the plugins.

**First run** · [Setup and design checks](docs/PHASE7.md) · [Preview Settings without a key](docs/examples/settings.md) → [Try the 24-item inventory](docs/examples/inventory.md) · [Send the quick start to a teammate](docs/QUICKSTART_MESSAGE.md)

![City Watch Equipment in Figma beside the selected Roblox blueprint hierarchy](docs/images/preview-inventory.png)

*Figma source and selected rows from the live blueprint preview. Studio rendering and Play still need separate checks.*

## Choose your setup

| I want to… | Start here |
|---|---|
| Plan screens and compare concepts | [Install the skill or use plain Markdown](docs/clients/README.md#build-an-upload-or-prompt-pack). No plugin or key required. |
| Let a local AI inspect Figma | [Codex](docs/clients/codex.md) · [Claude Code](docs/clients/claude-code.md) · [Claude Desktop](docs/clients/claude.md) · [Antigravity](docs/clients/antigravity.md) · [Hermes](docs/clients/hermes.md) · [Custom AI](docs/clients/custom-ai.md) |
| Use web chat | [ChatGPT](docs/clients/chatgpt.md) or [Claude](docs/clients/claude.md) for planning and file exchange. This checkout provides local tools only. |
| Work without AI | [Manual plugin setup](docs/START_HERE.md#path-b--do-the-same-steps-manually) and JSON export with an optional image ZIP. |

Check [tested versions and limits](docs/clients/COMPATIBILITY.md). The Windows source path uses Node.js 20+ with npm for local tools, Figma Desktop for export and Roblox Studio only for import. The optional installer takes Python 3.11+ and needs PyYAML for the Hermes connector.

## Install with AI

[Download the source ZIP](https://github.com/akashakthi/FigtoBlox/archive/refs/heads/main.zip) and extract it, or clone the repository. For packaged builds check [Releases](https://github.com/akashakthi/FigtoBlox/releases).

```powershell
git clone https://github.com/akashakthi/FigtoBlox.git
Set-Location FigtoBlox
```

Open that folder in a local coding assistant and paste this request.

> Read docs/START_HERE.md. Set up FigtoBlox for my current client only. Show me the dry run, preserve existing settings and install the skill and local connector. Build the exporter, guide me through Figma permissions and help me preview Settings. Show me the editable controls and warnings. Keep uploads off and stop before Studio.

For manual installation, [choose one client](docs/clients/README.md) and follow the [connection runbook](docs/START_HERE.md). The local connector starts or reuses the bridge. Open the exporter, enable Bridge and select one frame. Use `node mcp-server/probe.mjs` to find its document and session, then [verify the exact selection](docs/MCP_CONNECTOR.md#check-a-connection).

## From idea to Roblox in six steps

1. **Get the project.** Clone this repository or download its ZIP and extract it. Open the project folder in your AI coding assistant or follow the manual setup below.
2. **Connect your tools.** Install the FigtoBlox UI skill, Figma exporter and Roblox Studio importer. For AI control, connect the local MCP server. Start with a read-only preview.
3. **Describe your game.** Share a list of screens, a game design document (GDD), a UI plan or a short description. Include your preferred style. Browse [Game UI Database](https://www.gameuidatabase.com/index.php) for examples and tell the AI what you like about them.
4. **Choose a layout.** Ask for three concept images using the same content. Pick one or combine details. Make this choice before defining colors, typography and components.
5. **Build in Figma.** Ask for user flows, low-fidelity wireframes, a reusable design system and high-fidelity screens. Add a clickable prototype if useful. Review the layout on your target devices.
6. **Bring it into Roblox.** Select an approved frame. Ask for a FigtoBlox preview, review the warnings and name your test place before requesting import. Use the manual JSON path or another compatible integration if preferred. Check the result in Play.

## Start a design

> Use figtoblox-ui. My game is [short description]. I need [screens] for [devices]. Ask about my style or references first. Show three different layout images and wait for my choice. Then build one editable screen with reusable components in the Figma file I name. Let me review it before expanding the rest.

For an existing project, paste the file link and specify which decisions are already approved. Use [the prompt cookbook](skills/figtoblox-ui/references/workflow/cookbook.md) for revisions, prototype testing and handoff.

## City Watch · Explore a working example

![City Watch HUD with a playable inventory, upgrade, quests and shop](docs/images/city-watch-hud.png)

<!-- city-watch-links -->
[Explore the design file](https://www.figma.com/design/pwcWKmg9GssDEukgneNX6M/DummyUI?node-id=3-11623)
<!-- /city-watch-links -->

[Build the editable starter and offline prototype](templates/figma-starter/README.md) · [Read the sample PRD](templates/figma-starter/PRD.md)

This file is a reference. Adapt it to the project. A small feature can live on one page with named sections. For a larger UI, group related screens by task. Organize the library from tokens and atoms through reusable controls, panels and screens where it helps.

The example follows **00 Overview → 01 References → 02 Flow → 03 Wireframes → 04 Foundations → 05 UI Kit → 06 Hi-Fi → 07 Prototype → 08 Handoff**. Use 99 for experiments and retired work. Try Bag, compare Reef Blade, reject an equip attempt, then retry. The Daily and Shop branches show claim and purchase feedback.

[Try the nine workflow prompts](skills/figtoblox-ui/references/workflow/cookbook.md) · [Inspect the City Watch component system](templates/figma-starter/SYSTEM.md) · [Equipment pattern](docs/images/city-watch-equipment.png) · [Button states](docs/images/city-watch-buttons.png) · [Daily quests](docs/images/city-watch-daily.png)

| Name | What it covers |
|---|---|
| **FigtoBlox** | The product, Figma exporter and Roblox Studio importer |
| **FigtoBlox AI** | Start with [figtoblox-ui](skills/figtoblox-ui/SKILL.md) for style choices, layouts, components, prototypes, UI motion and Roblox handoff. See the [installation guide](skills/README.md). |
| **FigtoBlox Bridge** | The [local service and MCP connection](docs/MCP_CONNECTOR.md) |
| **FigtoBlox Design Kit** | [Compact and Full Figma starter templates](templates/figma-starter/README.md) with local example assets |
| **FigtoBlox Docs** | [Implementation roadmap](docs/FIGTOBLOX_UI_MASTER_PLAN.md), [release inventory](docs/RELEASE_INVENTORY.md) and [distribution review](docs/DISTRIBUTION_REVIEW.md) |

In Figma Desktop, open **FigtoBlox — Roblox UI Bridge**. The separate Figma Desktop Bridge is a legacy integration. Keep existing plugin IDs, MCP tool names, blueprint formats and Studio ownership attributes intact.

## Try the interactive UI kit

[Open the button matrix in Figma](https://www.figma.com/design/pwcWKmg9GssDEukgneNX6M/DummyUI?node-id=11-5844) and select Present. Hover, hold and click an example in the bottom row. Click again to reset. The [Atomic Design guide](skills/figtoblox-ui/references/figma/atomic-design.md) explains how to adapt the components.

![Six button intents and seven states with a live feedback row](docs/images/city-watch-actions.png)

[Bag](docs/images/city-watch-bag.png) · [Desktop adaptation](docs/images/city-watch-desktop.png)

### Try a dialog and its return path

Start at [City Watch / Main HUD](https://www.figma.com/design/pwcWKmg9GssDEukgneNX6M/DummyUI?node-id=3-11654) in **07 Prototype** and select Present. Open **Shop → Buy → X**, then **Buy → Buy → Back to shop**. Watch how the shop stays visible behind the confirmation and result. Open Settings to compare the position and size of Close on a wider panel.

| Shop confirmation | Settings |
|---|---|
| [![Shop confirmation with the shared red Close control](docs/images/city-watch-shop.png)](docs/images/city-watch-shop.png) | [![Settings with the same Close control and navy header](docs/images/city-watch-settings.png)](docs/images/city-watch-settings.png) |
| **Purchase complete** | **Daily reward** |
| [![Training scroll and remaining gold over the shop](docs/images/city-watch-purchase.png)](docs/images/city-watch-purchase.png) | [![Gold and activity earned over Daily quests](docs/images/city-watch-reward.png)](docs/images/city-watch-reward.png) |
| **Equipment result** | **Training victory** |
| [![Equipped blades with separate attack and speed comparisons](docs/images/city-watch-equipped.png)](docs/images/city-watch-equipped.png) | [![Training victory with a gold divider and three reward slots](docs/images/city-watch-victory.png)](docs/images/city-watch-victory.png) |

These captures come from [06 Hi-Fi in DummyUI](https://www.figma.com/design/pwcWKmg9GssDEukgneNX6M/DummyUI?node-id=3-11248). The downloadable starter has its own layout and timings. In the live example, dialogs fade in over 240 ms and out over 180 ms. The [overlay and depth guide](skills/figtoblox-ui/references/figma/overlays.md) shows how to adapt the timing, hit area, gradients and shadows to your game.

**Try this prompt with your own file**

> Use figtoblox-ui to polish my dialogs in Hi-Fi and Prototype. Keep my art direction. Reuse one Close component, match the header gradients and shadows, and fade in and out on every route. Restore the original selection when I cancel. Check each exit and show me the before and after. Stop before Roblox import.

## Prepare an editable handoff

For an optional local experiment, open **Review → Advanced ZIP**, select a theme snapshot, Button/Primary states or panel navigation, then choose **Export ZIP**. Inspect `advanced/report.json` before adding the modules to your project. All three options start off. See the [conversion compatibility table and setup](docs/PHASE8.md) for supported bindings, fallbacks and pending live tests.

Use descriptive names and keep text and controls separate from artwork. For example, use `Equip_button`, `Equipment_panel`, `Close_button_close`, `Items_scroll`, `ItemCards_grid` and `Artwork_img`. Keep the image tag on artwork only. A parent tagged for baking can flatten controls. Inspect the blueprint before sending. See [export review](docs/QUALITY_REVIEW_GUIDE.md) and [responsive layout and motion](docs/RESPONSIVE_MOTION_GUIDE.md).

The example uses simulated outcomes. Your game still owns inventory, rewards, transactions and persistence. Preview, importer acknowledgement and a successful Play test are separate checks.

**Before sending**, review the target place, receiver ID and import policy. Use a test place and check which existing objects would change. Keep [optional image uploads](skills/figtoblox/references/image-uploads.md) off unless requested. Save the transfer ID and sequence, then [verify the importer receipt](docs/MCP_CONNECTOR.md#after-an-authorized-send) before retrying.

## Troubleshooting

| Symptom | Next check |
|---|---|
| Missing skill or tools | Run [doctor](docs/clients/README.md#install-a-local-profile) with the same profile flags. Reload the app and check for duplicate copies. |
| No file or session expired | Keep the exporter visible, relist files and [probe the current session](docs/MCP_CONNECTOR.md#bridge-startup-and-recovery). |
| Missing artwork or flattened text | Review the [Inventory diagnostics](docs/examples/inventory.md). Map image IDs separately. |
| Previous setup stopped working | [Repair, upgrade, uninstall or recover from a backup](docs/clients/README.md#maintain-or-remove). |

## Contributing and history

Use the [repository map](docs/MAINTAINED_PATHS.md) to locate the plugins, bridge and [MCP tools](docs/MCP_CONNECTOR.md). Preserve the [blueprint schema](schema/blueprint.schema.json) and test changes with [the checkout validator](scripts/check_phase1.py). Include the profile, steps to reproduce and redacted results in a contribution.

[Release inventory](docs/RELEASE_INVENTORY.md) · [Change history](https://github.com/akashakthi/FigtoBlox/commits/main/) · [Roadmap](docs/FIGTOBLOX_UI_MASTER_PLAN.md) · [Archived Indonesian guide](docs/LEGACY_README_ID.md)

This source checkout has no repository-wide license file. Check [distribution and asset permissions](docs/DISTRIBUTION_REVIEW.md) before redistribution. Access to the live example depends on its Figma sharing settings.
