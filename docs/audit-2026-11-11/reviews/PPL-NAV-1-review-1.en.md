# PPL-NAV-1 review 1

**Reviewer:** Cursor-B · **Branch:** `cursor/PPL-NAV-1` · **Base:** `91cc145fdf2a290360845334e7167db7e8707281` · **Head:** `76a720953c8a44fa9f635807abb279ff7871484c` · **Verdict:** NO-GO

## Scope table (ruling 18)

| Item | Status | Evidence |
|------|--------|----------|
| `projectNavModel` + tests | done | `app/lib/project-nav-model.mjs` L24–116; `project-nav-model.test.mjs` L11–18 |
| `nextActions` + tests | done | `project-nav-model.mjs` L138–199; tests L32–64 |
| Legacy id map + unknown → overview | done | `LEGACY_SUB_TO_NAV_V2` L72–99; test L21–29 |
| Five tabs + panels behind `ui.projectNavV2` | partial | `project-plan-launch.mjs` v2 shell ~L278–3187; switch `data-project-nav-v2-toggle` L2994 |
| Default off + legacy menu unchanged | done | test `nav v2 off keeps legacy side nav order` L509–523 |
| No «Заглушка» in v2 render | done (unit) | test L489–505; stubs kept off menu via `PROJECT_NAV_V2_STUB_PANEL_SUBS` |
| Generated embed + parity | partial | `project-plan-launch-embed-parity.test.mjs` passes but embed has syntax defect (BLOCKER 1) |
| `index-main-script-parse` | not run alone | focused block passed in combined run (33/33) |

## Tests

- Focused: `project-nav-model.test.mjs`, `project-plan-launch.test.mjs`, `index-main-script-parse.test.mjs` — 33/33 pass.
- Embed parity: `project-plan-launch-embed-parity.test.mjs` — 1/1 pass (does not parse full index).
- Full app suite (worktree `cursor-PPL-NAV-1`, Node 24): 1399 pass / 22 fail / 1 skip.
- Base `91cc145`: 19 fail names (control for this base). Head adds **3 net-new** failures vs base (see BLOCKER 1).

## BLOCKER

1. **`tools/build-project-plan-launch.mjs` leaves a broken import tail in `app/index.html`.** `stripModuleSyntax` removes the opening `import {` line from `project-plan-launch.mjs` but not the continuation `{ projectNavModel, resolveLegacyProjectSub, nextActions } from './project-nav-model.mjs';`, which lands in the embed at `index.html` ~L17753. That makes three suite tests fail that passed on base: `candidate shared-file transformations are idempotent…` (`chats-tts-index-integration.test.mjs`), `candidate shared bundler compiles…` (`chats-tts-review.test.mjs`), `every embedded classic dashboard script parses…` (`owl-audio-runtime.test.mjs`). **Fix:** extend `stripModuleSyntax` to remove full multiline imports (or drop the `project-nav-model` import from the concatenated `project-plan-launch.mjs` body because `navModelPath` is already prepended). **Acceptance:** those three tests green at head; `node --check` or the existing parse tests on the full inline block pass.

## FIX

1. **READY line counts:** implementer quoted 1399/1422 pass; reviewer full run 1399 pass / 22 fail — align READY with failure count or cite base-relative 0 net-new after BLOCKER 1 is fixed.

## Notes (non-blocking)

- Slice 1 model and v2 DOM unit tests match the plan; runtime wiring for `loadUiProjectNavV2` lives in the main script (grep in `index.html`).
- Rebuild fixed `index embeds project plan launch bundle…` (was failing on base).