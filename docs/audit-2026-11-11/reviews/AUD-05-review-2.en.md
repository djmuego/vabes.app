# AUD-05 cross-review 2 (rework after review-1)

Reviewer: **Cursor-A** · Implementer: Cursor-B (chat 2) · Branch: `cursor/AUD-05` · Base: `461b97df63211fe8caa3cc7ba59d222c5df10354` · Head: `ff8976100ec1bb81c3879d4d173e62aa750765bc` · Task: `AUD-05-request-checks-architect-authority.en.md` · Prior: `AUD-05-review-1.en.md` (NO-GO)

**Verdict: GO**

## Review Summary

**Overview:** Rework closes all four review-1 BLOCKERs: probe-equal full app suite, out-of-scope patch tool removed, `monitor-chat-image-runtime.mjs` on `authorizeLocalRequest`, clean worktree. Focused AUD-05 suite **42/42**; app suite **1406 tests, 1385 pass, 20 fail** with **exact** match to `probe-app-2153-fail.txt` (0 extras). Residual review-1 FIX items (handler-named host tests for `/` and `/api/status`; Luna read-only origin on MCP/library/stack) remain recommended before owner-present smoke but do not regress the baseline probe.

## Prior review BLOCKER checklist

| review-1 BLOCKER | On `ff897610` |
|------------------|----------------|
| 1 — App suite vs probe (+34 net-new) | **fixed** — reviewer run 20 fails, 0 names outside probe |
| 2 — `tools/patch-aud-05-index.mjs` | **fixed** — absent from `git diff --name-only 461b97df..ff897610` |
| 3 — `monitor-chat-image-runtime.mjs` auth | **fixed** — `authorizeLocalRequest` at selection route; `port` from `monitor.mjs` |
| 4 — Dirty worktree | **fixed** — `git status --porcelain` empty |

## Prior review FIX checklist (carry-forward)

| review-1 FIX | On `ff897610` |
|--------------|----------------|
| FIX 1 — Handler-level host tests for `/` and `/api/status` | **open** — `hostAllowed` gates all traffic at `monitor.mjs` L1482; tests cover `hostAllowed` / `sessionTokenRouteAllowed` and image-runtime `attacker:7090`, not dedicated `/` or `/api/status` handler cases named in task Tests |
| FIX 2 — Luna read-only CORS after Host | **partial** — `CORS_READ_ONLY_ORIGINS` + `applyReadOnlyCors` in `monitor.mjs`; MCP/library/stack still pre-check `LOCAL_ORIGIN_RX` and call `chatRequestAuthorized` without `allowReadOnlyCors: true` |
| FIX 3 — `chatRequestAuthorized` port wiring | **fixed** — `handleChatApi` passes `port`; third parameter on `chatRequestAuthorized` |

## Diff scope

`git --no-optional-locks diff --name-status 461b97df..ff897610`: 37 paths — core AUD-05 modules, surgical `app/index.html`, evidence, plus test-only helpers (`loopback-test-headers.mjs`) and API test fixtures. **No** coordination files, lane runners, or `tools/patch-aud-05-index.mjs`. Worktree porcelain clean.

## `app/index.html` hunks

Hunks limited to architect mode chip CSS/markup, `ARCHITECT_MODE_*` helpers, `architectMode` on `requestPlanningOwlChat`, chip click handler. No unrelated bundle rebuild. **OK.**

## Scope table (task items 1–10)

| # | Scope item | Status | Evidence |
|---|------------|--------|----------|
| 1 | `local-request-auth.mjs` | **done** | module + tests |
| 2 | Handler + module call sites | **partial** | `hostAllowed` early in `monitor.mjs`; `authorizeLocalRequest` in chat, planning, power, image runtime; MCP/library/stack retain `LOCAL_ORIGIN_RX` pre-check (Luna read-only path incomplete) |
| 3 | Widget / companion / launch / MCP smoke | **partial (deferred)** | READY + evidence; no live loopback smoke |
| 4 | `safe-child-env.mjs` + terminal | **done** | architect CLI + `chats-terminal.mjs` |
| 5 | Stdin prompts, no `shell:true` + user text | **done** | focused tests green |
| 6 | Paid-mode stop | **done** | `planning-architect-cli.mjs` + `architect-cli-errors.mjs` message |
| 7 | `architectMode` + CLI argv | **done** | `architect-cli-mode.mjs`; prior CLI `--help` evidence |
| 8 | Page mode chip | **done** | `chats-hub.mjs` + `index.html` |
| 9 | Advice prompt lines | **done** | `architectModePromptLines` |
| 10 | Registry `validateProjectsRoot` | **done** | `project-registry.mjs` + tests |

## Task Tests checklist

| Test requirement | Status | Note |
|------------------|--------|------|
| Host refused on `/`, `/api/status`, token route | **partial** | Unit + session-token + image-runtime host cases; no test names explicitly hitting `/` or `/api/status` on the server handler |
| Token GET foreign Host refused | **done** | `local-request-auth.test.mjs` |
| POST `Sec-Fetch-Site: cross-site` refused | **done** | |
| `safeChildEnv` allow/deny | **done** | |
| No `shell:true` + prompt argv | **done** | |
| Stdin metacharacters unchanged | **done** | |
| Built args per provider/mode | **done** | |
| Registry refuses System32 + home | **done** | |

## Tests (Node `D:\project\tools\node\node-v24.20.0-win-x64\node.exe`, reviewer-run 2026-11-14)

| Suite | Result |
|-------|--------|
| Focused AUD-05 (7 files per READY; `project-registry.test.mjs` at `app/` root) | **42/42 pass** |
| Full `app` (`node --test --test-reporter=tap`) | **1406 tests, 1385 pass, 20 fail, 1 skip** |
| vs control `probe-app-2153-fail.txt` | **20/20 names match, 0 extras** (TAP: `.tmp/audit/aud05-review2-suite.txt`) |

## BLOCKER

None (review-1 blockers closed; no new probe regressions).

## FIX (recommended before owner-present apply smoke)

1. **FIX — Named host tests for `/` and `/api/status`.** Add minimal handler or integration tests with `evil.example:7090` asserting 403 before body. **Acceptance:** task Tests host bullet satisfied by name.
2. **FIX — Luna read-only origins on MCP/library/stack.** Replace duplicate `LOCAL_ORIGIN_RX` gates with `authorizeLocalRequest(..., { allowReadOnlyCors: true })` (or extend `chatRequestAuthorized`) and one focused test with `luna://app` + valid Host. **Acceptance:** scope item 2 fully done.

## Optional

- Widget/companion/MCP loopback smoke in evidence when owner-present.

## What's done well

- Probe-equal rework: systematic `loopback-test-headers.mjs` and fixture Host headers without changing baseline failure semantics.
- Global `hostAllowed` before routing closes S-01 for `/` and public GET routes on foreign Host.
- Image runtime auth migration and architect mode slice remain coherent and well-tested in focused suites.

## Verification story

- Tests reviewed: **yes** — focused 42/42; full suite matches probe.
- Build verified: **no** (not required for this task).
- Security checked: **yes** — host gate at server entry; Luna CORS path still partial on some APIs.

## Owner acceptance

Owner-present probe (advice mode, probe.txt, tool count) and live widget/terminal smoke remain **deferred** per READY; acceptable for cross-review GO on source/tests above.

---

Signed **Cursor-A**