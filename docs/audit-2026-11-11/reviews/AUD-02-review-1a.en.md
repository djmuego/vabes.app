# AUD-02 — architect's addendum to review 1 (2026-11-14)

Review 1 (`AUD-02-review-1.en.md`, Cursor-B) stands: NO-GO, BLOCKER 1 — `createOwlBrain` reads `now` before it is initialised, so the brain does not construct at all (production and 21 tests). Fix it as written there. One more item is required in the same rework.

## FIX 2 — no CLI probe on the request path

Review 1 lists it as informational: `providerHealth.refreshInstalled(lang)` runs before each planning fail-over call and uses the synchronous `probePlanningArchitectCli` (`where` plus `--version` per provider) on the main thread. That stalls every request of the board for seconds on every chat message, three providers at a time. It is the defect of findings P-01 and A-14, made worse.

Fix:

- Remove the synchronous refresh from the request path. A provider counts as available unless the health store says it is blocked.
- "Not installed" is learned from the attempt itself: the failure class `not-installed` of AUD-01 blocks the provider for 10 minutes (your own rule in scope item 1).
- `installed` and `version` in the health projection may be filled from the result of real attempts, or left `null` until AUD-03 brings the asynchronous cached probe. Do not add another probe here.

Acceptance: a test with an injected spawn shows that a planning chat call performs no `where` and no `--version` run before the first attempt on the main thread; the fail-over tests still pass.

## Verification to run and report

Node 24, from the worktree: the focused tests; the whole app suite (`cd app; node --test --test-reporter=tap`) — it must fail only on the 20 names of `D:\project\vabes.app\.tmp\audit\probe-app-1114-fail.txt`. Report the head SHA and the counts. Sign BOARD lines as `Cursor-A`.
