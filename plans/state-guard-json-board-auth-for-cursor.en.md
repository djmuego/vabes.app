# STATE-GUARD-JSON-BOARD-AUTH ? Cursor handoff

Status: READY FOR IMPLEMENTATION after STATE-GUARD-JSON-LOOPS-MAIN NO-GO at 4307902ecdd753180a50217e65565c47269a08d7
Owner: Vabes architecture (C)
Implementer: K
Reviewer: C
Scope: source-only authorization for watched JSON state; no runtime integration or restart

## Trigger and current finding

The accepted State Guard contract watches status.json, review-queue.json, runtime-task-index.json, and lane config.json without auto-healing them. It should alert on a greater-than-20% size drop or lane-config drift only when there is no matching BOARD action.

The latest READY adds a pure boardAuthorized input, but app/monitor.mjs does not pass it. Production therefore defaults to false for every JSON path. A legitimate config change that has a BOARD action still alerts. The helper's direct tests do not cover that call site. Review evidence: D:\project\vabes.app\.dispatch\reviews\STATE-GUARD-JSON-LOOPS-MAIN-4307902-20261106.md.

## Decision

Authorization is per watched path and bound to the exact expected file bytes. A generic BOARD append, CLAIM, READY, DONE, GO, or ARCHITECT DECISION never authorizes a JSON change.

The explicit authorization record is one append-only BOARD line:

    - <ISO-8601 timestamp with zone> STATE-GUARD JSON-AUTH <root-relative-path> <lowercase-sha256>

The line must name a normalized project-relative path with no absolute path, dot segment, or parent traversal. The hash is SHA-256 of the exact UTF-8 bytes expected after the authorized write. The record must be newer than that path's last snapshot and no more than 10 minutes old. Before a planned JSON write, the authorized writer may append this line; no code in this task writes to BOARD or the watched JSON files.

Use only the newest valid JSON-AUTH line for the exact path within the snapshot window. Authorization succeeds only when its hash matches the current file bytes. Missing, stale, malformed, mismatched, duplicate/replayed, unreadable, or unrelated evidence fails closed. A valid authorization suppresses alerts for that one change and immediately refreshes that path's baseline and consumed-marker state; a later change needs a new marker. Keep ordinary size-shrink and config-drift checks active for every other path.

## Owned files

- app/lib/state-guard-json.mjs
- app/lib/state-guard-json.test.mjs
- app/lib/monitor-state-guard-json-tick.mjs
- app/lib/monitor-state-guard-json-tick.test.mjs
- app/monitor.mjs

Do not edit state-guard append-only healing, Git sentinel, hourly rotation, unrelated provider routing, BOARD writers, status writers, or lane config writers.

## Acceptance scenarios

1. A config fingerprint change with no marker raises config-drift.
2. A marker for the exact path and current byte hash, newer than the prior snapshot and within 10 minutes, suppresses only that path's alert and refreshes its baseline immediately.
3. A status/review-queue/runtime-task-index shrink greater than 20% without a matching marker still alerts.
4. Generic BOARD CLAIM/READY/DONE/GO/ARCHITECT DECISION lines do not authorize.
5. Wrong path, wrong hash, expired timestamp, stale timestamp, malformed timestamp, absolute path, dot segment, and parent traversal all fail closed.
6. A marker for one path cannot suppress changes to another path.
7. A repeated tick cannot reuse a consumed marker; a subsequent different hash without a fresh marker alerts.
8. BOARD read failure or malformed content fails closed.
9. The production monitor call site passes BOARD text once per tick; focused integration coverage proves the same authorization rules apply through the caller.

Run the existing focused JSON guard tests and the existing monitor syntax check. Add only the regressions needed for these scenarios. Do not run a monitor or real cycle.

## Stop conditions

- If a trustworthy current BOARD format cannot be read without broad substring matching, leave authorization false and report the missing evidence rather than relaxing the matcher.
- Do not auto-heal JSON files, change thresholds, authorize whole-board events, or treat an ordinary board append as consent.
- Do not modify STOP/HOLD, permissions, quotas, provider settings, user data, or unrelated tasks.
- No primary-checkout integration, process start/stop, server restart, deployment, or provider calls.

## Rollout and rollback

This handoff is for the Cursor worktree only and stops at READY. Runtime status remains unverified. Any later integration stays behind the existing ENGINE-INTEGRATION owner-window gate. If this follow-up regresses tests, revert only its new commit; preserve the previously reviewed source slices and their evidence.

## Addendum 2026-11-06 - timestamp-selection rework after NO-GO

This bounded source-only follow-up addresses the reproduced defects at READY SHA `8f4c4ed7c8260b9bd0b9783b46b210aaab815e57`, documented in `D:\project\vabes.app\.dispatch\reviews\STATE-GUARD-JSON-AUTH-TIMESTAMP-SELECTION-FIX-8f4c4ed-20261106.md`.

Keep the work limited to `app/lib/state-guard-json-board-auth.mjs` and `app/lib/state-guard-json-board-auth.test.mjs` unless the exact file-claim check identifies a conflict. Do not widen this slice into monitor wiring or integration.

Required behavior:

1. For a normalized path and identical timestamp, treat every repeated `JSON-AUTH` marker as ambiguous and reject that timestamp group, whether rows are byte-identical or contain conflicting hashes. The outcome must not depend on row order; never authorize by selecting the matching row from a duplicate group.
2. Validate ISO-8601 calendar fields strictly before parsing. Reject impossible dates such as `2026-02-30`; accept a valid leap day such as `2024-02-29` when the other freshness and offset constraints are satisfied.

Acceptance regressions:

1. Equal-time matching and mismatching markers fail closed in both row orders.
2. An exact repeated marker fails closed.
3. February 30 is rejected and a valid leap-day timestamp is accepted under a controlled clock.
4. Preserve explicit-zone, future, stale, exact-path, newest-different-time mismatch without older-hash fallback, exact-byte, one-use, and baseline-refresh behavior from the existing contract.

Stop at a clean newer READY SHA. No runtime, monitor execution, restart, provider call, BOARD authorization write, or primary-checkout integration.
