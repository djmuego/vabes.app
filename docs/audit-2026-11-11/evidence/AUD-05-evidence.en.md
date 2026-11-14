# AUD-05 evidence (source-ready branch)

Date: 2026-11-14  
Branch: `cursor/AUD-05` (worktree `.worktrees/cursor-AUD-05`)  
Base: `baseline/primary-20261114-2153` @ `461b97df63211fe8caa3cc7ba59d222c5df10354`  
Agent: Cursor-B (rework pass after Cursor-A review-1 NO-GO; no apply)

## Scope items 1–10 (implementation state)

| # | Item | State | Notes |
|---|------|-------|-------|
| 1 | `local-request-auth.mjs` | done | Host + token + Origin + Sec-Fetch-Site rules |
| 2 | Handler + module call sites | done | `monitor.mjs`, chat APIs, **`monitor-chat-image-runtime.mjs`** via `authorizeLocalRequest` |
| 3 | Widget / companion / launch / MCP | partial | No live loopback smoke in this session; unit tests green |
| 4 | `safe-child-env.mjs` | done | Architect CLI + `chats-terminal.mjs` |
| 5 | Stdin prompts, no `shell:true` + user text | done | Includes regression test |
| 6 | Claude `paid-mode` on API-key source | done | Fails job when source ≠ `none` |
| 7 | `architectMode` + per-provider argv | done | Flags matched to installed CLIs (prior pass) |
| 8 | Page mode chip | done | `chats-hub.mjs` + embed + inline script in `index.html` |
| 9 | Orchestrator prompt matches mode | done | `architectModePromptLines` in advice mode |
| 10 | Registry `validateProjectsRoot` | done | New paths refused; existing bad paths warned |

**Deferred:** owner-present acceptance probe (empty temp folder, live CLIs, probe.txt).

## Review-1 blocker fixes (this pass)

| Blocker | Fix |
|---------|-----|
| App suite vs probe | Loopback `Host` on API fixtures; `loopback-test-headers.mjs`; index-vm stubs for `architectMode`; owl-flight tests use quiet-off schedule for local TZ |
| `tools/patch-aud-05-index.mjs` | Removed from branch (`git rm`) |
| `monitor-chat-image-runtime.mjs` | Selection route uses `authorizeLocalRequest`; `port` wired from `monitor.mjs` |
| Worktree hygiene | No stray `.tmp-*` in commit; lists under `.tmp/audit/` on primary only |

## Tests (Node `D:\project\tools\node\node-v24.20.0-win-x64\node.exe`)

### Focused AUD-05 (+ index parse)

Run in worktree: `local-request-auth`, `safe-child-env`, `architect-cli-mode`, `monitor-session-token-route`, `planning-architect-cli`, `project-registry`, `index-main-script-parse` — all green on this pass.

### Full app suite (`cd app; node --test --test-reporter=tap`)

| | Count |
|--|-------|
| Total | 1406 |
| Pass | 1385 |
| Fail | 20 |

**Vs probe** `.tmp/audit/probe-app-2153-fail.txt` (20 names): fail set **exact match**, **0 extras**. TAP log: `.tmp/audit/aud05-suite-final.txt` on primary.

## Owner-present probe

Not run (source-ready for cross-review only).