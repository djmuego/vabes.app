# AUD-23B review 2 — Lane-C (STRONG)

Head `c830b23c12e6ed9411262ddc0b2b4d03afbb7e2c` (`cursor/AUD-23B`), base `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`. Review worktree `.worktrees/_review-C` was detached at the exact head before tests; it was clean afterward. `range-diff` confirms the two previously reviewed commits are unchanged and adds only `c830b23`.

## Scope table (AUD-23 items 7, 8, 10 and review-1 fixes)

| Scope item | Where | Result |
|---|---|---|
| 7: `license.enforcement` defaults to off; off preserves existing `licenseActive` behavior | `app/owl-brain.mjs:76-77, 431-435, 572-574`; `app/lib/license/license-observe.mjs:6-25` | OK. `enforce` is normalized to `observe` on settings read/write. |
| 7: observe checks `can()`, journals a denial, and allows | `app/lib/license/license-observe.mjs:103-120` | OK in the unit implementation. Off returns early in production code, but the off test does not prove that it returns allowed or avoids store reads (BLOCKER 3). |
| 7: project create, agent add, cycle start | `app/monitor.mjs:693-695, 829-834` | Production hooks are present. The claimed monitor-path test does not invoke the monitor action (BLOCKER 2). |
| 7: MCP host and chat send; one journal line per architect send | `app/monitor.mjs:1368-1373, 1844-1849, 1882-1884`; `app/lib/monitor-chat-api.mjs:161-166`; removal in `app/owl-brain.mjs` | The duplicate call was removed, and MCP hooks are present. The single-send behavior has no regression test; restoring the removed callback survived the focused chat tests (BLOCKER 4). |
| 8: developer switch | `app/lib/license/license-observe.mjs:19-30`; `app/owl-brain.mjs:485-488` | OK for this rework: `enforce` cannot be selected through normalized settings and is mapped to observe. |
| 10: `/api/account/me` projection | `app/lib/account-api.mjs:38-61`; `app/monitor.mjs:1569-1581` | OK: local projection is returned for signed-out `/me`; authenticated status adds the local entitlement projection. |
| Review-1 BLOCKER 1: runtime device binding | `app/monitor.mjs:1278-1291`; `app/lib/license/device-identity.mjs:65-82` | NOT CLOSED. The runtime constructs the identity provider without readers or a DPAPI runner; production therefore uses the module's `fixture-guid`, `fixture-disk`, and `fixture-salt` fallbacks, and a new in-memory key pair each process. See BLOCKER 1. |

## Tests and STRONG mutation checks

- Focused `license-observe.test.mjs`: 5/5 pass.
- Whole app suite on Node 24, inside `app/` and machine slot: 1577 tests, 1573 pass, 0 fail, 4 skipped. Base control for `1e7ab83` has no failing names; 0 net-new failures.
- Fail-closed mutation (disable `!dfp || !dkt` guard): caught, focused suite 4/5.
- Enforce normalization mutation (`enforce` returns `enforce`): caught, focused suite 4/5.
- Off-path mutation (disable the early return): survived, focused suite 5/5.
- Project-create wiring mutation (remove `licenseObserveAction('project.create')` from monitor `act`): survived, focused suite 5/5. The test named “monitor act path” at `license-observe.test.mjs:146-188` creates a local wrapper around the runtime and never calls monitor `act`.
- Duplicate architect-send mutation (restore the removed `beforeEntitlementAction('architect.send', s)` callback): survived the focused chat/brain tests, 30/30.

## BLOCKER 1 — Runtime identity is still fixture-backed

`monitor.mjs:1278` calls `createDeviceIdentity({ keyDir })` without the `readMachineGuid`, `readDiskSerial`, `readOrCreateInstallSalt`, or `runDpapi` dependencies. `device-identity.mjs:65-67` then hashes fixture strings on Windows; `device-identity.mjs:72-84` generates a fresh key pair but persists it only when a DPAPI runner is supplied. The monitor supplies none. Thus the device fingerprint is not machine-specific and the key thumbprint changes after restart, so a valid device-bound entitlement cannot be reliably verified in the runtime.

Fix: wire real asynchronous Windows identity readers and DPAPI-backed key/salt persistence into the monitor runtime, or keep the entitlement projection fail-closed until that provider is ready. Acceptance: tests exercise the actual runtime provider with two different synthetic machines and across a simulated restart; only the matching persisted identity verifies, and no fixture fallback is reachable in production.

## BLOCKER 2 — The project-create test is not an integration test

The new test at `license-observe.test.mjs:146-188` defines its own `licenseObserveAction` wrapper and invokes it directly. It does not execute the `project-create` case in `monitor.mjs:829`, create a project, or assert the action succeeds. Removing the production hook leaves every focused test green.

Fix: test the monitor action path through a VM/slice or an extracted action dispatcher, with an observe-mode Basic token; assert one denial journal entry and successful project creation. The mutation that removes the production hook must fail that test.

## BLOCKER 3 — The off-path regression test misses the required guarantees

`license-observe.test.mjs:75-105` asserts only that the journal is empty. Disabling the early return at `license-observe.mjs:105` still passes all five focused tests, although off mode then reads the token/store and may return a denied decision.

Fix: assert the call returns `{ allowed: true, mode: 'off' }` and prove `store.load()` is not called when enforcement is off. The early-return mutation must fail.

## BLOCKER 4 — Single architect-send observation has no regression guard

The rework removes the second callback from `owl-brain.mjs`, leaving the chat callback at `monitor-chat-api.mjs:164`; the source diff is correct. Restoring the old callback survives the 30 focused chat/brain tests, so STRONG review cannot establish that a send writes exactly one journal line.

Fix: add a test through the CLI/MCP architect-send path that asserts one journal line for one send. Reintroducing the old callback must fail.

VERDICT Lane-C AUD-23B cursor/AUD-23B c830b23c12e6ed9411262ddc0b2b4d03afbb7e2c NO-GO: runtime identity still uses fixture defaults, and three required behavior mutations survive.