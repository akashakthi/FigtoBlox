# FigtoBlox polish implementation

Scope approved 18 October 2026: implement the gaps in FIGBLOX_STATIC_AUDIT.md using our exporter/schema/importer, with independent implementation and regression fixtures.

## Checklist

- [ ] Layout: prototype overflow, inferred grids, Wrap/Grid, Hug/Fill, space-between, dynamic scroll, explicit fallback diagnostics.
- [ ] Fidelity: mixed RichText, text details, text-image override, ellipse/arc, layered fills/strokes, transform geometry, masks, blend/blur fallback, content shadows, tint masks and transparent-edge cleanup.
- [ ] Authoring: class overrides, exclusion, button detection, diagnostics with selection and scroll fix/reset.
- [ ] Workflow: image manifest/gallery/mapping/undo/history, ZIP handoff, import conflict policy and transactional rollback.
- [ ] Validation: exporter regressions, bridge/package tests, Studio engine tests, build/install, live Figma/Studio regression after reload.
- [ ] Documentation and skills: final capabilities and exact limitations, verification evidence.

Prefer native editable output when the engine can reproduce it. Unsupported appearance must use an explicit image fallback or an actionable warning; a zero-warning preview must not silently drop known appearance. A fallback does not claim fully native parity. Preserve source node identity and developer-owned Studio children/scripts.

The feature implementations are present, but these end-to-end acceptance items remain open. See POLISH_GUIDE.md for passed unit/engine/Play checks and the unresolved bridge route, Live timeout and gallery interaction checks. The user requested a push at this checkpoint before further debugging.
