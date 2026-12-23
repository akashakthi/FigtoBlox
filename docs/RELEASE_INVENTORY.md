# FigtoBlox release inventory

**Scope** Phase 1 internal review · **Owner** FigtoBlox maintainer · **Baseline** `main` at `f4e71f2`

This is a snapshot of the input to [Phase 1](FIGTOBLOX_UI_MASTER_PLAN.md#phase-1--prepare-a-shareable-baseline). A working copy, a clean checkout of the baseline and an installed client have different contents. No release tag, distribution permission or installed-client upgrade is implied.

## P1.1 — compare inputs

Before the history cleanup the starting Git index contained 1,168 files, including 995 under `library/`. The equivalent baseline above excludes 982 private files. The worktree had edits to `README.md`, `docs/MCP_CONNECTOR.md`, `scripts/install_mcp.py` and `skills/README.md`. The master plan and nine files in two new skill directories were untracked. Local session logs are outside this inventory.

| Area | Baseline commit | Local candidate before Phase 1 |
|---|---|---|
| Skill catalog and installer | Three skill folders | Five names in the copy loop and user-facing message, with companion directories present only on disk |
| Client registration | Existing Codex TOML and Hermes YAML both required | Same requirement. The existing recursive copy can silently skip a missing skill directory. |
| Version labels | README feature release 1.2, Figma, bridge and MCP package metadata 1.0.0 | No version bump. These labels describe different surfaces. |
| Exporter | [Manifest](../figma-plugin/manifest.json) loads tracked `dist/code.js` and `dist/ui.html` inside `figma-plugin/` | [Build](../figma-plugin/build.mjs) combines source, HTML and shared modules. Rebuild only in isolation for this review. |
| Studio | [Rojo project](../studio-plugin/default.project.json) and tracked `dist/FigtoBlox.rbxm` | Windows installer may rebuild when Rojo is available. A build check does not install the plugin. |
| Contracts | [Blueprint](../schema/blueprint.schema.json) uses JSON Schema 2020-12, default schemaVersion 1, motionVersion 1, both current and legacy format names | [Motion catalog](../shared/motion-presets.json) has 12 entries. Some guidance still counted nine. |
| Examples | [SHOP01](../fixtures/sample_shop_modal.json) uses the legacy format with schemaVersion 1 and a 640×440 canvas | Use the local fixture for the no-upload check. Achievement captures, generated art and demo place assets remain separate. |
| Generated state | Built plugins are tracked release inputs | Local dependency trees, environment files, caches, bridge data, generated installation records, experiments and captures are outside the candidate. |

### Installed skill comparison

Compared the 19 repository skill files with the corresponding files at the local Codex and Hermes user skill roots, normalizing CRLF. Extra installer records and backup files were excluded. “Matches” refers only to those source files. No client settings were changed.

| Skill | Files | Codex | Hermes |
|---|---:|---|---|
| `figtoblox` | 3 | SKILL.md differs, describes nine motion presets | SKILL.md differs |
| `game-ui-ux` | 5 | SKILL.md adds a local icon regeneration dependency | SKILL.md and game-patterns.md differ |
| `juice-animation` | 2 | SKILL.md and rulebook.md differ | SKILL.md differs |
| `figtoblox-design-system` | 5 | Matches | Absent |
| `figtoblox-figma-authoring` | 4 | Matches | Absent |

### Pending skills and review disposition

- **Design system** includes SKILL.md, foundations and components, an optional arcade style profile, sources and a Figma terms notice. It describes variable binding, specimen checks and real component instances.
- **Authoring** includes SKILL.md, the Roblox naming and layout contract, sources and a Figma terms notice. It depends on FigtoBlox transport and distinguishes Figma reactions from runtime behavior.
- Both provenance records point to OpenAI skills revision `49f948faa9258a0c61caceaf225e179651397431` and identify the applicable upstream notice. Keep notices with their references. Record distribution status separately from technical installation.
- The catalog, README and installer edits belong with the directories for internal testing. Check the actual release tree before advertising five skills. A clone of the starting commit includes only the earlier three.

**Review evidence** Git status, tracked file counts, the installer diff, package manifests, plugin entry points, source and notice review, and normalized per-file comparison. Recheck client drift after any deliberate upgrade. The P1.5 report records build and test results separately.

## Phase 1 work log

| Task | Outcome |
|---|---|
| P1.1 | The comparison above records the initial state. The candidate adds two skill references for image uploads and an equipment example. |
| P1.2 | [Distribution review](DISTRIBUTION_REVIEW.md) classifies sources and unresolved permissions. [The runtime list](phase1-runtime.json) originally specified 20 files for isolated internal tests. Phase 2 adds the local MCP startup module for a total of 21. |
| P1.3 | The [README](../README.md) names the five product areas, identifies planned features and retains existing technical identifiers. |
| P1.4 | [Maintained paths](MAINTAINED_PATHS.md) describes the production and example paths. The bridge loads the optional HUD recipe only when a legacy route needs it. Generated logs and local installation records stay outside Git. |
| Onboarding | [Start here](START_HERE.md) covers AI-assisted and manual setup. [Image uploads](../skills/figtoblox/references/image-uploads.md) separates private key entry from AI assistance. The [design skill](../skills/game-ui-ux/SKILL.md) asks for a style or reference and can generate visual examples before the designer selects a layout. |

## P1.5 — repeatable validation

Run [the checker](../scripts/check_phase1.py) from the repository root with Python 3.11+ and PyYAML, Node 20+, npm, Git and Rojo. The Windows review used Python 3.11.16, PyYAML 6.0.3, Node 24.16.0, npm 11.13.0 and Rojo 7.7.0.

```powershell
# Validate the local candidate, including pending Phase 1 files.
python scripts/check_phase1.py --worktree
git diff --check

# After committing, validate exactly the files from HEAD.
python scripts/check_phase1.py
```

The checker exports selected paths from Git into an isolated folder under ignored `tmp/`. The worktree option prints each change it overlays. Check those paths before citing a result as release evidence. The script checks local file links, prints SHA-256 per runtime input and runs `npm ci` with lifecycle scripts disabled for both lockfiles. It uses a temporary loopback port, synthetic configuration and temporary installer profiles.

### Local candidate results

The final run used Git base `f4e71f2` with the Phase 1 overlay and a populated offline npm cache. The new files still need to be included in a release commit.

| Check | Observed result |
|---|---|
| Dependency and runtime isolation | 2 bridge packages, 95 MCP packages, 12 MCP tools. The 20 listed source files loaded without the private HUD recipe. |
| No-upload example | SHOP01 returned ShopModal at 640×440. Empty and dummy configuration produced the expected readiness flags. Both missing recipe endpoints returned 404. The full checkout served the optional recipe without executing it. |
| Automated suites | All 51 MCP tests and both installer tests passed. The MCP suite includes a real stdio client and simulated Figma and Studio behavior. |
| Documentation | Checked local file targets across 24 maintained Markdown documents, plus onboarding and roadmap anchors. External links and service availability are separate checks. |
| Exporter build | Both generated files matched after CRLF/LF normalization. |
| Studio build | The rebuilt model matched the tracked model byte for byte. |
| Source preservation | Original artifact hashes stayed unchanged. No plugins were installed. |

Initial sandbox runs hit registry DNS errors, a 60-second SDK timeout and a Windows temporary-folder cleanup error. Locked downloads were retried separately. The checker uses a shorter scratch path and sequential test files. The full candidate passed outside the sandbox with the npm cache offline and the original SDK timeout.

**Still unverified** First-time client setup on another machine, live Figma editing, Studio import, Play and devices, real Open Cloud credentials and image uploads. Distribution rights and repository visibility remain owner decisions. No GitHub release is implied.
