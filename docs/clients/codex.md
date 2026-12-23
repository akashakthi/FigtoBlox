# Codex

Use a local Codex profile with [skills](https://developers.openai.com/codex/skills/) and [MCP](https://developers.openai.com/codex/mcp/) enabled. The installer puts the skill under `~/.agents/skills/figtoblox-ui/` and the server under `[mcp_servers.figtoblox]` in `$CODEX_HOME/config.toml` (default `~/.codex/config.toml`). For project-only manual placement, copy the complete folder under `.agents/skills/` in the project. Keep one copy. Check for an older `~/.codex/skills/figtoblox-ui/` first.

```toml
[mcp_servers.figtoblox]
command = "C:/Program Files/nodejs/node.exe"
args = ["C:/Projects/FigtoBlox/mcp-server/server.mjs"]
```

## Local setup

Use the [connection runbook](../START_HERE.md) for Node 20+, dependencies and plugins. With Python 3.11+, run from the clone in PowerShell. Replace example paths first.

```powershell
$clientArgs = @('--client','codex')
python scripts/install_mcp.py install @clientArgs --dry-run
```

Review the paths and follow [install and doctor](README.md#install-a-local-profile). Start a new Codex thread. If the tool list is empty, check `codex mcp list` in the same environment and verify the active TOML and resolved Node path. Use the same flags to [repair, upgrade or uninstall](README.md#maintain-or-remove).

## First prompt

> Use figtoblox-ui. Read references/modes.md and tell me what the Plan step produces for a shop. Ask me about the visual style. Stop before editing any files.

Expect a list of screens and decision paths, including retries. If the reference cannot be read, check for a nested folder or attach it manually. With the local connector enabled and Figma open, ask for `figtoblox_list_documents`, an exact-session probe and a read-only selection preview. Compare the file and frame with Figma. Stop before upload or send.

**Test scope · Windows build 26300 · 2026-12-23.** Installed CLI reported 0.158.0. The active Codex connection was checked separately from the isolated profile. See [coverage by capability](COMPATIBILITY.md).
