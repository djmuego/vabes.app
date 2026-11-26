# AUD-23B review 4 — Lane-S (STRONG, short form of the rework; fourth round)

Head `ee08f68ff8f167a1d37fc9cbdeac43af443b73d8` (`cursor/AUD-23B`), base `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`. Worktree `.worktrees/_review-B` detached at the head (`rev-parse` checked); the only untracked file there (`.tmp-annotate-suite.tap`) predates this review. Every mutation was reverted with `git checkout -- <file>`; worktree clean afterwards. Suite output: `.tmp/audit/review-S-aud23b4.tap`.

## Review-3 items

| Review-3 item | Where | Result |
|---|---|---|
| BLOCKER 1: `agent.add` hook untested by behaviour | `monitor-entitlement-act.mjs:3-6` (`MONITOR_ACT_LICENSE_ACTIONS`), `monitor-entitlement-act.test.mjs` (loop over the table, journal once per action), `monitor.mjs:834,838` | NOT CLOSED. The table and the dispatcher are tested, but `monitor.mjs` still calls the dispatcher with string literals; the only guard of the call sites is a source regex (`monitor-entitlement-act.test.mjs`, test "calls licenseObserveBeforeMonitorAct for every wired body action"). |
| BLOCKER 2: one `architect.send` line, production wiring | `monitor.mjs:1715` (`createChatApiBeforeEntitlementAction(licenseObserveAction)`), `monitor-chat-api.mjs:164`, `license-observe.test.mjs` last two tests | NOT CLOSED. No test drives a send through `createOwlBrain`; the monitor wiring is again a source regex. |
| FIX 1: Windows deps test, `Add-Type` | `device-identity-windows.test.mjs` (+54), `device-identity.mjs:25` `Add-Type -AssemblyName System.Security` | Closed (not live-run: owner smoke on Windows PowerShell 5.1). |
| FIX 2: in-memory deps out of production module | `device-identity-windows.mjs` (-45) | Closed. |

## Tests and STRONG mutation checks

- Whole app suite on Node 24 inside `app/` and the machine slot (`vabes-s`, released): 1587 tests, 1583 pass, 0 fail, 4 skipped. Control for `1e7ab83`: no failure → 0 net-new.
- Focused set (`monitor-entitlement-act`, `license-observe`, `device-identity-windows`, `device-identity-runtime`): 15/15 at the head.
- Mutations on `monitor.mjs` (focused set rerun after each):
  - `project-cycle-create` hook callback → `() => {}` (agent.add never journals): **SURVIVES** 15/15.
  - `project-create` hook callback → `() => {}`: **SURVIVES** 15/15.
  - `createChatApiBeforeEntitlementAction(() => {})` (inner license callback dropped): caught (regex on the exact argument text).
  - chat wiring replaced by `beforeEntitlementAction: () => {}` with the helper kept as an unused neighbour (`_x:`): **SURVIVES** 15/15, the real chat path then journals nothing.
  - owl-brain duplicate: the test "owl-brain does not call architect.send observe" asserts `calls === 0` after `createOwlBrain(...)` and `typeof publicStatus` — nothing is sent, so a duplicate on the send path cannot fail it; the rest is a source regex that matches only the literal form `beforeEntitlementAction('architect.send'`. A duplicate written as `options.beforeEntitlementAction?.('architect.send')` or via a variable passes. Not run as a real send-path mutation because no test reaches that path.

## Remaining defects (all of them, for the next rework)

1. **`monitor.mjs` call sites for `project-create` / `project-cycle-create` are guarded by source text only.** Fix: make `act` itself testable — export a function in `monitor-entitlement-act.mjs` that takes `(bodyAction, licenseObserveAction)` and is the *only* thing `monitor.mjs` calls for both cases (one line before the `switch`, no per-case literal), and add a vm-slice or import-level test that runs the `act` branch for each case with a spy and asserts the spy got `project.create` / `agent.add`. Acceptance: replacing the callback with `() => {}` for either case fails a test.
2. **Chat wiring in `monitor.mjs:1715` is guarded by a regex.** Fix: export `licenseObserveAction`-to-chat wiring as one function and test it by behaviour (a spy `licenseObserveAction`; send through `handleChatSend` with the function `monitor.mjs` passes — e.g. `monitor.mjs` builds its `handleChatApi` deps with an exported `buildChatApiDeps(licenseObserveAction, …)` that the test calls). Acceptance: `beforeEntitlementAction: () => {}` fails a test.
3. **Duplicate-callback guard in owl-brain is not a behavioural test.** Fix: drive one architect send through `createOwlBrain` (fake executor) with `beforeEntitlementAction` counting calls; assert exactly zero calls from owl-brain for that send (the chat API owns the hook), then one call end to end with the chat API. Acceptance: any re-insertion of the callback on the send path fails.
4. Owner smoke (unchanged, not a blocker): the Windows readers and the DPAPI helper on PowerShell 5.1, observe journal with a dev-issued Basic entitlement.

The items are the same two blockers of review 3, closed on the dispatcher side but not on the `monitor.mjs` side where the mutations live. This is the fourth NO-GO of the task: by section 5 of `LANES-RUN.en.md` it is parked.

VERDICT Lane-S AUD-23B cursor/AUD-23B ee08f68ff8f167a1d37fc9cbdeac43af443b73d8 NO-GO: STRONG; monitor.mjs hooks for project-create / agent.add and the chat wiring survive no-op mutation (source-regex guards only); owl-brain duplicate test never sends; suite 1583 pass / 0 fail / 4 skip, 0 net-new; see reviews/AUD-23B-review-4.en.md
