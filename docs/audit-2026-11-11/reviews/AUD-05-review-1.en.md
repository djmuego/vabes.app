# AUD-05 cross-review 1

Reviewer: **Cursor-A** · Implementer: Cursor-B (chat 2) · Branch: `cursor/AUD-05` · Base: `461b97df63211fe8caa3cc7ba59d222c5df10354` · Head: `e0927212e89d80139b487deab14f4fd22a5c1e8b` · Task: `AUD-05-request-checks-architect-authority.en.md`

**Verdict: NO-GO**

## Review Summary

**Overview:** The branch delivers the core building blocks (`local-request-auth`, `safe-child-env`, architect modes, mode chip, registry policy) and focused AUD-05 tests pass, but the diff is outside the claimed file list, auth is not wired in `monitor-chat-image-runtime.mjs`, the worktree is not clean, and the full `app` suite regresses far beyond the baseline probe control (34+ net-new failing tests, mostly auth-related).

## Diff scope vs CLAIM / task

| Path | In CLAIM? | Note |
|------|-----------|------|
| 22 paths in diff (see below) | mostly yes | |
| `tools/patch-aud-05-index.mjs` | **no** | **BLOCKER** — outside BOARD CLAIM and task Files |
| `app/lib/architect-cli-errors.mjs` | no (not named) | small mask tweak; acceptable if intentional |
| Coordination / lanes | none | OK |

`git diff --name-status 461b97df..e0927212`:

```
M  app/index.html
M  app/lib/architect-cli-errors.mjs
A  app/lib/architect-cli-mode.mjs
A  app/lib/architect-cli-mode.test.mjs
A  app/lib/architect-mcp-config.mjs
M  app/lib/chats-hub.mjs
M  app/lib/chats-terminal.mjs
A  app/lib/local-request-auth.mjs
A  app/lib/local-request-auth.test.mjs
M  app/lib/monitor-chat-api.mjs
M  app/lib/monitor-power-policy-api.mjs
M  app/lib/monitor-session-token-route.mjs
M  app/lib/planning-architect-cli.mjs
M  app/lib/planning-architect-cli.test.mjs
M  app/lib/planning-chat-state.mjs
A  app/lib/safe-child-env.mjs
A  app/lib/safe-child-env.test.mjs
M  app/monitor.mjs
M  app/owl-brain.mjs
M  app/project-registry.mjs
M  app/project-registry.test.mjs
A  docs/audit-2026-11-11/evidence/AUD-05-evidence.en.md
A  tools/patch-aud-05-index.mjs
```

**Worktree:** `e0927212` on `.worktrees/cursor-AUD-05` — **not clean** (`?? .tmp-aud05-extra-fails.txt`). **BLOCKER** per REVIEWER step 2.

## `app/index.html` hunks

All hunks tie to scope items 8–9 (mode chip CSS, chip markup, `ARCHITECT_MODE_*` helpers, `architectMode` on `requestPlanningOwlChat`, click handler). No unrelated bundle rebuild (`VABES_PROJECT_PLAN_LAUNCH` untouched). **OK.**

## Scope table (task items 1–10)

| # | Scope item | Status | Evidence |
|---|------------|--------|----------|
| 1 | `local-request-auth.mjs` | **done** | `app/lib/local-request-auth.mjs`, tests |
| 2 | Handler + replace copy-paste in listed modules | **partial** | `monitor.mjs` uses `hostAllowed` at top of `createServer` and `denyUnlessTokenRoute` → `authorizeLocalRequest`; `monitor-chat-api`, `planning-chat-state`, `monitor-power-policy-api` updated. **Not updated:** `monitor-chat-image-runtime.mjs` (still inline host/token/origin at ~L88). MCP/library/stack/passport still use `LOCAL_ORIGIN_RX` + `chatRequestAuthorized` without `allowReadOnlyCors` for Luna origins (pre-existing pattern; Luna `luna://app` still blocked in MCP handler). |
| 3 | Widget / companion / launch / MCP board-status | **partial (deferred)** | Named in READY; no automated or live smoke in evidence |
| 4 | `safe-child-env.mjs` + terminal reuse | **done** | `chats-terminal.mjs`, `planning-architect-cli.mjs` |
| 5 | Stdin prompts, no `shell:true` + user text | **done** | `rejectsShellWithPromptArgv`, Claude stdin test, Cursor native path |
| 6 | Paid-mode stop | **done** | `planning-architect-cli.mjs` ~L543 `paid-mode` |
| 7 | `architectMode` + CLI argv table | **done** | `architect-cli-mode.mjs`, evidence `--help` lines |
| 8 | Page mode chip | **done** | `chats-hub.mjs` + surgical `index.html` |
| 9 | Advice prompt lines | **done** | `architectModePromptLines` |
| 10 | Registry `validateProjectsRoot` | **done** | `project-registry.mjs` + tests |

## Task Tests checklist

| Test requirement | Status | Note |
|------------------|--------|------|
| Host refused on `/`, `/api/status`, token route | **partial** | `hostAllowed` / `authorizeLocalRequest` unit tests only — no handler-level test for `/` or `/api/status` with `evil.example:7090` |
| Token GET foreign Host refused | **done** | `local-request-auth.test.mjs` |
| POST `Sec-Fetch-Site: cross-site` refused | **done** | |
| `safeChildEnv` allow/deny | **done** | |
| No `shell:true` + prompt argv | **done** | `architect-cli-mode.test.mjs` |
| Stdin metacharacters unchanged | **done** | `planning-architect-cli.test.mjs` |
| Built args per provider/mode | **done** | `architect-cli-mode.test.mjs` |
| Registry refuses System32 + home | **done** | `project-registry.test.mjs` |

