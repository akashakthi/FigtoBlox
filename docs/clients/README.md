# Install for one AI client

Start with the [connection runbook](../START_HERE.md). Pick the app that will actually load the skill. The skill teaches the design process. The optional local MCP server lets an AI inspect Figma and preview an export.

| App | Skill | Tool connection |
|---|---|---|
| [Codex](codex.md) | Personal folder | TOML |
| [Claude Code](claude-code.md) | Project folder | Project JSON |
| [Claude](claude.md) | Upload | Desktop JSON where enabled |
| [ChatGPT](chatgpt.md) | Upload or paste | Manual exchange for this build |
| [Antigravity](antigravity.md) | Personal folder | Active MCP JSON |
| [Hermes](hermes.md) | Profile folder | YAML |
| [Custom AI](custom-ai.md) | Folder or paste | Compatible local stdio host |

See [test coverage](COMPATIBILITY.md) before choosing a route. The commands below use PowerShell from the repository root. Use Python 3.11+ for packaging or setup. For a connector, first run the npm and build commands in [Path B](../START_HERE.md#path-b--do-the-same-steps-manually). Skill-only users can skip Node, plugins and keys.

## Install a local profile

Copy the `$clientArgs` line in your guide. Keep it for future maintenance. To install just one part, append `$clientArgs += @('--mode','skill')` or `$clientArgs += @('--mode','connector')` unless the guide already sets the mode.

```powershell
python scripts/install_mcp.py --version
python scripts/install_mcp.py install @clientArgs --dry-run
```

Read the destinations. Resolve duplicate skills by moving the unused copy outside discovery paths after saving your edits. Identical files and server entries already on disk stay unmanaged. Update those manually or move them aside before installing a newer version. Keep machine-specific settings and backup files private.

```powershell
python scripts/install_mcp.py install @clientArgs
python scripts/install_mcp.py doctor @clientArgs
```

Expect the selected client, target paths and managed version. A second install should have no writes. Doctor reports setup differences and local service availability. Open the app again and run the first prompt in your guide. If the skill works but tools are missing, check the active profile and server logs, then follow [connection recovery](../MCP_CONNECTOR.md).

## Build an upload or prompt pack

```powershell
python scripts/package_ui_skill.py
Set-Location output/figtoblox-ui-1.0.0
Get-FileHash -Algorithm SHA256 *.zip,prompts.md
Get-Content SHA256SUMS
Set-Location ../..
```

Match the hashes by filename, ignoring letter case. Use `figtoblox-ui.zip` for a single enclosing folder or `skill-root.zip` only when a host requires `SKILL.md` directly at the archive root. To copy manually use the complete `figtoblox-ui/` folder. If uploads are blocked, paste the relevant sections of `prompts.md`. Keep the folder available for any additional resources. These files contain instructions, with no credentials or running service.

## Maintain or remove

Recreate the same `$clientArgs` in each new terminal. Choose one action. Review its dry run and repeat that line without `--dry-run` to apply it. Reload the app and check again.

```powershell
python scripts/install_mcp.py repair @clientArgs --dry-run
python scripts/install_mcp.py upgrade @clientArgs --dry-run
python scripts/install_mcp.py uninstall @clientArgs --dry-run
```

- **Repair** restores missing files and can overwrite edited managed files. Save your changes first.
- **Upgrade** uses the current checkout. Update the source and rebuild the connector dependencies first. Reimport a changed plugin separately.
- **Uninstall** removes managed entries and files. Review changed files if it stops. Other integrations, backups and separately installed plugins remain. For manual installs, remove only your copy and named server.
- **Restore** after a failed write, first check the automatic rollback. See `~/.figtoblox/setup/<client>/` under the chosen home for the timestamped backup and `index.json`. Compare each saved file with its destination, merge any newer unrelated settings and restore only the affected entries. Backups can contain secrets.
