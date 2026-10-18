# Local connector setup and recovery

Use the repo path recorded by the installer in `local-install.md`. The source template in the repository has no computer-specific installation record.

From that repository:

```powershell
npm --prefix mcp-server install --ignore-scripts
npm --prefix bridge-local ci --ignore-scripts
node figma-plugin/build.mjs
node bridge-local/server.mjs
```

The bridge listens on `127.0.0.1:8790`. Import `figma-plugin/manifest.json` through Figma Desktop → Plugins → Development → Import plugin from manifest, then run **FigtoBlox — Roblox UI Bridge** and keep its panel open. If Figma requires login, have the user log in themselves. This local path does not require a Figma access token or Roblox login; Open Cloud uploads separately require the user's configured Roblox API key.

Install the Studio importer with `install-studio-plugin.ps1` when requested. Open a test place in Studio Edit mode, open FigtoBlox, allow plugin HTTP access when prompted, and enable **Live Sync + Auto-Sync**. No Studio receiver appears until the plugin polls the bridge.

MCP command: the absolute Node executable; args: the absolute `mcp-server/server.mjs`. Install `figtoblox` in Codex `config.toml` and Hermes `config.yaml` with `scripts/install_mcp.py`. The installer preserves other integrations, backs up changed configs, and copies this skill. Reload MCP integration/start a fresh client session after installation if tools are absent; do not kill active work.

Diagnostics:

```powershell
node mcp-server/probe.mjs
node mcp-server/probe.mjs --figma
npm --prefix mcp-server test
```

- No bridge: start `bridge-local/server.mjs` once. Check listeners before starting another process.
- Figma probe timeout: run the **FigtoBlox exporter** in the intended file. The WebSocket **Figma Desktop Bridge** plugin does not consume this connector's HTTP requests. Expired queued requests are removed; an already-running write still needs inspection.
- Wrong document: inspect the current file, verify the intended target and use its returned documentKey.
- Studio not ready: leave the panel open in Edit mode with both sync switches enabled. Re-inspect receiver IDs after reload.
- Multiple Studios: never guess an ID. Match the intended test place before sending.
- Pending receipt: queued but not applied; inspect Studio state/error. Failed/superseded receipts remain available in a bounded in-memory history; restarting the bridge resets that history.
- Unmapped images: read warnings; configure uploads only with authorization or manually map asset IDs. A successful upload is separate from moderation/permission/rendering success.
