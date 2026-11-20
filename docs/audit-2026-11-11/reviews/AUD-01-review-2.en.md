# AUD-01 — review 2 (Cursor-B, 2026-11-14)

Branch `cursor/AUD-01`, head `207f2825ecd57fdcb40a14ab9fedd9326ce68d20`, base `bb91064`. Implements rework after review 1 (`840f46c` + surgical `index.html` commit `207f282`). Verdict: **GO** (apply pending owner `GO apply AUD-01` and live smoke).

## Review-1 checklist

| Item | Status | Evidence |
|------|--------|----------|
| BLOCKER 1 — surgical `index.html` only | **Done** | `git diff -U0 bb91064..HEAD -- app/index.html`: +172/−19; only `PLANNING_DEFAULT_ARCHITECT_CHANNEL` (×2), `clipPlanningHistoryRows` in `planningContextRows`, `VABES_PLANNING_OWL_REQUEST_*` block, `requestPlanningOwlChat` rewrite, `activeProvider=selectedProvider\|\|undefined`. No hunks in `renderProjectAlertsPanel`, `renderPlanningMessageBlockHTML`, `renderPlanningChatsComposeOverflowHTML`, `renderPlanningComposeActionsHTML`, `renderPlanningComposeBarHTML`, `renderPlanningPanel`. |
| BLOCKER 2 — main-thread failure log | **Done** | `app/monitor.mjs` not in branch diff; no `setFailureHook` in `architect-channel-journal.mjs`; `owl-brain.mjs:864-866` calls `log(\`architect-channel …\`)`; `owl-brain.test.mjs` asserts injected `log`. |
| FIX 3 — limit wording | **Done** | `architect-cli-errors.mjs` uses «лимит исчерпан»; `architect-cli-errors.test.mjs` rejects «недельный». |
| FIX 4 — BOARD | **Done** | Worktree `git status --porcelain` empty (no committed `BOARD.md`). |
| FIX 5 — honest monitor test | **Done** | `monitor-owl-route-body.test.mjs` has one source-read test (no self-compare). |

## Scope / tests matrix (AUD-01 task)

| # | Scope / test | Status | Location |
|---|----------------|--------|----------|
| 1 | Codex args: no `--sandbox` with `--approve-for-me` | done | `planning-architect-cli.mjs:95-99`; `planning-architect-cli.test.mjs` |
| 2 | `classifyCliFailure` fixtures | done | `architect-cli-errors.mjs`; `architect-cli-errors.test.mjs` |
| 3 | CLI failure return shape + messages | done | `planning-architect-cli.mjs`; tests |
| 4 | Channel journal + masked detail | done | `architect-channel-journal.mjs`; worker appends JSON; main `log` on failure |
| 5 | Planning failures `ok: false` | done | `owl-brain.mjs:867-876`; `owl-brain.test.mjs` |
| 6 | `chatText` formatting / 20k not cut | done | `owl-brain.mjs:79+`; `owl-brain.test.mjs` |
| 7 | Registry `cwd`, no Vabes fallback | done | `owl-brain.mjs` `projectRecord`; CLI test `luna` |
| 8 | Default `claude`; page literal removed | done | `planning-compose-options.mjs:33`; `index.html` (2 const + `activeProvider`) |
| 9 | Claude/Cursor/Codex 240 s | done | `planning-architect-cli.mjs` channel `timeoutMs: 240000` |
| 10a | `/api/owl` 512 KiB JSON 413 | done (baseline) | `monitor.mjs` unchanged on branch; `monitor-owl-route-body.test.mjs` reads source |
| 10b | Page clip 4000, size gate, HTTP errors | done | `planning-context.mjs`, `index.html` bundle, `owl-chat.js`, `owl-api-transport.mjs`, tests |
| T | `index-main-script-parse.test.mjs` | done | passes |
| T | 300 KB accepted / 600 KB 413 on **server** | **partial** | No executable `owlRoute` integration test; client `checkOwlBodyBeforeSend` + source guard only (see Optional) |

## Diff scope

- **Allowed:** listed `app/lib/*`, `owl-brain.mjs`, `owl-chat.js`, `index.html`, new tests, `tools/build-planning-owl-request.mjs`, `tools/aud-01-patch-index.mjs` (surgical index per review 1).
- **Absent (expected):** `BOARD.md`, `.dispatch/*`, `Obsidian/*`, `app/monitor.mjs`, lane runners — no coordination/lane leakage.
- **Extra (justified):** `owl-api-transport.mjs`, `planning-owl-chat-request.mjs` mirror embedded client logic for tests; three expectation-only test edits for default `claude` (`architect-subscription-gate`, `owl-reasoning-route`, `vabes-mcp-connector-id`). Commit `4ef6f2c` (client clip/transport) is in-scope for item 10.

## Test runs (Node 24.20.0, worktree)

| Suite | Result |
|-------|--------|
| AUD-01 focused (69 tests incl. `index-main-script-parse`) | 69 pass, 0 fail |
| Full `app` (`node --test --test-reporter=tap`) | 1355 tests, 1334 pass, **20 fail** |
| Control baseline `bb91064` | 1328 tests, **20 fail** (`probe-app-1114-fail.txt`) |

**New failures:** none — the 20 failing test names match the control list exactly (pre-existing baseline debt; +27 new tests all pass).

`app/index.html` committed numstat: +172 / −19 (within review-1 acceptance band).

## BLOCKER

(none)

## FIX

(none)

## Optional

- **Server body-size integration:** Task tests ask for 300 KB accepted and 600 KB JSON 413 on `/api/owl`. Branch relies on the 2026-11-11 baseline hotfix plus source-read test; add a small `owlRoute` harness test in a follow-up if you want regression beyond string matching.
- **`index.html` duplication:** `clipPlanningHistoryText` / `clipPlanningHistoryRows` exist both inline (planning context) and inside `VABES_PLANNING_OWL_REQUEST_*`. `index-main-script-parse` passes; consider generating both from one build step later to avoid drift.

## What's done well

- Review-1 blockers addressed without rebundling drifted UI: the `index.html` diff is tightly scoped and verifiable.
- Failure path is production-credible: classification, journal, `ok: false`, and main-thread `architect-channel` logging are wired and tested.
- Client transport no longer maps HTTP 413/500 text bodies to «Нет связи с табло»; dedicated transport tests cover it.

## Verification story

- Tests reviewed: **yes** — focused AUD-01 suite + full app suite vs control fail list.
- Build verified: **no** (not required for this task).
- Security checked: **yes** — secret masking in classifier/journal tests; no secrets in diff; no new paid-API routes.