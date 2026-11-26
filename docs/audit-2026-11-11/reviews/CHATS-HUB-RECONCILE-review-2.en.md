# CHATS-HUB-RECONCILE review 2 (rework)

Reviewer: **Cursor-A** · Branch: `cursor/CHATS-HUB-RECONCILE` · Head: `e7ff54ddbb36d689c947b73209d5292650fb4a42` · Base: `2f84826312c2d91c3297b0af3cb978151236e51d` · Prior: NO-GO @ `84775aa` (review 1)

**Verdict: GO** — Rework closes review-1 BLOCKER 1 / FIX 1 only; slice-0 scope unchanged; default parallel suite green vs base.

## Rework diff (84775aa → e7ff54d)

| File | Change |
| --- | --- |
| `app/lib/chats-hub-embed-parity.test.mjs` | `embedChatsHub({ htmlPath: tmp })`; no write to worktree `app/index.html` |
| `tools/build-chats-hub.mjs` | `export function embedChatsHub`; CLI guard |
| `app/lib/chats-tts-review.test.mjs` | Calls exported `embedChatsHub()` in vm harness after export strip |

Sources `chats-hub.mjs` / `planning-context.mjs` / evidence: unchanged vs `84775aa`.

## Scope (re-check review-1 FIX 1 only)

| Check | Status | Evidence |
| --- | --- | --- |
| Parity uses temp copy only | pass | `chats-hub-embed-parity.test.mjs:37-44` |
| Worktree index not in task diff | pass | `git diff --name-status 2f84826..e7ff54d` — no `app/index.html` |
| Byte parity + vm.Script | pass | focused 20/20 (`_review-A` detached `e7ff54d`) |
| Default parallel suite | pass | 1456 tests, 1452 pass, **0 fail**, 4 skip; TAP `.worktrees/_review-A/.tmp/audit/chats-hub-reconcile-r2-suite.tap` |
| vs base `2f84826` | pass | base 1455/0 fail/4 skip; +1 parity test; **0 net-new** failing names |

## Tests (reviewer, `cd app`, Node 24, `_review-A`)

| Run | tests | pass | fail | skip |
| --- | ---: | ---: | ---: | ---: |
| Focused parity + hub + parse | 20 | 20 | 0 | 0 |
| Full suite, default parallel @ head | 1456 | 1452 | 0 | 4 |