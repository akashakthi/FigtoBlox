# Claude Code

Use a trusted local project with [project skills](https://code.claude.com/docs/en/skills) and [MCP](https://code.claude.com/docs/en/mcp) enabled. Set the project path below to your game directory. The installer writes `.claude/skills/figtoblox-ui/` and `.mcp.json` under that directory. Keep absolute workstation paths out of shared commits. For personal use, manually copy the skill to `~/.claude/skills/figtoblox-ui/` instead and use connector-only mode.

For manual registration, run this in the target project **instead of** installing the connector with Python. Replace the source path.

```powershell
claude mcp add --scope project --transport stdio figtoblox -- node "C:/Projects/FigtoBlox/mcp-server/server.mjs"
claude mcp list
```

## Local setup

Use the [connection runbook](../START_HERE.md) for Node 20+, dependencies and plugins. With Python 3.11+, run from the clone in PowerShell. Replace example paths first.

```powershell
$clientArgs = @('--client','claude-code','--project','C:/Projects/My Game')
python scripts/install_mcp.py install @clientArgs --dry-run
```

Review the paths and follow [install and doctor](README.md#install-a-local-profile). Reopen Claude Code in the project, review the project server trust prompt and check `/mcp`. If the skill is missing, check the project root and folder depth. For manual registration use `claude mcp remove --scope project figtoblox` to remove it. Use the same flags to [repair, upgrade or uninstall](README.md#maintain-or-remove).

## First prompt

> Use figtoblox-ui. Read references/modes.md and tell me what the Plan step produces for a shop. Ask me about the visual style. Stop before editing any files.

Expect a list of screens and decision paths, including retries. If the reference cannot be read, check for a nested folder or attach it manually. With the local connector enabled and Figma open, ask for `figtoblox_list_documents`, an exact-session probe and a read-only selection preview. Compare the file and frame with Figma. Stop before upload or send.

**Test scope · Windows build 26300 · 2026-12-23.** Host build unverified. Only the local setup layout was tested. See [coverage by capability](COMPATIBILITY.md).
