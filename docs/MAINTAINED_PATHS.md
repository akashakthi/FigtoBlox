# Maintained paths and first local example

**FigtoBlox Docs** · Internal developer checkout · Phase 1

## Path ownership

| Path | Role | Treatment |
|---|---|---|
| [Runtime file list](phase1-runtime.json) | Local bridge, stdio connector, shared modules, schema and SHOP01 | Exact inputs for a clean bridge-only smoke test. See [distribution boundaries](DISTRIBUTION_REVIEW.md). |
| `figma-plugin/src/`, `figma-plugin/ui.html`, `figma-plugin/build.mjs` | Maintained Figma exporter | Edit source and rebuild both tracked outputs. Keep the manifest ID stable. |
| `studio-plugin/src/`, `studio-plugin/default.project.json` | Maintained Studio importer | Build with Rojo. Verify the generated model separately from a live installation. |
| `mcp-server/test/`, `scripts/test_install_mcp.py` | Local automated validation | Isolated mock sessions and temporary configs. No personal client installation. |
| `scripts/test-*`, `mcp-server/*-test.mjs` | Browser, engine, Studio, fixture and live helpers | Read the target requirements before running. Some operate on live documents or places. |
| `scripts/install_mcp.py`, `install-studio-plugin.ps1`, `start-bridge.bat` | Developer setup | These can change client state or start services. Run only the needed step. |
| `skills/` | Internal AI workflows | See [catalog](../skills/README.md). Generated installation records stay local. |
| `bridge-local/hud-restyle-script.mjs` | Optional project-specific recipe | Loaded only for the two legacy HUD routes. Existing paths stay valid. A bridge without the recipe returns a clear 404 for those routes. |
| Other `bridge-local/` training, race, HUD and restyle helpers, `mcp-server/figma-file.mjs`, `scripts/*achievement*`, `fixtures/achievement/` | Project experiments and historical demonstrations | Keep paths for existing workflows. Do not auto-run or include in a portable runtime. |
| `figma-desktop-bridge/`, `docs/figma-desktop-bridge/` | Legacy WebSocket integration | Independent from the FigtoBlox exporter and local MCP. |
| `library/`, `reference/`, `third_party/`, historical comparison, research and prompt documents | Private resources, source notices and historical context | Keep separate from setup and runtime. Do not infer current capabilities from old research. |

## No-key first run

Use a clean developer checkout with Node.js 20+ and npm. Leave Open Cloud unconfigured. Skip the Python installer and both AI clients for this example. If a bridge is already running on 8790, inspect it before starting another.

```powershell
npm ci --prefix bridge-local --ignore-scripts
node bridge-local/server.mjs
```

In a second PowerShell terminal, read the bundled [sample blueprint](../fixtures/sample_shop_modal.json).

```powershell
Invoke-RestMethod http://127.0.0.1:8790/import/SHOP01 | ConvertTo-Json -Depth 5
```

Look for the `ShopModal` root and a 640×440 canvas. The bridge preloads the sample without queuing a live import. This verifies local fixture delivery only. Stop the bridge you started with Ctrl+C. If you also want an AI connection, follow [FigtoBlox Bridge](MCP_CONNECTOR.md). Confirm the exact session and receiver before a live send.

Keep credentials local. No API key is required to read the fixture, preview a blueprint or run the isolated checks. Optional asset publishing is a separate operation.
