# Claude and Claude Desktop

Use an account with [skill uploads](https://support.claude.com/en/articles/12512180-use-skills-in-claude) enabled. Build the [upload pack](README.md#build-an-upload-or-prompt-pack). In the available interface use **Plugins → Add → Upload plugin** or **Customize → Skills → + → Create skill → Upload a skill**. Select `figtoblox-ui.zip`, review the contents and enable it. Open a new chat. For upgrades replace the uploaded version and check the reference again. Disable or delete it in the same library to remove it. If uploads are unavailable paste `prompts.md`.

**Browser users** can now try the planning prompt below and exchange files manually. Only continue to connector setup on [Claude Desktop with local MCP](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop). Verify the file via Developer settings before using the [local config](https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-local-servers). On macOS the usual file is `~/Library/Application Support/Claude/claude_desktop_config.json`.

## Local setup

Use the [connection runbook](../START_HERE.md) for Node 20+, dependencies and plugins. With Python 3.11+, run from the clone in PowerShell. Replace example paths first.

```powershell
$clientArgs = @('--client','claude-desktop','--mode','connector','--config',"$env:APPDATA/Claude/claude_desktop_config.json")
python scripts/install_mcp.py install @clientArgs --dry-run
```

Review the paths and follow [install and doctor](README.md#install-a-local-profile). Quit and reopen Desktop when safe. Check local server status and logs if the tool list is empty. The Python commands manage only the connector. Use the same flags to [repair, upgrade or uninstall](README.md#maintain-or-remove).

## First prompt

> Use figtoblox-ui. Read references/modes.md and tell me what the Plan step produces for a shop. Ask me about the visual style. Stop before editing any files.

Expect a list of screens and decision paths, including retries. If the reference cannot be read, check for a nested folder or attach it manually. With the local connector enabled and Figma open, ask for `figtoblox_list_documents`, an exact-session probe and a read-only selection preview. Compare the file and frame with Figma. Stop before upload or send.

**Test scope · Windows build 26300 · 2026-12-23.** Host build unverified. Only the local setup layout was tested. See [coverage by capability](COMPATIBILITY.md).
