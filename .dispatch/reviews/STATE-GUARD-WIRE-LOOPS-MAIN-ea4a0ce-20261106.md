# Review: STATE-GUARD-WIRE-LOOPS-MAIN

- Reviewed: 2026-11-06T04:05:29+07:00 (Asia/Bangkok); 2026-11-05T21:05:29Z (UTC)
- Candidate: `cursor/STATE-GUARD-LOOPS-MAIN`, verified HEAD `ea4a0ce523796fb5a231867905ea40110da46853`
- Verdict: **NO-GO** at this exact READY SHA.

## Finding

`app/lib/state-guard.mjs:160` treats any symbolic ref ending in `/<expectedBranch>` as the configured branch. With `expectedBranch="loops-main"`, an independent offline call using `headRef="ref: refs/heads/cursor/loops-main"` and unchanged stash mtime returns `{"alert":false,"branch":"loops-main"}`. The same false negative occurs for `users/cursor/loops-main`. The spec requires an alert when HEAD is not exactly the expected runtime branch, so a branch switch can go unnoticed.

## Checks

Exact READY SHA matches clean worktree HEAD; node --test app/lib/state-guard.test.mjs app/lib/monitor-state-guard-tick.test.mjs: 19/19 passed; node --check app/monitor.mjs passed; git diff --check HEAD^ HEAD clean; independent offline repro: ref: refs/heads/cursor/loops-main with expectedBranch=loops-main returns alert=false. Full npm suite was not rerun; READY-reported 116/116 is not independently verified. No runtime/restart/provider calls.

## Scope and next task

This is a source-only review. No app process, provider, runtime, restart, primary checkout, or deployment was touched. This verdict does not claim full STATE-GUARD completion; the spec's hourly rotated copies (retain 24) remain a separate unaccepted requirement.

K: after exact file-claim check, remove suffix branch acceptance from evaluateGitSentinel; require the exact configured symbolic ref and add cursor/loops-main plus nested-suffix regressions while preserving exact configured branch, unexpected branch, detached HEAD, and stash-change cases. Submit a newer READY; no runtime/restart.
