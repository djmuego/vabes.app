# Opus decide AUD-23B — 2026-11-18

Lane O (Claude Opus, architect loop). Trigger: hard stop — `cursor/AUD-23B` has 3 NO-GO rounds (review-1 `4e36732` Lane-S, review-2 `c830b23` Lane-C, review-3 `731124d` Lane-S); round-4 tip `ee08f68` is READY (BOARD 16:51:26) with no architect decision on the board.

## Evidence
- Rounds converge: review-1 had product defects (fail-open device check, enforce reachable without DEV mark, double journal line); review-2 had 4 blockers; review-3 closed BLOCKER 1 (fixture fallback removed, fail-closed) and BLOCKER 3 (off path). What remains in review-3 is test strength only: BLOCKER 1 (`agent.add` hook in `monitor.mjs` survives mutation), BLOCKER 2 (chat-send wiring `monitor.mjs:1712` and the owl-brain duplicate callback survive mutation), FIX 1 (`createWindowsDeviceIdentityDeps` untested, DPAPI `Add-Type`), FIX 2 (in-memory deps exported from a production module).
- Suite at review-3: 1578 pass / 0 fail / 4 skip, 0 net-new. The failure mode of every open item is fail-closed or a missing guard test, not a privacy or permission leak.
- `ee08f68` READY line claims: `MONITOR_ACT_LICENSE_ACTIONS` table + `createChatApiBeforeEntitlementAction`, agent.add + chat wiring tests, Windows deps fake-exec test; suite 1583 pass / 0 fail / 4 skip.

## Decision
1. **Authorize round 4, final.** Lane-S (Sonnet, STRONG) reviews `ee08f68` — author vendor Cursor ≠ reviewer vendor Anthropic. Scope is frozen to review-3 items only; no new findings outside them unless they are a SEC/privacy defect.
2. **Acceptance = the review-3 mutation list, by behaviour (no source-text regex):**
   - remove the `project-create` hook in `monitor.mjs` → a test fails;
   - remove the `project-cycle-create` (`agent.add`) hook → a test fails;
   - replace the chat-send `beforeEntitlementAction` wiring with a no-op → a test fails;
   - re-insert the duplicate `options.beforeEntitlementAction('architect.send', s)` in `owl-brain.mjs` → a test fails;
   - `createWindowsDeviceIdentityDeps` runs under an injected `execFile` fake: exact args asserted and `readOrCreateInstallSalt` twice → same value; DPAPI script has `Add-Type -AssemblyName System.Security` (or the owner-present smoke is listed as deferred);
   - `createInMemoryWindowsDeviceIdentityDeps` is not imported by any production module.
   Whole app suite 0 net-new fail vs `probe-app-0118-fail.txt`.
3. **GO path:** lane C merges `cursor/AUD-23B` into `loops-main` only. Merge to `main` stays with the Vabes architect/owner. The owner-present observe smoke remains a deferred CHECK, not a merge gate.
4. **NO-GO in round 4 → no round 5.** The item is PARKED and split by the Vabes architect: AUD-23B1 = device identity core (`app/lib/license/device-identity*.mjs`, fail-closed, already reviewed as sound) and AUD-23B2 = monitor/owl-brain wiring + its behaviour tests. Lane K stops reworking AUD-23B until that plan exists.
5. This decision does not widen the branch's file set: rework stays inside the files already claimed on BOARD (16:48:01); any other wiring goes as an INTEGRATION REQUEST.

PLAN READY
