# Antigravity

Identify the exact App, IDE or CLI environment. Check [skill paths](https://antigravity.google/docs/skills/) and [MCP settings](https://antigravity.google/docs/mcp/) for that build. The installer uses `~/.gemini/config/skills/figtoblox-ui/`. A manual workspace alternative is `.agents/skills/figtoblox-ui/`. Use only one.

Open **MCP Servers → Copy Config File Path** where available. Replace the example below with the active file. Use the installer only for a local `mcpServers` JSON configuration. In a remote workspace, local paths and loopback belong to the machine running the agent. Use the skill and exchange files manually if it cannot reach the same workstation.

## Local setup

Use the [connection runbook](../START_HERE.md) for Node 20+, dependencies and plugins. With Python 3.11+, run from the clone in PowerShell. Replace example paths first.

```powershell
$clientArgs = @('--client','antigravity','--config',"$HOME/.gemini/config/mcp_config.json")
python scripts/install_mcp.py install @clientArgs --dry-run
```

Review the paths and follow [install and doctor](README.md#install-a-local-profile). Refresh MCP Servers and open a new agent session. If it cannot see the tools, compare its active config path and execution environment with the dry run. Use the same flags to [repair, upgrade or uninstall](README.md#maintain-or-remove).

## First prompt

> Use figtoblox-ui. Read references/modes.md and tell me what the Plan step produces for a shop. Ask me about the visual style. Stop before editing any files.

Expect a list of screens and decision paths, including retries. If the reference cannot be read, check for a nested folder or attach it manually. With the local connector enabled and Figma open, ask for `figtoblox_list_documents`, an exact-session probe and a read-only selection preview. Compare the file and frame with Figma. Stop before upload or send.

**Test scope · Windows build 26300 · 2026-12-23.** Host build unverified. Only the local setup layout was tested. See [coverage by capability](COMPATIBILITY.md).
