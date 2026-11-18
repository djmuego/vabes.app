# AUD-08 part 2 — review 1 (Cursor-A)

**Branch:** `cursor/AUD-08-r2`  
**Base:** `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`  
**Head:** `2ad990cbc9571730631253bb1773117c0e74e93d`  
**Reviewer:** Cursor-A  
**Verdict:** **NO-GO**

## Scope table (ruling 18)

| Item | Verdict | Evidence read |
|------|---------|---------------|
| 2 Rendering / template export | done | `app/lib/chats-message-template.mjs` L1–120; `app/lib/chats-incremental-render.mjs`; `app/lib/chats-hub.mjs` (export wiring); embed regen `tools/build-chats-hub.mjs`; `app/lib/chats-message-template.test.mjs` L8–22 |
| 3 Streaming view | done | `app/lib/chats-streaming-ui.mjs`; `app/lib/chats-streaming-ui.test.mjs`; `app/chats-conv-page.js` L34–38, L80+ |
| 5 Send path | **partial** | `app/monitor.mjs` L1558–1559 static routes; `app/chats-conv-page.js`; `app/index.html` L25703–25708 (**defect**, see BLOCKER 2) |
| 6 Failures row | done | `app/lib/chats-conv-error-row.mjs`; `app/lib/chats-conv-error-row.test.mjs` |
| 7 Drafts | done | `app/lib/chats-conv-drafts.mjs`; `app/lib/chats-conv-drafts.test.mjs` |
| 8 Legacy import | done | `app/lib/chats-conv-identity.mjs`; `app/chats-conv-page.js` boot paths |
| 9 Voice / hooks | done | `app/index.html` L25661–25665, L25795–25809 (legacy hooks unchanged); conv hooks in `bootChatsConvThread` |
| 10 Legacy when switch off | **partial** | `app/index.html` L25633–25640, L25708–25709, L24921, L25825; `app/lib/chats-service-v2-default.test.mjs` L10–23; v2 gate before conv send (**BLOCKER 2** breaks v2; legacy owl path L25778–25781 intact) |

Part 1 scope (item 1 client, item 4 markdown) unchanged on this diff; still present from `6e7958f`.

## Legacy path (`chat.serviceV2` off) — diff touch list

| Function / area | Why touched | Legacy behaviour |
|-----------------|-------------|------------------|
| `submitProjectPlanningMessage` | v2 guard L25708 | Guard false → existing `/api/owl` flow L25709–25822 unchanged |
| `renderChatsPage` | L24921 | `messages` from `loadProjectPlanningMessages` when v2 off |
| `chatServiceV2Enabled`, `ensureChatsConvScripts`, `bootChatsConvThread`, `submitProjectPlanningMessageConv`, `syncChatsConvSidebarDot` | new helpers | Early-return when v2 off; never call conv APIs |
| `convSidebarStoreView` | sidebar dots | Returns `null` when v2 off |
| hashchange listener L25825 | conv detach | No-op when v2 off |
| Defer `<script src="/chats-conv-*.js">` L2115–2117 | static load | Scripts define globals only; no fetch until v2 wiring runs |
| `VABES_CHATS_HUB` embed (template/toolbar) | scope 2 | Message HTML differs (shared template); send still uses owl path |

`renderChatMarkdown` / `VabesChatsConvClient` are not invoked on the legacy send path when the switch is off (guard at L25708).

## Tests

| Run | Result |
|-----|--------|
| Focused chats/conv/markdown/service-v2 tests | pass (via pattern run in review) |
| `chats-hub-embed-parity.test.mjs` | pass |
| `project-plan-launch-embed-parity.test.mjs` | pass |
| `index-main-script-parse.test.mjs` | pass |
| Whole suite `app/` default parallel | **1580 pass / 0 fail / 4 skip** (1584 tests); control `probe-app-0118-fail.txt` empty → **0 net-new** |

## BLOCKER

1. **Throw-away index patch scripts committed (ruling E1 / ANNOTATE-ELEMENT-1 addendum item 4).** The branch adds `tools/patch-aud-08-part2-index.mjs` and four `tools/fix-aud08-*.mjs` helpers. They are not referenced by `tools/build-chats-hub.mjs` or any documented embed generator. One-off patch scripts must not stay on the task branch.

2. **`ReferenceError` on the v2 send path.** `app/index.html` L25708: `return submitProjectPlanningMessageConv(key,bundle,opts);` inside `submitProjectPlanningMessage`, but `opts` is not in scope (the parameter is destructured `{projectOnly=false}` only). With `chat.serviceV2` true the send path throws before `submitProjectPlanningMessageConv` runs.

## FIX

1. Remove `tools/patch-aud-08-part2-index.mjs` and all `tools/fix-aud08-*.mjs` from the branch. Keep the resulting `app/index.html` / embed changes via `tools/build-chats-hub.mjs` and normal edits only (same rule as AUD-05 / ANNOTATE-ELEMENT-1).

2. At L25708 pass `{projectOnly}` (or the actual options object) instead of `opts`. Re-run focused conv send tests and `chats-service-v2-default.test.mjs`; add a small test that parses/evaluates the guard line if needed.

## Follow-up (not blockers)

- Owner-present acceptance with `chat.serviceV2` on remains deferred per task Mode.
- Shared message template changes legacy chat markup slightly while keeping the owl API path; note for owner smoke item 6 when the switch is enabled later.