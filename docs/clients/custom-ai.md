# Custom AI

Check whether the app can load a skill directory and run a local [MCP stdio process](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). Use the flags below only for clients that read `<profile>/skills/figtoblox-ui/SKILL.md` and strict `mcpServers` JSON. Replace both paths. For other schemas configure the executable and argument through the host UI. Keep stdout for MCP messages. If either feature is unavailable, use the [prompt pack](README.md#build-an-upload-or-prompt-pack) and exchange screenshots, JSON and image ZIPs manually.

## Local setup

Use the [connection runbook](../START_HERE.md) for Node 20+, dependencies and plugins. With Python 3.11+, run from the clone in PowerShell. Replace example paths first.

```powershell
$clientArgs = @('--client','custom','--home','C:/My AI','--config','C:/My AI/mcp.json')
python scripts/install_mcp.py install @clientArgs --dry-run
```

Review the paths and follow [install and doctor](README.md#install-a-local-profile). Restart the host and inspect its tool list. For launch failures, check that the host can run the absolute Node path and read the script. Remote chats need their own authorized MCP transport. Use the same flags to [repair, upgrade or uninstall](README.md#maintain-or-remove).

## First prompt

> Use figtoblox-ui. Read references/modes.md and tell me what the Plan step produces for a shop. Ask me about the visual style. Stop before editing any files.

Expect a list of screens and decision paths, including retries. If the reference cannot be read, check for a nested folder or attach it manually. With the local connector enabled and Figma open, ask for `figtoblox_list_documents`, an exact-session probe and a read-only selection preview. Compare the file and frame with Figma. Stop before upload or send.

**Test scope · Windows build 26300 · 2026-12-23.** Host build unverified. Only the local setup layout was tested. See [coverage by capability](COMPATIBILITY.md).
