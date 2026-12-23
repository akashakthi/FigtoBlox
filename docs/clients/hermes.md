# Hermes

Use a local Hermes profile with [skills](https://hermes-agent.nousresearch.com/docs/user-guide/features/skills) and [MCP](https://hermes-agent.nousresearch.com/docs/user-guide/features/mcp). The installer uses `HERMES_HOME` or `~/.hermes`, then an existing Windows `%LOCALAPPDATA%/hermes` if the default directory is absent. Set `--hermes-home` explicitly for a different profile. Check `skills/figtoblox-ui/` and `config.yaml` under the selected home. Install PyYAML in the setup interpreter for connector changes with `python -m pip install PyYAML`.

```yaml
mcp_servers:
  figtoblox:
    command: "C:/Program Files/nodejs/node.exe"
    args: ["C:/Projects/FigtoBlox/mcp-server/server.mjs"]
```

## Local setup

Use the [connection runbook](../START_HERE.md) for Node 20+, dependencies and plugins. With Python 3.11+, run from the clone in PowerShell. Replace example paths first.

```powershell
$clientArgs = @('--client','hermes')
python scripts/install_mcp.py install @clientArgs --dry-run
```

Review the paths and follow [install and doctor](README.md#install-a-local-profile). Start a fresh session in that profile. If the YAML check fails, inspect indentation and duplicate keys before retrying. Keep profile secrets out of chat. Use the same flags to [repair, upgrade or uninstall](README.md#maintain-or-remove).

## First prompt

> Use figtoblox-ui. Read references/modes.md and tell me what the Plan step produces for a shop. Ask me about the visual style. Stop before editing any files.

Expect a list of screens and decision paths, including retries. If the reference cannot be read, check for a nested folder or attach it manually. With the local connector enabled and Figma open, ask for `figtoblox_list_documents`, an exact-session probe and a read-only selection preview. Compare the file and frame with Figma. Stop before upload or send.

**Test scope · Windows build 26300 · 2026-12-23.** Host build unverified. Only the local setup layout was tested. See [coverage by capability](COMPATIBILITY.md).
