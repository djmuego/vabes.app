# Opus decide AUD-15 — 2026-11-18

Lane O (Claude Opus, architect loop). Trigger: hard stop — `cursor/AUD-15` has 2 NO-GO rounds (review-1 `414c4c2` Lane-S, review-2 `a61a509` Lane-C).

## Evidence
- Review-2 (`docs/audit-2026-11-11/reviews/AUD-15-review-2.en.md`): scope 3 (SSE stream, heartbeat, coalescing, `?sections=`, 5 s fallback) and scope 4 (render only affected views) are PRESENT; stream driver and trailing coalescing from review-1 are fixed. Suite 1585 pass / 0 fail / 4 skip, 0 net-new.
- What is left splits in two very different sizes:
  - BLOCKER 1 (small): `diagnostics` fingerprint includes volatile `loopLag.at` (10 s), sampled `cpu` and `PROCS.at` (`monitor-status-sections.mjs:12-20,64-74`, `monitor.mjs:457-485`) → version bumps while idle.
  - BLOCKER 2 (large, = task scope items 1–2): `refresh()` still calls one full synchronous `compute()`/`buildStatus()`; no per-section builders/caches; `createAsyncLogsSnapshot` only defers sync `readJson`. With the stream driver (`monitor.mjs:606-608`, every 1000 ms, `ttlMs: 1000` at :621) the full sync build runs every second while a tab is connected.
- The implementer already flagged scope 2 as remaining in both READY lines. Another rework round on the same branch would repeat the same gap.

## Decision
1. **No round 3 on `cursor/AUD-15`.** It is frozen as the source branch.
2. **AUD-15A — transport, finish now (lane K, Cursor; reviewer lane S, Sonnet, normal; max 2 rounds).** New branch `cursor/AUD-15A` from `loops-main` carrying `a61a509` content, plus only:
   - BLOCKER 1: drop `loopLag.at`, `cpu`, `PROCS.at` (and any other timestamp/sample field) from the `diagnostics` fingerprint input; the values still ship in the payload. Test: advance loop-lag timestamp and process snapshot with unchanged meaningful status → diagnostics version unchanged; change a real diagnostics field → version bumps.
   - Load guard instead of BLOCKER 2: the stream refresh driver must not run a full build more often than every 5000 ms (driver interval and status cache TTL ≥ 5000 ms for the stream path), and not at all when no client is connected (already so — keep a test). Test with fake timers: 1 client for 12 s → at most 3 `compute()` calls.
   - Legacy shape: replace the self-comparing fixture test (`monitor-status-transport.test.mjs:94-99`) with a pinned literal list of the current `/api/status` top-level keys (from `monitor.mjs:575`) plus `versions`.
   - File set = files already claimed on BOARD 16:39:36; nothing else. Lane-D files (`app/index.html`, `app/monitor.mjs`) are touched only where `a61a509` already touches them.
   - Acceptance: review-2 BLOCKER 1 closed by the test above; BLOCKER 2 explicitly OUT of scope for this review; whole app suite 0 net-new fail vs `probe-app-0118-fail.txt`. Owner-present items (idle-tab byte budget, 10-min lag) stay deferred CHECK.
   - GO → lane C merges `cursor/AUD-15A` into `loops-main` only.
3. **AUD-15B — per-section builders + real async readers (task scope 1–2): NEEDS PLAN.** Lane O plans it next (slices ≤ 400 lines, per-section cache with reuse test, async `fs/promises` readers with a test that status computation never awaits them). Nobody implements AUD-15B before that plan and before AUD-15A is in `loops-main`.
4. Lane order: lane K item 1 stays AUD-23B1; AUD-15A is lane K item 2. Author vendor Cursor ≠ reviewer vendor Anthropic.

PLAN READY
