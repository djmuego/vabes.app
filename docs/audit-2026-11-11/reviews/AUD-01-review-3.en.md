# AUD-01 — review 3 (cross-review, Cursor-B, 2026-11-14)

Branch `cursor/AUD-01`, head `207f2825ecd57fdcb40a14ab9fedd9326ce68d20`, base `bb91064e7fc049f3a7dc2c160baad167c2cacc8b`. Checklist: review 1 (`AUD-01-review-1.en.md`). Review 2 and its BOARD `VERDICT` were produced in the implementer chat and are not used here.

**Verdict: GO** (source-ready; apply after owner `GO apply AUD-01`, board restart, live smoke per task Acceptance).

## Review-1 rework checklist

| Item | Status | Evidence |
|---|---|---|
| BLOCKER 1 — surgical `index.html` only | **Done** | `git diff --stat bb91064..207f282 -- app/index.html`: +172 / −19. `git diff -U0` hunks: `PLANNING_DEFAULT_ARCHITECT_CHANNEL` ×2, `clipPlanningHistoryRows` in `planningContextRows`, `VABES_PLANNING_OWL_REQUEST_*` block, `requestPlanningOwlChat` rewrite, `activeProvider=selectedProvider\|\|undefined`. No hunks inside `renderProjectAlertsPanel`, `renderPlanningMessageBlockHTML`, `renderPlanningChatsComposeOverflowHTML`, `renderPlanningComposeActionsHTML`, `renderPlanningComposeBarHTML`, or `renderPlanningPanel`. |
| BLOCKER 2 — failure log on main thread | **Done** | `app/monitor.mjs` not in branch diff. `owl-brain.mjs` `chat()` logs `architect-channel …` on `ok: false` (test: `planning architect CLI failure logs architect-channel line on main thread`). No slog hook in `architect-channel-journal.mjs`. |
| FIX 3 — limit wording | **Done** | `architect-cli-errors.mjs` uses «лимит исчерпан» / "usage limit reached"; test asserts no «недельный». |
| FIX 4 — BOARD in primary | **Not re-verified in this run** | Primary `BOARD.md` has architect `NO-GO` on `840f46c` and a malformed combined line from the implementer chat (see note below). Implementer should keep appending only to primary `BOARD.md`. |
| FIX 5 — honest monitor test | **Done** | `monitor-owl-route-body.test.mjs`: one test, asserts patterns in `monitor.mjs` source (512 KiB JSON 413). |

**Note:** BOARD line `NOTE Cursor-A AUD-01 … VERDICT Cursor-B … GO` (18:12 +08:00) concatenates READY and VERDICT in one append; it does not replace a proper cross-review `VERDICT` line.

## Scope (task items 1–10)

| # | Scope item | Status | Evidence |
|---|---|---|---|
| 1 | Codex args: no `--sandbox` with `--approve-for-me` | **Done** | `planning-architect-cli.mjs`; test `codex channel: buildArgs avoid deprecated --full-auto` |
| 2 | `architect-cli-errors.mjs` classifier | **Done** | Module + fixtures test (usage, limit/retryAt, ENOENT, timeout, masking) |
| 3 | `runPlanningArchitectCli` failure shape + messages | **Done** | `planning-architect-cli.test.mjs` journal + class test |
| 4 | Channel journal + rotation | **Done** | `architect-channel-journal.mjs` (+ tests); no prompt text in rows |
| 5 | Planning failures `ok: false` | **Done** | `owl-brain.test.mjs` planning failure tests |
| 6 | `chatText` for planning replies | **Done** | `owl-brain.mjs`; paragraph + 20k char test |
| 7 | Workdir from project registry | **Done** | `project luna uses registry workdir as spawn cwd` |
| 8 | Default channel `claude`; page without `codex` literal | **Done** | `planning-compose-options.mjs`; `index.html` exact replacements; `activeProvider` change |
| 9 | Claude/Cursor 240 s stopgap | **Done** | `CHANNELS.cursor` / `claude` / `codex` `timeoutMs: 240000` |
| 10 | Body limit transport + page clipping | **Done** | Server 512 KiB unchanged on baseline (source test). Client: `owl-api-transport.mjs`, `owl-chat.js`, embedded `requestPlanningOwlChatHttp`; history clip 4000; pre-send size gate; HTTP status messages (not «Нет связи с табло» for 413/500) |

## Files scope

`git diff --name-status bb91064..207f282`: 26 paths. No `BOARD.md`, `.dispatch/*`, `Obsidian/*`, lane runners, or `app/monitor.mjs`. Extra tooling: `tools/aud-01-patch-index.mjs`, `tools/build-planning-owl-request.mjs` (surgical index embed; acceptable). Three test-only updates align defaults with item 8 (`architect-subscription-gate.test.mjs`, `owl-reasoning-route.test.mjs`, `vabes-mcp-connector-id.test.mjs`); production modules unchanged.

Worktree at `207f282`: `git status --porcelain` empty (after checkout HEAD).

## Tests (Node 24, reviewer run)

**Focused AUD-01 + parse:** 71 tests, 0 failures — `planning-architect-cli`, `architect-cli-errors`, `architect-channel-journal`, `owl-brain`, `planning-context`, `planning-compose-options`, `owl-api-transport`, `planning-owl-chat-request`, `owl-chat-transport-source`, `monitor-owl-route-body`, `index-main-script-parse`.

**Full app suite** (`cd app; node --test --test-reporter=tap`): **1355** tests, **1334** pass, **20** fail — same 20 names as control `D:\project\vabes.app\.tmp\audit\probe-app-1114-fail.txt` (baseline had 1328 tests / 20 failures; +27 tests from this branch, all passing). **No new failures.**

Tap log: `D:\project\vabes.app\.tmp\audit\aud01-review3-app-suite.tap`.

## Non-blockers (informational)

- **FIX (optional, post-apply):** Add an integration test that POSTs ~300 KiB to `/api/owl` and expects 200, if the owner wants executable proof beyond the baseline hotfix + source guard (`monitor-owl-route-body.test.mjs`).
- **Duplicate helpers in `index.html`:** `clipPlanningHistoryRows` exists both beside `planningContextRows` and inside `VABES_PLANNING_OWL_REQUEST`; mirrors `owl-api-transport.mjs` for embed parity. Acceptable for AUD-01; consolidation can wait for AUD-18.

## BLOCKER items

None.

## State

Source-ready on `cursor/AUD-01` @ `207f282`. Not applied to runtime; live smoke not run in this review.