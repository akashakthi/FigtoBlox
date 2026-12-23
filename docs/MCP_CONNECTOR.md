# Local MCP connection

Use [Start here](START_HERE.md) for the one-time plugin setup and the [client guides](clients/README.md) for profile settings. The client launches `mcp-server/server.mjs` over stdio. That process talks to a local HTTP bridge shared by the exporter and importer. A browser chat cannot use the bridge as a remote MCP URL.

## Bridge startup and recovery

On the default local connection, starting the MCP server checks the service identity on `127.0.0.1:8790`. It reuses a healthy bridge and launches a background bridge on connection refusal. A bridge-dependent tool call repeats this check. An unrelated or unresponsive listener is left alone. The bridge can stay running when the client exits. Set `FIGTOBLOX_AUTOSTART=0` in the MCP process environment and restart the client to manage the service yourself. An explicit `FIGTOBLOX_BRIDGE_URL` also uses manual startup. The diagnostic probe never starts a bridge. A session may remain listed for up to 120 seconds after polling stops. For a live check use the exact document and session with `probeFigma: true`. The connector allows 15 seconds for the reply. If it expires, bring that file and the exporter to the foreground and repeat the read-only check.

After an update, restart the MCP integration and reopen the development plugin in the intended file. ON retries failed registration automatically when the service becomes available. OFF stops polling for that panel and retries an unconfirmed disconnect twice. It leaves other files and the bridge running. Figma alone cannot launch Node. Without a local MCP client, check port 8790 first. If unused, run `node bridge-local/server.mjs` or open `start-bridge.bat` on Windows.

Use **FigtoBlox — Roblox UI Bridge** from `figma-plugin/manifest.json`. The separate Figma Desktop Bridge WebSocket plugin is unnecessary here.

## Check a connection

1. Run `node mcp-server/probe.mjs` in the clone. Expect tools, [document sessions](MULTIFILE_FIGMA.md) and bridge status. If the list is empty, check the exporter and its Bridge toggle.
2. Select one frame. In the same file keep the exporter visible. Copy the current pair of identifiers from step 1.

```powershell
node mcp-server/probe.mjs --verify --document "<documentKey>" --session "<sessionId>"
```

3. Look for the correct file, frame, root, preview stats and `sent: false` and `uploaded: false`. For a test place, append `--receiver "<receiverId>"` using the current receiver list and check `receiverReady: true`. An omitted receiver gives `null`. A busy session or timeout requires a fresh inspection. Check any outstanding edit before retrying a write.
4. Repeat inside your AI client. Terminal success only proves that the local server can launch. Compare the file name and selection there, then preview again. Ask for a warning breakdown and review [layout and motion](RESPONSIVE_MOTION_GUIDE.md).

| Tool | Purpose |
|---|---|
| `figtoblox_list_documents` | Identify the current file and session |
| `figtoblox_status` | Probe that session and inspect receiver readiness |
| `figtoblox_inspect_figma` | Read the page, selection and direct children |
| `figtoblox_capture_figma` | Capture a source PNG for visual comparison |
| `figtoblox_preview` | Review blueprint and warnings without importing |
| `figtoblox_motion_presets` | Read [motion parameters](../shared/motion-presets.json) |
| `figtoblox_set_motions` | Change motion metadata on one Figma node |
| `figtoblox_execute_figma` | Run reviewed Plugin API code in the chosen document |
| `figtoblox_execute_batch` | Run up to eight independent document operations with separate results |
| `figtoblox_send_to_roblox` | Deliver an approved node to one receiver |
| `figtoblox_send_blueprint` | Validate and send an existing blueprint |
| `figtoblox_transfer_status` | Check a specific transfer and sequence |

## After an authorized send

Keep uploads off unless separately configured and approved. Save the transfer ID, sequence, revision and import code. Poll with `transferId` and `seq`. Pending is queued, superseded points to a newer revision and failed needs inspection. Applied confirms the importer acknowledged that revision. Check hierarchy, visuals and interaction in Play separately. Never retry a send just because a response was slow.

For isolated tests run `npm --prefix mcp-server test`. These use temporary services and simulated Plugin API responses. See [earlier verification](MCP_VERIFICATION.md) and [current coverage](clients/COMPATIBILITY.md).
