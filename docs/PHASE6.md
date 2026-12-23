# Phase 6 work log

**Owner** Developer experience · **Baseline** e0afead · **Scope** One client per setup, English onboarding, isolated tests, preview only. See the [master checklist](FIGTOBLOX_UI_MASTER_PLAN.md#phase-6--publishable-english-documentation-and-per-client-setup).

| Task | Artifact | Evidence and limitations |
|---|---|---|
| P6.1 | Skill folder, upload ZIPs and Markdown | Version 1.0.0 · 21 reviewed files. Both ZIP roots, UTF-8 prompts, relative references, repeatable hashes and rejection of private inputs passed in [package tests](../scripts/test_ui_skill.py). Host upload remains a separate check. |
| P6.2 | Single-client installer | [Installer](../scripts/install_mcp.py) passed profile and repeat-run tests. Doctor located both plugins and reused the active bridge. The [stdio probe test](../mcp-server/test/probe.test.mjs) checked session mismatch, selection, readiness and preview without sending. |
| P6.3 | Seven client guides | [Seven client guides](clients/README.md) include provider links, profile paths, first prompts, recovery and removal. All seven link to the same setup runbook and identify untested host steps. |
| P6.4 | README and manual path | [README](../README.md) links to client setup, tutorials, limits and recovery. Worktree validation checked 297 file links, 18 starter tests, 18 Python tests and 58 MCP tests. Both plugin builds matched the checkout. |
| P6.5 | Settings and Inventory | [Settings](examples/settings.md) and [Inventory](examples/inventory.md) pair Figma captures with actual preview branches and warning counts. Both comparison screenshots were rendered locally. Studio import and Play remain outside this pass. |
| P6.6 | Profile tests | [Temporary profiles](../scripts/test_setup.py) passed for six client layouts. Tested spaces, missing dependencies, existing servers, duplicates, repeated install, preservation of identical manual files, repair, interrupted upgrade rollback and removal. No personal settings changed. |
| P6.7 | Compatibility table | [Compatibility](clients/COMPATIBILITY.md) tracks ten capabilities separately. The existing Codex connection returned both DummyUI previews. Other hosts retain explicit test boundaries. |
