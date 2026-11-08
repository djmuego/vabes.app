# Review: STATE-GUARD-EXACT-REF-r3

- Reviewed: 2026-11-06T04:46:43+07:00 (Asia/Bangkok); 2026-11-05T21:46:43Z (UTC)
- Candidate: cursor/STATE-GUARD-LOOPS-MAIN
- Verified READY HEAD: 18741bb63d2696242793a06b7f84ebf1043ff4a9
- Worktree: D:\project\vabes.app\.worktrees\loops-main; clean at review
- K claim: released in BOARD before review
- Verdict: **NO-GO** at this exact READY SHA.

## Finding

evaluateGitSentinel still treats headRef === expectedBranch as healthy (state-guard.mjs:155-160). The production adapter passes the raw .git/HEAD contents (monitor.mjs:294-309), which must be a symbolic ref such as ref: refs/heads/loops-main or a detached commit ID. A bare loops-main value is not the configured symbolic ref and must fail closed. Independent offline reproduction with headRef: 'loops-main', expectedBranch: 'loops-main', and unchanged stash mtime returns {"alert":false,"branch":"loops-main"}.

The submitted change does fix the original suffix match for ref: refs/heads/cursor/loops-main; the residual bare-name acceptance means the stated exact-symbolic-ref condition is not yet met. Add a regression for the raw bare branch value and remove the fallback.

## Checks

- Exact branch HEAD matched the READY SHA; worktree was clean.
- node --test app/lib/state-guard.test.mjs app/lib/monitor-state-guard-tick.test.mjs: 24/24 passed. The suite does not cover the bare-name input above.
- git diff --check HEAD^ HEAD: clean.
- READY-reported npm suite 121/121 was not independently rerun.
- No runtime, monitor restart, provider call, or primary-checkout mutation.
- Original STATE-GUARD spec still also requires hourly rotated snapshots retaining 24; this broader requirement remains unimplemented and is separate from this exact-ref fix.

## Next bounded task for K

After the exact shared-file claim check, remove the head === expected fallback so only the exact symbolic ref generated from the configured expected branch passes. Add a fail-closed regression for headRef: 'loops-main' while preserving the exact configured ref, configured nested branch, suffix-branch, detached-HEAD, and stash-change cases. Submit a newer READY; no runtime or restart. Then implement hourly rotated last-good snapshots with retention of 24 as a separate source-only slice.
