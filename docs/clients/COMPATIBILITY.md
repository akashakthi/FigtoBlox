# What has been tested

Checked **23 December 2026**, Windows build 26300, setup and skill pack **1.0.0**, Python 3.11.16, PyYAML 6.0.3 and Node 24.16.0. Start with the [client guides](README.md) and [connection runbook](../START_HERE.md).

**Verified** means the named capability was observed in that environment. **Partial** means only a local fixture or part of the route passed. **Untested** means no result for this release. **Unsupported** marks a transport the current checkout does not provide. A successful profile test alone cannot prove app discovery. Images here means generating concept art with the host.

| Client / tested version | Skill discovery | References | Images | MCP tools | Figma roundtrip | Preview | Import | Receipt | Play | Uninstall |
|---|---|---|---|---|---|---|---|---|---|---|
| Codex · installed CLI 0.158.0, active desktop build unknown | Partial | Partial | Untested | Verified | Verified | Verified | Untested | Untested | Untested | Verified |
| Claude Code · build unknown | Partial | Partial | Untested | Untested | Untested | Untested | Untested | Untested | Untested | Verified |
| Claude Desktop · build unknown | Untested | Untested | Untested | Untested | Untested | Untested | Untested | Untested | Untested | Partial |
| Claude web · build unknown | Untested | Untested | Untested | Unsupported | Unsupported | Unsupported | Unsupported | Unsupported | Untested | Untested |
| ChatGPT web · build unknown | Untested | Untested | Untested | Unsupported | Unsupported | Unsupported | Unsupported | Unsupported | Untested | Untested |
| Antigravity · build unknown | Partial | Partial | Untested | Untested | Untested | Untested | Untested | Untested | Untested | Verified |
| Hermes · build unknown | Partial | Partial | Untested | Untested | Untested | Untested | Untested | Untested | Untested | Verified |
| Custom AI · Node SDK harness 24.16.0, app unknown | Partial | Partial | Untested | Partial | Partial | Partial | Untested | Untested | Untested | Verified |

## Evidence and limits

- [Installer checks](../../scripts/test_setup.py) use temporary profiles and paths containing spaces. Skill and reference checks cover file placement, contents and [archive validation](../../scripts/test_ui_skill.py). Uninstall covers installer-managed files and server entries only. Claude Desktop uses a separate manual skill upload.
- The active Codex session reached DummyUI through FigtoBlox. Read-only previews returned 140 nodes for Settings and 157 for Equipment. The installed CLI version is a local inventory detail. The live session was already configured. A backgrounded exporter can exceed the short status timeout. Bring it to the foreground and repeat the read-only probe.
- The local terminal enumerated 12 tools. The [verification test](../../mcp-server/test/probe.test.mjs) uses simulated responses for selection, receiver readiness and preview. The custom row does not certify any third-party app.
- Hosted rows cover direct access to this local stdio server only. Use [manual exchange](../START_HERE.md) if the host lacks a compatible connection. If image generation is unavailable, use reference images and ask for layout sketches.
- No uploads, Studio sends or Play tests in this pass. For a future run record the exact app build, profile scope, date, OS, selected file, preview warnings and any authorized receipt separately. Redact session details and credentials before sharing.
