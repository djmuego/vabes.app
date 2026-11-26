# AUD-23B review 3 — Lane-S (STRONG, short form of the rework)

Head `731124d9565415b3907323b6ada51f0ab3ebd65b` (`cursor/AUD-23B`), base `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`. Worktree `.worktrees/_review-B` detached at the head (`rev-parse` checked) before every run; the only untracked file there (`.tmp-annotate-suite.tap`) predates this review and is not mine. Every mutation was reverted with `git checkout -- <file>`.

## Review-2 blockers

| Review-2 item | Where | Result |
|---|---|---|
| BLOCKER 1: runtime identity fixture-backed | `device-identity.mjs:56-79` (fixture fallbacks removed; missing/empty reader → `identity-unconfigured` / `identity-read-failed`, fail-closed); `device-identity-windows.mjs` (real PowerShell readers, DPAPI salt); `monitor.mjs:1280-1285`; key reload `device-identity.mjs:87-100` | Mostly closed. Fixture fallback is gone and the key now reloads (mutation of the reload path is caught). BUT the production factory `createWindowsDeviceIdentityDeps` has no test at all (see FIX 1). |
| BLOCKER 2: project-create test not an integration test | `monitor-entitlement-act.mjs`, `monitor.mjs:831,835`, `monitor-entitlement-act.test.mjs` | NOT CLOSED. Dispatcher extracted, but no test runs monitor `act`. The wiring is covered only by a source regex for `project-create`; `project-cycle-create` (agent.add) is not covered at all (BLOCKER 1 below). |
| BLOCKER 3: off path | `license-observe.test.mjs:96-120` | Closed: asserts `allowed:true`, `mode:'off'`, `store.load` never called (injected `deps.store`). |
| BLOCKER 4: one journal line per architect send | `license-observe.test.mjs` last test | NOT CLOSED (BLOCKER 2 below). |

## Tests and STRONG mutation checks

- Whole app suite on Node 24 inside `app/` and the machine slot (`vabes-s`, released afterwards): 1582 tests, 1578 pass, 0 fail, 4 skipped. Control for `1e7ab83`: no failure → 0 net-new.
- Focused set (`device-identity-runtime`, `license-core`, `license-observe`, `monitor-entitlement-act`, `monitor-chat-api`, `owl-brain`): 48/48.
- Mutations on that focused set:
  - remove the `project-create` hook in `monitor.mjs:831` → CAUGHT (1 fail), but only by the source-text regex, not by behaviour.
  - remove the `project-cycle-create` hook in `monitor.mjs:835` (agent.add) → **SURVIVES** 48/48.
  - replace the chat-send wiring `monitor.mjs:1712` (`beforeEntitlementAction: …licenseObserveAction`) with a no-op → **SURVIVES** 48/48.
  - re-insert the removed `options.beforeEntitlementAction('architect.send', s)` call in `owl-brain.mjs` (the exact duplicate of review 1) → **SURVIVES** 48/48.
  - skip the device-key reload (`fs.existsSync(keyPath)` → `false`) → caught.

## BLOCKER 1 — the `agent.add` observe hook is untested

`monitor-entitlement-act.test.mjs` asserts the wiring of `project-create` only, via a regex over `monitor.mjs`; nothing mentions `project-cycle-create`. Removing the hook leaves every test green. A source-text match is also what the REVIEWER step 5 names as a weak test.

Fix: test through the dispatcher with both actions, with an observe-mode token that would be denied: `licenseObserveBeforeMonitorAct('project-cycle-create', observe)` must journal `agent.add` once; and make the `monitor.mjs` call site itself guarded: either read the `act` switch cases through a `vm` slice and run them with a spy, or have `act` call a single exported table (`ACT_LICENSE_ACTIONS = { 'project-create': 'project.create', 'project-cycle-create': 'agent.add' }`) that the test iterates. Acceptance: removing either hook in `monitor.mjs` fails a test by behaviour.

## BLOCKER 2 — single architect.send journal line is still not guarded in production wiring

The new test passes its own `beforeEntitlementAction` straight to `handleChatSend`, so it exercises neither `monitor.mjs:1712` nor `owl-brain.mjs`. Re-inserting the old duplicate callback in `owl-brain.mjs`, or turning the monitor wiring into a no-op, passes all tests. This was review-2 BLOCKER 4 and its mutation still survives.

Fix: add a test that drives one architect send through `createOwlBrain` (fake executor) with `options.beforeEntitlementAction` counting calls and asserts exactly one call for one send, and a second one asserting the monitor-side callback is the same function that reaches `handleChatSend` (slice test or exported wiring helper). Acceptance: the duplicate-callback mutation and the no-op-wiring mutation each fail a test.

## FIX 1 — production Windows deps have no test; DPAPI helper unverified

`createWindowsDeviceIdentityDeps` (PowerShell readers, DPAPI salt, key helper file) is not executed by any test; the tests use `createInMemoryWindowsDeviceIdentityDeps`, a different implementation. Two points to cover with an injected `execFile` fake: the exact arguments, and that the unprotect output is round-tripped (`readOrCreateInstallSalt` twice → same value). `DPAPI_SCRIPT` uses `[Security.Cryptography.ProtectedData]` without `Add-Type -AssemblyName System.Security`; I could not run it live (my command was denied), so confirm on Windows PowerShell 5.1 at the owner's smoke, or add the `Add-Type`. Failure mode is safe (no dfp → fail-closed), so this is a FIX, not a blocker.

## FIX 2 — `keyDir + '-b'` and in-memory vault writes plaintext

`device-identity-runtime.test.mjs` is fine as a test; just keep `createInMemoryWindowsDeviceIdentityDeps` out of any production import (it is exported from the production module; move it next to the test or mark it test-only).

VERDICT Lane-S AUD-23B cursor/AUD-23B 731124d9565415b3907323b6ada51f0ab3ebd65b NO-GO: STRONG; agent.add hook, chat-send wiring and the owl-brain duplicate callback all survive mutation; suite 1578 pass / 0 fail / 4 skip, 0 net-new.
