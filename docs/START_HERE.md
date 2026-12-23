# Start here — your first FigtoBlox project

Choose **Design only** for concepts, **Figma** for editable mockups, or **Figma + Roblox** for an import. You can start without an API key. The guided route uses a local AI assistant with terminal and file access. Web chat can still help you choose a style and prepare designs.

## Path A — clone and ask a local AI

With repository access, clone once and open the folder in your AI coding client. Use the release or branch containing this guide.

```powershell
git clone https://github.com/akashakthi/FigtoBlox.git
Set-Location FigtoBlox
```

Paste this one line into a local coding assistant with the cloned folder open. It works as an instruction even before any skill is installed.

> Read docs/START_HERE.md and follow the setup brief in Path A for this computer. Help me connect Figma and Roblox Studio.

### Setup brief for the assistant

> Read docs/START_HERE.md. Set up FigtoBlox for this project and my current AI client. I want editable Figma UI and Roblox Studio delivery. Detect installed tools and the active client, check prerequisites, install the locked packages and the available skills for this client only, build the Figma plugin and configure local MCP. Preserve my other integrations and back up settings before editing. Start or reuse the bridge. On Windows, prepare the reviewed Studio plugin and preserve an existing installation. Guide me one step at a time for any login, plugin import, permissions or place selection that needs me. Verify the exact Figma file and Studio test place with a read-only preview. Leave uploads off, keep existing work intact and report what is ready or still needs my action.

This prompt is usable as a setup brief today. The dedicated single-client installer, automated repair and setup wizard are planned. Current automation depends on the assistant's local access. The existing Python installer requires both Codex and Hermes configs and updates both. Skip it for a single-client request. Follow Path B for individual configuration.

## Path B — do the same steps manually

1. **Prepare the files.** From the cloned folder use Node.js 20+ and npm. Install dependencies from both lockfiles and build the Figma plugin.

```powershell
npm ci --prefix bridge-local --ignore-scripts
npm ci --prefix mcp-server --ignore-scripts
node figma-plugin/build.mjs
```

2. **Install [figtoblox-ui](../skills/README.md).** Copy the complete `skills/figtoblox-ui` folder including references to a supported project skill location. For example, use `.claude/skills/` for Claude Code or `.agents/skills/` for supported Codex and Antigravity workspaces. Inspect any existing copy before replacing it. For a different client, check the [client matrix and provider links](FIGTOBLOX_UI_MASTER_PLAN.md#ai-client-installation-and-connection-matrix). If the host cannot load folders, paste the design brief below and supply the relevant guidance manually.
3. **Connect the AI.** In the client's local MCP settings add a server named `figtoblox` with stdio transport. Use the absolute Node executable as the command and the absolute path to `mcp-server/server.mjs` as the sole argument. Find both with the commands below. Merge into existing settings and reload the client. Hosted chat requires a supported connector or manual file exchange.

```powershell
(Get-Command node).Source
(Resolve-Path mcp-server/server.mjs).Path
```

4. **Check the bridge.** The local MCP server starts or reuses FigtoBlox on port 8790 by default. Run `node mcp-server/probe.mjs` to check. If you work without MCP and the port is free, run `node bridge-local/server.mjs` or double-click `start-bridge.bat` on Windows and keep the window open. Check the [SHOP01 example](MAINTAINED_PATHS.md#no-key-first-run).
5. **Connect Figma.** In Figma Desktop, import a development plugin from [the manifest](../figma-plugin/manifest.json). Open your test design and run **FigtoBlox — Roblox UI Bridge**. Turn Bridge on and leave the panel open. Select a test frame.
6. **Connect Roblox if needed.** On Windows, back up an existing `FigtoBlox.rbxm` in `%LOCALAPPDATA%\Roblox\Plugins` before replacing it. Copy [the reviewed model](../dist/FigtoBlox.rbxm) there or run `.\install-studio-plugin.ps1` after reviewing the script. It rebuilds if Rojo is installed. Reopen Studio when safe, open the intended test place in Edit mode, launch FigtoBlox, allow local HTTP, and enable Live Sync and Auto-Sync.
7. **Check the result.** In a second terminal run `node mcp-server/probe.mjs`. Use the returned IDs with `node mcp-server/probe.mjs --figma --document "<documentKey>" --session "<sessionId>"`. Ask the AI to list documents, inspect the same frame, confirm the Studio receiver and preview without sending. See [connection recovery](MCP_CONNECTOR.md). A terminal probe cannot confirm the AI client has loaded the server.
8. **Optional delivery.** Review the blueprint first. Ask for a send to the verified test place only when ready. For manual import, export JSON from Figma and paste it into the Studio importer. Map images manually or follow [optional image upload setup](../skills/figtoblox/references/image-uploads.md). Never paste your key into chat.

A useful setup report lists the client and loaded skills, bridge status, Figma file and selection, Studio place, preview warnings, upload setting and any untested steps. If a step needs a person, give the exact action and resume verification afterward. Never claim that installing files completed a live connection.

## Your first design prompt

For a quick start, replace the menu name with your own.

> Use figtoblox-ui to design my inventory. Ask about my style first. If I have no reference, show me a few ideas and let me pick before you build the design system.

For a full design and prototype, use this longer version.

> Help me design an equipment menu for my game. Ask what I want it to look like before creating a design system. I can share a screenshot, a sketch, a link or just describe the mood. If I am unsure, show me a few distinctly different visual directions and explain them in everyday language. Use my choice to create several layout concepts with the same real content. Let me pick or combine them. Then build the palette, typography, spacing, reusable components and an editable Figma screen. Include phone and controller layouts and a clickable prototype. Add button hover, focus and press feedback and an opening and closing panel transition for Roblox. Verify the motion targets in the preview. Wait for my request before sending to Studio.

For an existing approved reference, identify what the user wants to keep and reuse that decision. For a new project, a sentence such as “a cozy underwater shop with shell-shaped buttons and easy-to-read prices” is a usable brief. The user does not need to supply design terminology, exact colors or a component list.