## Tests (Node `D:\project\tools\node\node-v24.20.0-win-x64\node.exe`)

| Suite | Reviewer run | Implementer READY |
|-------|----------------|-------------------|
| Focused AUD-05 (+ `index-main-script-parse`) | **31/31 pass** | 42/42 (includes additional files not re-listed here) |
| Full `app` (`node --test --test-reporter=tap` in worktree) | **1406 tests, 1351 pass, 54 fail** | 1552 / 1488 / 63 |

**Vs control** `probe-app-2153-fail.txt` (baseline `461b97df`, 20 known fails):

| Metric | Reviewer | Implementer evidence |
|--------|----------|----------------------|
| Probe list still failing | **20/20** (0 fixed in reviewer run) | 17/20 (claims 3 fixed) |
| Fails not in probe list | **34** | 46 |
| Net vs probe | **+34 new failures** | **+43** |

Sample **new** failures tied to this branch (all lack `Host` in fixture headers after `chatRequestAuthorized` → `authorizeLocalRequest`):

- `chatRequestAuthorized matches /api/plan token + local Origin`
- `handleMcpApi GET list with token` / `POST refresh` / `405 for wrong method`
- `GET /api/chat requires token; POST send streams SSE with fake executor`
- `runtime exact routes require token and same Origin; static files are fixed allowlist` (chat-image)
- `power route is exact, private, and read-only on GET` (and related)

Full reviewer list: `D:\project\vabes.app\.tmp\audit\aud05-review1-fails.txt`

Per REVIEWER step 6: **BLOCKER** — suite must not add failures beyond the probe control unless expectations were intentionally changed and documented; here regressions are collateral from stricter auth without updating callers/tests.

## What's done well

- Central `authorizeLocalRequest` and early `hostAllowed` in `monitor.mjs` address S-01 for `/` and public GET routes on foreign Host.
- Architect mode argv table, MCP config path, advice prompt lines, and CLI hygiene (`safeChildEnv`, stdin, `rejectsShellWithPromptArgv`) are coherent and well-tested in focused suites.
- `index.html` changes are surgical; evidence documents CLI `--help` verification.

## BLOCKER

1. **BLOCKER — Full app suite probe regression.** **Fix:** Restore probe equality: update every failing test/fixture to include a valid local `Host` (and `port` where `chatRequestAuthorized` is called); re-run `node --test --test-reporter=tap` until fail set equals `probe-app-2153-fail.txt` exactly (20 names, no extras). **Acceptance:** diff of fail names vs control is empty.
2. **BLOCKER — `tools/patch-aud-05-index.mjs` in branch.** **Fix:** Remove the file from the branch or fold into an allowed dev-only location documented on BOARD; do not ship in task diff. **Acceptance:** `git diff --name-only 461b97df..HEAD` has no `tools/patch-aud-05-index.mjs`.
3. **BLOCKER — Scope item 2: `monitor-chat-image-runtime.mjs`.** **Fix:** Replace inline token/host/origin check (~L88) with `authorizeLocalRequest` (same pattern as `monitor-chat-api.mjs`); add/adjust test in `monitor-chat-image-runtime.test.mjs`. **Acceptance:** no duplicate regex auth in that module; image-route tests pass with valid Host.
4. **BLOCKER — Worktree not clean.** **Fix:** Remove `?? .tmp-aud05-extra-fails.txt` from worktree before next READY (keep lists under `.tmp/audit/` in primary if needed). **Acceptance:** `git status --porcelain` empty in task worktree.

## FIX (required before GO, after blockers)

1. **FIX — Handler-level host tests for `/` and `/api/status`.** Add tests (e.g. extend `local-request-auth.test.mjs` or a small `monitor-host-gate.test.mjs`) that simulate requests with `evil.example:7090` and assert 403 before body for `/` and `/api/status`. **Acceptance:** tests named in task checklist pass.
2. **FIX — Luna read-only CORS after Host check (scope 2).** Route MCP/library/stack auth through `authorizeLocalRequest(..., { allowReadOnlyCors: true })` where appropriate instead of `LOCAL_ORIGIN_RX` alone, so `CORS_READ_ONLY_ORIGINS` (including `luna://app`) still work after Host gate. **Acceptance:** existing Luna-oriented tests or a focused test for allowed read-only origin with valid Host.
3. **FIX — `chatRequestAuthorized` port parameter.** `handleChatApi` calls `chatRequestAuthorized(req, deps.token)` without `port`; wire `PORT` from monitor deps to avoid silent default `7090` mismatch. **Acceptance:** unit test with non-default port passes.

## Optional

- Remove or relocate `architect-cli-errors.mjs` diff if unrelated to AUD-05 mask scope.
- Document widget/companion/MCP smoke steps in evidence when owner-present (READY already defers acceptance probe).

## Verification story

- Tests reviewed: **yes** — focused green; full suite regressed vs probe.
- Build verified: **no** (not required for this task).
- Security checked: **yes** — host gate direction correct; incomplete migration in chat-image runtime; test suite documents integration gaps.

## Owner acceptance

Owner-present probe and live widget/terminal smoke remain **deferred** (acceptable for source-ready cross-review only after GO on code/tests above).