# OWNER-CMD-1 — review 2 (Lane-S, STRONG, short form)

Head `c48220314c5b894a8316979ad558fb56504731a6` (`cursor/OWNER-CMD-1`), base `5f97c9c01271607285f67fd26a45d0251ef41116`. Reviewer worktree `.worktrees/_review-B`, `git rev-parse HEAD` checked. Against `OWNER-CMD-1-review-1.en.md`.

## Review-1 items (scope table)

| Item | Where | Result |
|---|---|---|
| B1 grammar: ordinary speech not a command | `owner-command-router.mjs:22-27,62-115,125-167` | **Closed.** Probe of 30 phrases (all negatives of review-1: «запусти три теста в vabes», «запусти сборку/проект vabes», "run the tests for vabes", «цикл 8 упал, разберись…», «что с циклом 8, он завис, перезапусти…», «цикл 17 — это про что», «запусти цикл 8 и 17 / 8, 17», «перезапусти цикл 8 и посмотри логи») → all `null`. Real forms still parse: «запусти цикл восемь», «статус цикла 8», «что с циклами», «запусти Codex WebMoon», bulk → refuse. Negatives pinned by test `grammar: control negatives` (`router.test.mjs:33`) |
| B2 history is never parsed | `owl-brain.test.mjs` test "command in history is ignored" | **NOT closed — see blocker 1** |
| B3 (i) third phrase while pending | `router.test.mjs:140` | Closed |
| B3 (ii) second command replaces first | `router.test.mjs:156` | Closed |
| B3 (iii) HOLD/error line returned, (iv) journal with source `chat`/`voice` | `router.test.mjs:174` | Closed |
| B3 (v) mid-sentence negatives | `router.test.mjs:33` | Closed |
| Defect 4 pending key | `pendingKey` `:235-239` | Partly: no id at all → no arming (answer «нужен открытый чат проекта»); two chats of one project that send no thread/chat id still share `project||` — non-blocking, noted |

## Tests at the head

- Whole app suite, `app\`, Node 24, machine slot: 1586 tests, 1582 pass, 0 fail, 4 skip → 0 net-new vs control (empty list).
- Focused router + owl-brain: 37 pass.

## Mutations (reverted, worktree clean)

| Mutation | Result |
|---|---|
| M1 run at once, before the confirmation | caught (5 fail) |
| M3 more than one cycle (`project:` instead of `lane:`) | caught (4 fail) |
| M4 drop the 45 s expiry | caught (1 fail) |
| **M2 parse the history instead of the current text** (hook passes `body.history[-1].text`) | **survives (37 pass)** |

Cause: the new history test uses «запусти цикл 8», but the fixture of `owl-brain.test.mjs:28` has cycles 1000, 2, 1001 only. Cycle 8 does not exist, so the parse is `null` even under the mutation and the test cannot fail. With the history text changed to «запусти цикл 1000» the same test fails under M2 (checked, then reverted) — so the test is right in shape and wrong in data.

## Blockers

**B1. The required "parse the history" mutation is still not caught.** Fix: in `app/owl-brain.test.mjs` test "command in history is ignored; current text only" use an existing cycle in both `history` texts (`запусти цикл 1000`), keep the two assertions (no `Скажи «да»` for «привет»; no call and no `lane … queued` for «да»). Run the mutation above and state in the READY line that it fails.

## Remaining defects (all, for one rework)

1. B1 above (test data only; no product code change).
2. Non-blocking, no change required: «запусти Cursor» / «запусти Codex» (a vendor word alone) asks to start the one matching cycle; harmless behind the «да», but it also fires for the app name. Consider requiring `цикл`/`cycle` or a project word with a vendor word. Pending key shared by two chats of one project without thread/chat id (see table).

## VERDICT

VERDICT: NO-GO at `c48220314c5b894a8316979ad558fb56504731a6` — one blocker: the history test uses a cycle that does not exist, so the required mutation "parse the history" survives; everything else of review-1 is closed, app 1582 pass / 0 fail / 4 skip, 0 net-new.
