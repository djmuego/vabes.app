# AUD-07 cross-review 1

Reviewer: **Cursor-C** (did not implement) · Implementer: Cursor-B (chat 2) · Branch: `cursor/AUD-07` · Base: `a80bba2612b3f50c5f9f5dbf54fd0e4022eecb4d` (`cursor/AUD-06`) · Head: `3499c2293f4eb1377a7f368f718573e9330514c2` · Worktree: `.worktrees/_review-C` (detached @ head; rulings 30, 47)

**Verdict: GO** (owner-present scope 4, 8 and Codex live success fixture remain follow-ups named in READY)

## Diff scope

`git diff --name-status a80bba2..3499c22`: conversation streaming modules + tests, `job-executor.mjs`, `monitor-conversation-api.mjs`, `monitor.mjs`, `owl-brain.mjs`, `tools/architect-smoke.mjs` + test. No `app/index.html`, no `BOARD.md`, no lane/coordination files. `app/lib/planning-architect-cli.mjs` unchanged (empty diff vs base; ruling 47).

## Ruling 47 checks

| Check | Result | Evidence |
|-------|--------|----------|
| `spawn` `shell: false`, argv arrays, stdin prompt, `safeChildEnv`, `windowsHide` | **pass** | `spawn-stream.mjs:36-42`, `run-provider-core.mjs:48-49` |
| No test starts real CLI | **pass** | All provider tests inject `runSpawnStream` / fake command; only `architect-smoke.test.mjs` uses `spawnSync(node, [script, '--fake', …])` |
| Inactivity 90s, absolute cap, cancel | **pass** | `spawn-stream.mjs:29-64,82-84`; tests `spawn-stream.test.mjs` |
| `paid-mode` when `apiKeySource` ≠ `none` | **pass** | `parse-claude.mjs:16-18`, `run-provider-core.mjs:70-71` |
| Codex no inherited `xhigh` | **pass** | `streaming-args.mjs:45-54` sets `model_reasoning_effort` from profile; defaults `high` max in `power-profiles.mjs` |
| Synthetic fixtures named | **pass** | `providers/fixtures/*-ok.synthetic.ndjson`, `codex-fail-limit.synthetic.ndjson` |
| `chat.serviceV2` false → legacy owl path untouched | **pass** | Conv routes gated `monitor.mjs` + `conversationApiEnabled` `monitor-conversation-api.mjs:209-210`; default `owl-brain.mjs` `serviceV2 === true` only |
| No synchronous process call in new product path | **pass** | Async `spawn` + async `taskkill` in `spawn-stream.mjs:110-124`; smoke refuses non-`--fake` `architect-smoke.mjs:43-46` |

## Scope items (ruling 18)

| # | Item | Status | File:line |
|---|------|--------|-----------|
| 1 | Adapter contract + unified events | **done** | `adapter.mjs:31-44`, `events.mjs:39-52` |
| 2 | Async spawn, NDJSON split, masked stderr | **done** | `spawn-stream.mjs`, `ndjson-splitter.mjs`, `run-provider-core.mjs:33-58` |
| 3 | Claude / Codex / Cursor adapters | **partial** | `claude.mjs`, `codex.mjs`, `cursor.mjs`, parsers; Cursor first-turn `agent create-chat` not in `streaming-args.mjs:58-71` (binding from stream `init` only) |
| 4 | Real NDJSON captures | **deferred (owner)** | Synthetic fixtures + tests; READY names owner capture |
| 5 | Inactivity / absolute / cancel / `taskkill` | **done** | `spawn-stream.mjs:29-64,110-124`; `absoluteCapMs` `streaming-args.mjs:75-77` |
| 6 | `planning.providerProfiles` power map | **done** | `power-profiles.mjs:14-24`, `owl-brain.mjs` planning merge; tests `power-profiles.test.mjs` |
| 7 | Bindings in `meta.json`, failover skip | **partial** | `bindings.mjs:19-21` + `bindings.test.mjs`; `legacyClaudeSessionId` exported `bindings.mjs:42-45` but not called from executor yet |
| 8 | `architect-smoke.mjs` | **partial (owner)** | Tool + `--fake` test `architect-smoke.test.mjs`; live run exit 2 without `--fake` |
| 9 | Wire behind `chat.serviceV2` | **done** | `job-executor.mjs:17-18`, `streaming-executor.mjs`, monitor deps `monitor-conversation-api.mjs:67-71` |

## Tests (Node 24, `_review-C` @ `3499c22`)

| Check | Result |
|-------|--------|
| Focused provider suite (`providers/*.test.mjs`, `streaming-executor.test.mjs`, `architect-smoke.test.mjs`) | **24/24 pass** |
| Whole app: `cd app; node --test --test-reporter=tap` | **1428 pass / 20 fail / 1 skip** (`# tests 1449`) |
| vs `probe-app-0004-fail.txt` (per READY) | **0 net-new** failing names (20 match; two `owl-flight` names absent this run, allowed per REVIEWER §6) |

## BLOCKER

None.

## FIX (follow-up, not defects blocking merge)

1. **Cursor create-chat** — On first turn with no `chatId`, run `agent create-chat` (or document equivalent) before the streaming turn, as in task scope 3; acceptance: `streaming-args.test.mjs` covers empty binding → argv includes create-chat path.
2. **Legacy Claude session read** — Wire `legacyClaudeSessionId` (or equivalent read of `claude-chat-sessions`) into streaming executor bootstrap so v1 sessions resume when `serviceV2` is enabled; acceptance: test with temp session file → adapter receives prior `sessionId`.

## Sign-off

Cursor-C