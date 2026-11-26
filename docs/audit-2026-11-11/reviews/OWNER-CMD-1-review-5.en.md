# OWNER-CMD-1 - review 5 (Lane-C, STRONG, short form vs review 4)

Head: `cursor/OWNER-CMD-1` `6999a7bcdb1c4454113abd2a36d7bbcf2b40d39e`
Base: `5f97c9c01271607285f67fd26a45d0251ef41116`
Review worktree: `.worktrees/_review-C`, detached at the exact head. `git diff --check` is clean.

The range-diff maps the first four commits to the previously reviewed head `9b7251681d947a8d2bec3591414da153f44ad971`; this head adds one commit, `6999a7b`, containing only `app/lib/owner-command-planning-via-index.test.mjs` (21 lines). The review-4 blocker asking for a page-wiring test is closed: the test checks that `submitProjectPlanningMessage` derives the call origin from `voiceTurn` and passes both `via` and `voice` to `requestPlanningOwlChat`. Removing the marker from the request makes this test fail (1/1).

## Scope table

| Task item | Result and evidence |
|---|---|
| 1. Parse Russian/English status, overview, control, confirmation and cancellation forms | Implemented in `app/lib/owner-command-router.mjs:125-146`; router tests pass 10/10. |
| 2. Run only on the current planning request, after explicit forwarding | Implemented in `app/owl-brain.mjs:762-779`; forward clears pending state and the router receives current `body.text`. Covered by `app/owl-brain.test.mjs` (31/31). |
| 3. Return local, speakable status and overview answers | Implemented in `app/lib/owner-command-router.mjs:311-326`; unchanged from review 4. |
| 4. Require confirmation, expire/replace/cancel one pending command, run at most one cycle | `app/lib/owner-command-router.mjs:3,246-269`; callback is called with one lane only after confirmation. Router flow tests pass 10/10; previous review mutations remain applicable. |
| 5. Use the board callback and journal chat/voice source | Callback is wired at `app/monitor.mjs:1319`; source is selected at `app/owl-brain.mjs:778`. The voice marker is at `app/index.html:25445`; this file is explicitly excluded by the task and queue (B5 below). |
| 6. Preserve existing behavior when `owl.ownerCommands` is off | Default, setting normalization and gate are at `app/owl-brain.mjs:82,438,767`; covered by `app/owl-brain.test.mjs` (31/31). |

## Tests and evidence

| Requirement | Result |
|---|---|
| Grammar and ordinary-speech negatives | `app/lib/owner-command-router.test.mjs`: 10/10. |
| Confirmation, cancel, expiry, replacement, single-cycle callback, HOLD and journal source | Router: 10/10; `app/owl-brain.test.mjs`: 31/31. |
| Current-message/history/passport isolation and setting-off behavior | `app/owl-brain.test.mjs`: 31/31; prior review-4 mutations remain unchanged. |
| Voice-origin page wiring | New test: 1/1; deleting the `via`/`voice` request fields fails it (1 failed test, restored immediately). |
| Whole app suite on the exact head | Node 24.20.0: 1591 tests, 1587 pass, 0 fail, 4 skip. `probe-app-2200-fail.txt` is empty; 0 net-new failures. Machine slot acquired and released. |
| Process safety and live acceptance | Tests use a fake callback; no real cycle/process action. Live voice and cycle acceptance remains owner-present. |

## Blocker

**B5 - `app/index.html` is outside this task's authorized file scope.** The diff from the row's base modifies exactly one line at `app/index.html:25445` to forward `via` and `voice`. The `OWNER-CMD-1` task says “No `app/index.html`” in its expected files, and queue row O1 repeats that exclusion. The change supports the requested voice journal source, but this review cannot approve a branch that violates the stated scope.

Fix: the architect must either explicitly authorize this one-line page change in the task and queue, or move it to a separately scoped task and update this branch to match the approved boundary. Do not simply remove the marker while claiming voice journal attribution is implemented. Acceptance: the task/queue authorizes the file before a READY head includes it; then review the resulting exact diff and keep the mutation check above.

VERDICT: NO-GO at `6999a7bcdb1c4454113abd2a36d7bbcf2b40d39e` - B5 scope mismatch; review-4's missing page-wiring test is closed.