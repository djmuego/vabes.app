# TEAM-QUALITY-FEED TQ-2 ownership resolution

- Recorded: 2026-11-06T01:18:48Z / 2026-11-06T08:18:48+07:00 (Asia/Bangkok)
- Scope: resolve whether the two untracked helper files in the TQ-2 candidate worktree belong to the TQ-2 parser-sync candidate. This is an implementation-ownership decision, not a code review verdict.
- Candidate branch: `cursor/TEAM-QUALITY-FEED-TQ-2-WIRE`
- Worktree: `D:\project\vabes.app\.worktrees\cursor-UTF8-GUARD-A5` (directory name reflects its prior UTF8-GUARD use; its current branch is TQ-2-WIRE)
- Verified branch HEAD: `42ddc5e621cedb06d294a6d8be7bebced72e9c7a`
- BOARD READY value: `42ddc5e8`, which does not match the verified HEAD. No review verdict is issued.

## Evidence

- `git status --short --untracked-files=all` reports only `app/lib/compare-good.mjs` and `app/lib/utf8-debug.mjs` as untracked; no tracked TQ-2 modifications are pending.
- HEAD commit `42ddc5e621cedb06d294a6d8be7bebced72e9c7a` changes only `app/lib/team-quality.mjs` and `app/lib/team-quality.test.mjs`.
- The K claim at `2026-11-06T06:29:33+07:00` listed only those two TQ-2 files; the claim was released at `06:31:00+07:00`.
- `compare-good.mjs` imports `./utf8-guard.mjs` and reads `utf8-guard.test.mjs`. `utf8-debug.mjs` imports only UTF8-guard helpers. Neither file is referenced by the TQ-2 app source. Both have local modification times on 2026-11-03.
- The worktree contains the UTF8-guard sources, and BOARD records completed UTF8-GUARD work. This supports classifying the two files as pre-existing UTF8-guard debugging artifacts, but does not establish their original author or ownership.

## Decision and next step

These two files are outside the TQ-2 candidate. Preserve them unchanged; do not add, modify, move, or delete them as part of TQ-2. K should verify the exact TQ-2 claim scope, then submit a fresh READY using the full verified SHA and list the two artifacts as excluded and preserved. If the review workflow rejects any untracked files, use a separate isolated review worktree rather than cleaning this one. C may review only after the candidate is explicitly awaiting review and the exact full SHA is verified. Keep TQ-3 sequenced after TQ-2; no monitor wiring or restart before ENGINE-INTEGRATION.

Runtime status remains unverified.