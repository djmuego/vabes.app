# AUD-18B cross-review 1

Reviewer: **Cursor-A** (did not implement) · Implementer: Cursor-B (chat 2) · Branch: `cursor/AUD-18B` · Base: `9c0c85b78777c49f41fcda56b0e6c5d43396412d` · Head: `ba5d4b76b01be7c3aa6564e70365a4ea1b145991` · Task: `AUD-18B-known-failures-green.en.md` · Control: `probe-app-0004-fail.txt`

**Verdict: GO**

## Review Summary

**Overview:** All 22 control failures are resolved (17 expectation/harness repairs, 3 architect-allowed skips, 2 W89 skips). Full app suite on Node 24 is green with **1401 tests, 1397 pass, 0 fail, 4 skip**. Provider-limit VM harness runs real `laneProviderLimit`/`laneStatus` slices from `monitor.mjs`; mutation check fails all three tests when `laneProviderLimit` is broken. No `app/index.html` in diff; drift report is complete. `batch-ui-index-patch.mjs` is imported only from test files on primary (no `tools/` consumer).

## Diff scope

`git --no-optional-locks diff --name-status 9c0c85b..ba5d4b76`: 15 test/helper paths + 2 evidence docs. **No** coordination files, lane runners, or product modules outside test-local helpers.

**Finding (non-blocker):** worktree has untracked `.tmp-aud18b-suite*.tap` and `.tmp-chats-diff.txt` (READY hygiene).

## Scope / triage table

| Triage row / area | Status | Evidence |
|-------------------|--------|----------|
| Stale expectations (catalog tabs, nav, planning, power dispose, cyber-home, assistants, batch UI) | **done** | Assertions track live embed/source; citations in `AUD-18B-evidence.en.md` |
| CWD path tests (sections collapse, chat image) | **done** | `import.meta.url`; pass from repo root and `app\` (reviewer-run) |
| Provider-limit trio | **done** | Harness slice + `resolveMonitorProviderLimit` import; mutation check |
| MCP handshake | **deferred** | `test.skip` + AUD-03 reason |
| Owl-flight (2) | **skip W89** | In control fail list; skip reasons documented |
| Embed drift read-only | **done** | `embed-drift-1114.en.md`; index restored, not committed |
| `mcp-host` product | **n/a** | Out of scope |

## Assertion / skip audit (queue 2026-11-15)

| Check | Result |
|-------|--------|
| Loosened assertions without citation | **none found** — dashboard test narrows placement; catalog tabs exact `professions` first |
| Undocumented skips | **none** — 4 skips match allowed set (AUD-03, W89×2, win32 POSIX pre-existing) |
| `batch-ui-index-patch.mjs` non-test use | **none** on primary |
| Deleted tests / `assert.ok(true)` | **none** |

## Tests (Node `D:\project\tools\node\node-v24.20.0-win-x64\node.exe`, reviewer-run 2026-11-15)

| Suite | Result |
|-------|--------|
| `provider-limit-integration.test.mjs` | **3/3 pass** |
| Mutation: break `laneProviderLimit` in `monitor.mjs` | **3/3 fail**, then `monitor.mjs` restored clean |
| Full `app` (`node --test --test-reporter=tap`) | **1401 tests, 1397 pass, 0 fail, 4 skip** |
| vs `probe-app-0004-fail.txt` | **22/22 former fails addressed**; 0 new failures; count stable |

## BLOCKER

None.

## FIX (hygiene)

1. **FIX — Clean worktree untracked artifacts.** Remove or gitignore `.tmp-aud18b-suite*.tap`, `.tmp-chats-diff.txt` before next READY. **Acceptance:** `git status --porcelain` empty in `.worktrees/cursor-AUD-18B`.

## What's done well

- Evidence table ties each file to triage class and citation; drift probe documents per-function judgment without committing embeds.
- Provider-limit repair keeps product source in the VM instead of copying limit logic into the test.

## Verification story

- Tests reviewed: **yes** (full suite + path dual-run + mutation)
- Build verified: **n/a**
- Security checked: **n/a** (test-only diff)

Signed **Cursor-A**