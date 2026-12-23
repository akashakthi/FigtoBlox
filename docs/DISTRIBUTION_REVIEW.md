# Phase 1 distribution review

**Audience** Existing internal maintainers · **Decision owner** Repository owner · **Status** Local validation only

The [file allowlist](phase1-runtime.json) defines an isolated **bridge and MCP smoke test**. Each path refers to that exact repository source file. It excludes plugins, skills, personal data and vendor payloads. Install locked dependencies locally for tests. This list is deliberately smaller than the developer checkout. It does not authorize publication or declare a license for the repository.

## P1.2 — source and permission register

| Material and source | Classification and permitted scope for this plan | Credit or condition | Review owner |
|---|---|---|---|
| Allowlist groups `bridge`, `connector` and `contracts` | Project-maintained code, internal test only | Keep Git authorship. Review dependencies and project rights before redistribution. | Maintainer |
| Allowlist group `example` | Project fixture, internal test only | SHOP01 is JSON with native UI. Keep its legacy compatibility fields. No external image pack required. | Maintainer |
| Root README, project guides, original planning notes and helper scripts | Project-maintained, internal only for now | Retain contributors and upstream links. Publish only reviewed, portable material. | Documentation owner |
| Figma exporter, Studio importer, build output, old bridge and reference-derived experiments | Unresolved for distribution | Inspect original authorship and permissions for source, embedded material and binaries. Legacy Framewisp identifiers and [reference analysis](REFERENCE_ANALYSIS.md) require review. Do not infer ownership from a local build. | Repository owner |
| npm packages in both lockfiles and Python tooling | Third-party, conditional | Use lockfile versions for installation. Check exact upstream notices before bundling. Exclude dependency directories. | Maintainer |
| UI UX Pro Max and taste-skill adaptations | Conditional, outside this test set | [Source records](../skills/game-ui-ux/references/sources.md), [Next Level Builder notice](../skills/game-ui-ux/references/LICENSE-ui-ux-pro-max.txt) and [Leonxlnx notice](../skills/game-ui-ux/references/LICENSE-taste-skill.txt). Keep notices with adapted material. | Skill owner |
| Figma library and authoring adaptations | Unresolved for wider sharing | Both pending skill folders carry `references/sources.md` and `LICENSE-figma.txt` identifying Figma Developer Terms. Preserve both notices. Verify scope before redistribution. | Skill owner |
| Juice Rulebook, private LihFolk vault, proprietary briefs, screenshots and reference style profiles | Internal only | Keep source attribution in private records. Exclude original material and unreviewed adaptations. | Design lead |
| Fonts, icons, artwork, audio, resource archives and motion library | Internal only or unresolved by item | Keep the optional UI Resources collection and creator records outside Git. No bundled fonts. Font family mappings do not include font files. Require a source and permission record per future asset. | Art lead |
| Achievement prototype, reference capture, generated artwork, project scripts and live-test helpers | Internal only | Keep project and generation provenance locally. Use a separate original example for onboarding. | Design lead |
| Environment files, local installation records, logs, backups, caches, user paths, session data and captures | Excluded | No credentials or machine-specific records in review artifacts. | Maintainer |

## History and operational boundaries

The original Phase 1 audit counted 982 UI Resources files and 13 Wisp Motion files. The public branch was rewritten to exclude `library/ui-resources/` from every revision. Wisp Motion is separate. The private offline gallery is optional and ignored by Git. Always check the staged paths before publishing. A historical filename check for environment files, keys, credentials, logs and local installation records found only the example environment file among those patterns. This check cannot establish that all file contents, deleted objects or remote-only refs are free of private data.

After the history rewrite, use a fresh clone. Preserve local work and private assets separately before switching checkouts. Reapply only reviewed changes. Merging an old branch can restore excluded history. Copies made before the rewrite may still contain those files.

## Change control

1. Start from an empty directory and copy only exact allowlisted paths. Reject absolute paths, traversal, symlinks, missing files and unexpected groups.
2. Record the source revision and file digests. Separately list any local changes used for validation. Keep development checks outside the allowlisted tree.
3. For each addition, update this register, check for private paths, dependency closure and terms, then repeat the isolated no-upload test. Do not package a live working directory or its generated test state.
4. Future designer bundles need their own file and rights review. The phase 6 installer and phase 9 release plan do not expand this test list automatically.
