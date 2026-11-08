# Review: STATE-GUARD-JSON-MONITOR-WIRE

- Candidate SHA: 6766264bbd6d1492d586226e7713dbb9e016eb6a
- Branch: cursor/STATE-GUARD-LOOPS-MAIN
- Worktree: D:\project\vabes.app\.worktrees\loops-main
- Reviewed at: 2026-11-06T05:42:51+07:00
- Verdict: **NO-GO** for this exact source candidate.
- Spec: D:\project\vabes.app\plans\state-guard-json-board-auth-for-cursor.en.md

## Provenance

The READY record at 2026-11-06 05:34 +07 names this SHA. The branch HEAD matches exactly and the worktree is clean. The candidate passes BOARD text from app/monitor.mjs into runStateGuardJsonMonitorTick.

## Checks

- node --test app/lib/state-guard-json-board-auth.test.mjs app/lib/monitor-state-guard-json-tick.test.mjs app/lib/monitor-state-guard-json-wire.test.mjs: 15/15 passed.
- node --check app/monitor.mjs: passed.
- git diff --check 4307902ecdd753180a50217e65565c47269a08d7..6766264bbd6d1492d586226e7713dbb9e016eb6a: clean.
- The READY-reported full npm test 152/152 was not independently rerun.
- No runtime, monitor, provider, or restart activity.

## Findings

1. **Future-dated authorization is accepted.** parseBoardTimestampMs delegates to Date.parse, and resolveJsonBoardAuthorization rejects a marker only when its age is greater than ten minutes. It does not reject tsMs greater than nowMs. An offline fixture with a 2030 marker, a 2026 clock, the exact current byte hash, and no prior snapshot returned authorized: true. This violates the maximum-age requirement and fail-closed handling.

2. **A newer marker with a different hash does not supersede an older matching marker.** The resolver filters by rec.hash === fileHash before selecting the newest record. An offline fixture with an older marker for current bytes and a newer marker for different bytes returned authorization from the older marker. The contract requires using the newest valid record for that path, then comparing its hash; a newer mismatch must not fall back to an older authorization.

## Bounded next task for K

After the exact file-claim check, make one source-only fix in app/lib/state-guard-json-board-auth.mjs and its focused tests:

- accept only an ISO-8601 timestamp with an explicit timezone offset;
- reject future timestamps and any marker outside the zero-to-ten-minute age window;
- select the newest valid, unconsumed record for the exact path after freshness and snapshot checks, then compare the digest once; do not fall back to an older record on mismatch;
- add regressions for a zone-less timestamp, future timestamp, and older matching hash followed by a newer mismatching hash.

Keep per-path exact-byte authorization, fail-closed read errors, one-use markers, and unrelated STOP/HOLD behavior. Stop at a clean newer READY; no runtime/restart/provider calls. Runtime remains unverified.
