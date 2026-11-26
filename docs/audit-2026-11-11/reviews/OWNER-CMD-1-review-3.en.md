# OWNER-CMD-1 — review 3 (Lane-C, STRONG)

Head `cursor/OWNER-CMD-1` `206b0956c46ed5c69b753e362c4f1396f5e5075a`; base `5f97c9c01271607285f67fd26a45d0251ef41116`. Review worktree `.worktrees/_review-C` is detached at the exact head and clean. Compared with review 2, the only change is the history fixture now uses existing cycle 1000.

## Scope

| Scope item | Result | Evidence |
|---|---|---|
| 1. Parse cycle status/overview/control, confirmation, cancellation, number words, ambiguous and bulk requests | Implemented; focused grammar cases pass. | `app/lib/owner-command-router.mjs:1-193`; `app/lib/owner-command-router.test.mjs:22-61` |
| 2. Parse only the current request after explicit forwarding | Current `text` is passed to the router; history mutation is caught. **Defect:** explicit forwarding returns before the router and leaves a pending control armed. No passport-only exclusion test. | `app/owl-brain.mjs:760-780`; `app/owl-brain.test.mjs:497-521` |
| 3. Return local, speakable status and overview answers | Implemented; status and HOLD formatting exercised. | `app/lib/owner-command-router.mjs:146-234`; `app/owl-brain.test.mjs:451-462`; `app/lib/owner-command-router.test.mjs:118-122` |
| 4. Require confirmation, support cancel/expiry/replacement, run exactly one cycle | Normal confirmation flow and one-cycle mutation are covered. **Defect:** an intervening explicit-forward message does not clear the pending command. | `app/lib/owner-command-router.mjs:241-305`; `app/lib/owner-command-router.test.mjs:63-139,140-173` |
| 5. Run through the board callback, report the result and journal source | Callback is passed from `monitor.mjs:1319` to `owl-brain.mjs:775`, and its only invocation is the router's confirm branch (`owner-command-router.mjs:264`). `/api/owl` uses the local token guard (`monitor.mjs:1252,1346`). **Defect:** the live voice request sends no `voice` or `via` marker, so voice commands are journaled as `chat`. | `app/monitor.mjs:451,733-753,1319,1346`; `app/owl-brain.mjs:766-780`; `app/index.html:24127,25445` |
| 6. `ownerCommands` defaults on and can restore the prior route when false | Gate is present. **Coverage defect:** the off test does not send a cycle command; removing the gate survives it. | `app/owl-brain.mjs:82,438,766`; `app/owl-brain.test.mjs:489-494` |

## Test requirements and evidence

| Requirement | Result |
|---|---|
| Russian/English grammar, cycle names, ambiguity, bulk refusal, ordinary-speech negatives | Covered by router tests; focused suite 37/37. |
| Fake-clock confirm/cancel/expiry/replacement and one-cycle execution | Covered. The history-test-only rework leaves the product code unchanged from review 2, where M1 (run without confirmation), M3 (more than one cycle) and M4 (expiry) were caught. |
| A command present only in history or passport must not execute | History case now uses cycle 1000. Replacing current text with the latest history text fails the case (1 failed test, restored immediately). No OWNER-CMD passport-only command test exists. |
| HOLD result and `chat`/`voice` journal source | Router unit test verifies propagation of a fake HOLD result and manually supplied source values. It does not verify voice-origin metadata from the actual page request; the page does not send that metadata. |
| Setting off preserves existing behavior | The off test only asks a generic status question. Removing the `ownerCommands !== false` gate still passes it (1/1); restored immediately. |
| Whole app suite against base control list | Node 24.20.0: 1586 tests, 1582 pass, 0 fail, 4 skip. `probe-app-2200-fail.txt` is empty, so 0 net-new failures. |

`git diff --check` is clean. All temporary mutations were restored; the review worktree is clean.

## Blockers

**B1 — Explicit forwarding leaves a stale command pending.** `owl-brain.mjs:760-765` handles `Передай архитектору: ...` and returns before calling `resolveOwnerChatMessage`. The router clears a pending command only when it is called. Isolated reproduction: ask to start cycle 1000, forward an unrelated message, then say `да`; `runCycleControl({ action: 'start', lane: 1000 })` is called. Clear the current chat's pending command on the explicit-forward path while preserving forwarding; add a regression that the later `да` does not call the control callback.

**B2 — Voice commands are recorded as chat commands.** The page's voice `onTranscript` calls `submitProjectPlanningMessage` (`app/index.html:24127`), and that request's `/api/owl` body (`:25445`) has no `voice`/`via` field. `owl-brain.mjs:779` therefore selects `chat`. Pass the active-call origin through the request and test that a voice-confirmed action writes `via voice`, while a typed action remains `via chat`.

**B3 — The off switch is not protected by a behavior test.** Removing the gate survives the only off test. Add a command-path test with `ownerCommands:false` that proves no confirmation is offered and the callback is not invoked; the gate-removal mutation must fail it.

**B4 — Passport-only command text has no exclusion test.** Add a planning fixture whose passport contains a valid cycle command while the current message does not; assert no pending confirmation and no callback. A mutation that parses passport content must fail.

## VERDICT

VERDICT: NO-GO at `206b0956c46ed5c69b753e362c4f1396f5e5075a` — four remaining blockers above; suite has 0 net-new failures.