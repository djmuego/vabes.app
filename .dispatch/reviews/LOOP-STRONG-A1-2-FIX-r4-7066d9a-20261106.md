# LOOP-STRONG A1-2 FIX r4 review

- Reviewed at: 2026-11-06T03:05:37+07:00 (UTC 2026-11-05 20:05:37Z; SE Asia Standard Time)
- Candidate: cursor/LOOP-STRONG-A1-2-LOOPS-MAIN
- Verified READY HEAD: 7066d9a6522ac65316294fcdae9b0d51709fe82f (matches branch ref; clean worktree)
- Scope: exact parked-ID plan filename matching in A1-2.

## Evidence

The r4 change replaces prefix-only discovery and substring matching with a basename suffix-boundary predicate. TASK-10-ready.en.md no longer matches parked TASK-1; TASK-1-for-cursor.en.md still matches. CLI discovery applies the same predicate, and the added regressions cover both pure readiness and CLI unpark behavior.

Checks run from the candidate worktree:

- node --test app/lib/loop-outcome.test.mjs app/lib/loop-outcome-cli.test.mjs — 32/32 passed.
- git diff --check HEAD^ HEAD — clean.

## Verdict

SCOPED GO for the exact-ID plan filename matching fix at 7066d9a6522ac65316294fcdae9b0d51709fe82f. This is source-only. Runner launch, A1-3 monitor behavior, runtime integration, and restart remain outside this review and unverified.

K's next already-routed task remains the provider-limit integration test VM binding repair after an exact file-claim check; no provider calls or runtime actions.