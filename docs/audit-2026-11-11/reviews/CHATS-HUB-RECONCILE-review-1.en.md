# CHATS-HUB-RECONCILE review 1

Reviewer: **Cursor-A** · Branch: `cursor/CHATS-HUB-RECONCILE` · Head: `84775aab9cbc5f4b0fb294bcc607cbd0087f3701` · Base: `2f84826312c2d91c3297b0af3cb978151236e51d` · Worktree: `_review-A` (detached at head)

**Verdict: NO-GO** — Slice 0 reconciles sources and byte parity is real, but the new parity test rewrites `app/index.html` in the worktree during the default (parallel) app suite and adds a red test (`index-main-script-parse`) not present on the base.

## Scope (`CHATS-HUB-RECONCILE.en.md`)

| Item | Status | Evidence |
| --- | --- | --- |
| 1 — Generator on temporary copy; byte diff vs embed | done | `app/lib/chats-hub-embed-parity.test.mjs:30-53` backups live index, runs `tools/build-chats-hub.mjs`, compares markers, restores in `finally`; parity green at head |
| 2 — Move differing embed regions into source unchanged | done | `app/lib/chats-hub.mjs:701-703` legacy bridge duplicate row; `:739` terminal cycle hint; `app/lib/planning-context.mjs:9-21` inlined `clipPlanningHistory*` (was import from `owl-api-transport.mjs`) |
| 3 — Parity test: byte compare + `vm.Script`; mutation fails | done | `chats-hub-embed-parity.test.mjs:16-28,48-49`; reviewer mutation on `renderChatsHubPage` → parity failed; `git checkout --` restore |
| 4 — Report regions + drift items | done | `docs/audit-2026-11-11/evidence/CHATS-HUB-RECONCILE.en.md:5-11` maps rows to `embed-drift-1114.en.md` chats-hub table |
| Tests — parity, hub tests, parse, full suite | partial | Focused 21/21; base default suite 1455 / 0 fail / 4 skip; head `--test-concurrency=1` 1456 / 0 fail / 4 skip; head **default parallel** 1456 / **1 fail** / 4 skip |
| Acceptance — no `app/index.html` in diff | done | `git diff --name-status 2f84826..84775aa` → `A` parity test, `M` `chats-hub.mjs`, `M` `planning-context.mjs`, `A` evidence only |

## Regions reconciled (embed → source)

1. Legacy browser-bridge duplicate inside `chats-browser-frames` — `app/lib/chats-hub.mjs:702` (live embed artifact; includes mismatched `</p>` closing tag carried verbatim from embed).
2. Terminal cycle hint — `app/lib/chats-hub.mjs:739`.
3. Inlined `clipPlanningHistoryText` / `clipPlanningHistoryRows` — `app/lib/planning-context.mjs:9-21` (embed carried inlined helpers; `planningContextRows` still calls `clipPlanningHistoryRows` at `:27`).

## Tests (reviewer, `cd app`, Node 24)

| Run | tests | pass | fail | skip | Notes |
| --- | ---: | ---: | ---: | ---: | --- |
| Focused (parity + `chats-hub*` + parse + browser embed) | 21 | 21 | 0 | 0 | |
| Full suite @ base `2f84826` | 1455 | 1451 | 0 | 4 | `_review-A` detached base |
| Full suite @ head, `--test-concurrency=1` | 1456 | 1452 | 0 | 4 | |
| Full suite @ head, default parallel | 1456 | 1451 | **1** | 4 | Failing name below |

**New failure vs base (default parallel):** `main dashboard script block parses (no duplicate const in click handler)` — `app/lib/index-main-script-parse.test.mjs` (`not ok` #607 in `.tmp/audit/chats-hub-reconcile-suite.tap`). Not in base control (0 failures at `2f84826`).

## BLOCKER

1. **Parity test mutates shared `app/index.html` during the full suite.** `chats-hub-embed-parity.test.mjs:41-51` runs the generator against the worktree `app/index.html` while other tests read the same file in parallel. Default app suite is red with the failure above; `--test-concurrency=1` masks the race. Task acceptance requires a green suite on this base (0 failures at `2f84826`; ruling 29).

## FIX

1. Build only on a copy under `.tmp/chats-hub-reconcile/` (or add `tools/build-chats-hub.mjs` optional HTML path with default unchanged). Never open the worktree `app/index.html` for write during `node --test` in default parallel mode. Re-run full suite without `--test-concurrency=1`: 1456 tests, 0 fail, same 4 skips as base (+1 parity test).

## FIX (follow-up, not blocking slice 0)

1. After AUD-08, clean up the duplicate legacy bridge row (`chats-hub.mjs:702`) when the embed is regenerated intentionally — it is live drift copied verbatim for byte parity today.