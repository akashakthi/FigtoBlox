# FigtoBlox

Turn a game idea into editable Figma screens, then preview and import them in Roblox Studio. Work with a local AI assistant or use the two plugins manually. No API key is needed for the first preview.

[Setup guide](docs/START_HERE.md) · [Copy a prompt](skills/figtoblox-ui/references/workflow/cookbook.md) · [Share with your team](docs/QUICKSTART_MESSAGE.md) · [Troubleshooting](docs/MCP_CONNECTOR.md)

## From idea to Roblox in six steps

1. **Get the project.** Clone this repository or download its ZIP and extract it. Open the project folder in your AI coding assistant or follow the manual setup below.
2. **Connect your tools.** Install the FigtoBlox UI skill, Figma exporter and Roblox Studio importer. For AI control, connect the local MCP server. Start with a read-only preview.
3. **Describe your game.** Share a list of screens, a game design document (GDD), a UI plan or a short description. Include your preferred style. Browse [Game UI Database](https://www.gameuidatabase.com/index.php) for examples and tell the AI what you like about them.
4. **Choose a layout.** Ask for three concept images using the same content. Pick one or combine details. Make this choice before defining colors, typography and components.
5. **Build in Figma.** Ask for user flows, low-fidelity wireframes, a reusable design system and high-fidelity screens. Add a clickable prototype if useful. Review the layout on your target devices.
6. **Bring it into Roblox.** Select an approved frame. Ask for a FigtoBlox preview, review the warnings and name your test place before requesting import. Use the manual JSON path or another compatible integration if preferred. Check the result in Play.

## Install with AI

```powershell
git clone https://github.com/akashakthi/FigtoBlox.git
Set-Location FigtoBlox
```

Open that folder with a local assistant that can read files and run commands. Paste this request.

> Read docs/START_HERE.md. Set up FigtoBlox for my current AI client, including the figtoblox-ui skill, Figma plugin, Studio plugin and MCP connection. Preserve existing settings. Walk me through any plugin imports or permissions I need to handle. Verify my selected Figma frame with a preview. Stop before sending or uploading.

Claude Code, Codex and Antigravity users can start with the [skill installation guide](skills/README.md). For ChatGPT or a custom assistant without local access, use the prompts and manual steps. Chat alone cannot install plugins on your computer.

## Install manually on Windows

Install Node.js 20+ with npm, Figma Desktop and Roblox Studio. Run these commands from the cloned folder.

```powershell
npm ci --prefix bridge-local --ignore-scripts
npm ci --prefix mcp-server --ignore-scripts
node figma-plugin/build.mjs
```

1. **Skill.** Copy the whole [figtoblox-ui](skills/figtoblox-ui/SKILL.md) folder into your client's supported skill directory. Keep the references and templates together. Skip this for a plugin-only workflow.
2. **Figma.** In Figma Desktop, choose Plugins → Development → Import plugin from manifest. Select `figma-plugin/manifest.json`. Open your file and run **FigtoBlox — Roblox UI Bridge**. Turn Bridge on and keep its panel open.
3. **Studio.** Back up any installed copy. Copy [FigtoBlox.rbxm](dist/FigtoBlox.rbxm) to `%LOCALAPPDATA%\Roblox\Plugins`. Reopen Studio when safe, launch FigtoBlox in a test place, allow local HTTP and enable Live Sync and Auto-Sync for a live connection.
4. **Bridge.** For AI control, [configure local MCP](docs/START_HERE.md#path-b--do-the-same-steps-manually) with Node and the absolute path to `mcp-server/server.mjs`. It starts or reuses the bridge. Without MCP, start `node bridge-local/server.mjs` once for live transfers. For offline exchange use the Figma plugin's Copy JSON and paste into the Studio importer.
5. **Verify.** Try the [SHOP01 fixture](docs/MAINTAINED_PATHS.md#no-key-first-run) or run `node mcp-server/probe.mjs`. Check the document, selected frame and destination before a transfer. For image uploads see [optional Open Cloud and .env setup](skills/figtoblox/references/image-uploads.md). Keep credentials out of chat and Git.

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

Use descriptive names and keep text and controls separate from artwork. For example, use `Equip_button`, `Equipment_panel`, `Close_button_close`, `Items_scroll`, `ItemCards_grid` and `Artwork_img`. Keep the image tag on artwork only. A parent tagged for baking can flatten controls. Inspect the blueprint before sending. See [export review](docs/QUALITY_REVIEW_GUIDE.md) and [responsive layout and motion](docs/RESPONSIVE_MOTION_GUIDE.md).

The example uses simulated outcomes. Your game still owns inventory, rewards, transactions and persistence. Preview, importer acknowledgement and a successful Play test are separate checks.

## Maintainer notes

[Archived Indonesian guide](docs/LEGACY_README_ID.md) · [Maintained tools](docs/MAINTAINED_PATHS.md) · [Distribution review](docs/DISTRIBUTION_REVIEW.md)

This is a development checkout. The example link opens the design in Figma subject to its sharing permissions. Review the distribution inventory before sharing a copy outside the team.
