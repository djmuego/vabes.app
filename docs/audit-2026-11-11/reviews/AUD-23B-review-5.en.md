# AUD-23B review 5 — Lane-S (STRONG, short form; the task is parked, ruling 76)

Head `86c1bf719f484928d91b573610acac505fdcc34a` (`cursor/AUD-23B`), base `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`. Worktree `.worktrees/_review-B` detached at the head (`rev-parse` checked). Every mutation reverted with `git checkout -- <file>`; worktree clean afterwards. Suite output: `.tmp/audit/review-S-aud23b5.tap`.

## Review-4 defects

| Review-4 defect | Where | Result |
|---|---|---|
| 1: `act` call sites guarded by source text only | `monitor-entitlement-act.mjs` (`applyMonitorActEntitlementObserve`), `monitor.mjs:830`, test "monitor act delegates observe only through applyMonitorActEntitlementObserve" | NOT CLOSED. The dispatcher is behaviour-tested, but that `monitor.mjs` calls it is still pinned by a regex. |
| 2: chat wiring guarded by a regex | `buildMonitorChatApiEntitlementDeps`, `monitor.mjs:1716`, test "buildMonitorChatApiEntitlementDeps journals architect.send on chat send" | Closed for the helper (behaviour test through `handleChatSend`); the spread in `monitor.mjs` is still regex-pinned, but the dead-wiring mutation is caught. |
| 3: owl-brain duplicate guard not behavioural | `license-observe.test.mjs` test "owl-brain does not call architect.send observe" | Closed: a real planning send through `createOwlBrain` with a fake CLI spawn; re-inserting `options.beforeEntitlementAction?.('architect.send')` on the send path fails it (expected 0, actual 1). |

## Tests and STRONG mutation checks

- Whole app suite on Node 24 inside `app/` and the machine slot (`vabes-s`, released): 1592 tests, 1587 pass, 1 fail, 4 skipped. The one failure, `architect-failover.test.mjs` "all three fail → message lists causes", is `EPERM` on a rename inside the shared temp folder; the file alone passes 5/5 at the head. It is not in the head's diff and not in the control list: treated as an environment flake, not net-new from this head. Control for `1e7ab83`: no failure.
- Focused set (`monitor-entitlement-act`, `license-observe`, `device-identity-windows`): 18/18.
- Mutations on `monitor.mjs`:
  - `if (false) applyMonitorActEntitlementObserve(body, licenseObserveAction);` (project-create / agent.add never journal in production): **SURVIVES** 18/18 — the regex still matches the text.
  - chat deps replaced by `beforeEntitlementAction: () => {}` plus an unused `_x:` neighbour: caught (regex).
- Test "noop observer in buildMonitorChatApiEntitlementDeps skips architect.send journal" asserts only that `onUser` ran once; it checks nothing about the observer and is vacuous.

## Remaining defects

1. The `act` wiring in `monitor.mjs` is still not tested by behaviour: disabling the hook survives. Fix (Lane-K): a test that runs the real `act` for `project-create` and `project-cycle-create` with a spy observer (a vm slice of `act`, or move `act`'s observe line behind an injected dependency that the test drives), failing when the call is disabled.
2. Delete or fix the vacuous "noop observer" test (assert the spy of the real observer was not called).
3. Owner smoke (unchanged, not a blocker): Windows readers and DPAPI helper on PowerShell 5.1; observe journal with a dev-issued Basic entitlement.

This is the fifth NO-GO of a task parked after the fourth: by ruling 76 it goes to the architect, nobody reworks it again. Server-side logic is sound; the single open item is test strength of one hook line.

VERDICT Lane-S AUD-23B cursor/AUD-23B 86c1bf719f484928d91b573610acac505fdcc34a NO-GO: STRONG; owl-brain duplicate now behaviour-tested and chat helper tested, but the monitor act hook survives `if (false)` (regex guard only) and one test is vacuous; app 1587 pass / 1 fail (EPERM temp-rename flake in architect-failover, passes alone) / 4 skip; see reviews/AUD-23B-review-5.en.md
