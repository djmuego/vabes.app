# Review: TEAM-QUALITY-FEED-TQ-1-FIX

- Reviewed at: 2026-11-06T00:58:02+07:00 (UTC 2026-11-05T17:58:02+00:00)
- Candidate: `cursor/TEAM-QUALITY-FEED-TQ-1`
- Worktree: `D:\project\vabes.app\.worktrees\cursor-TEAM-QUALITY-FEED-TQ-1`
- Verified HEAD: `4bd999102b714ea1ffb91c19c043159b4d06218e`
- Scope: TQ-1 pure module and tests only. No monitor wiring, runtime, or restart.
- Verdict: **NO-GO**

## Finding

`canonicalShaForReady()` in `app/lib/team-quality.mjs` returns the first READY key whose SHA shares the supplied prefix. It does not establish that the prefix identifies exactly one READY commit. A synthetic BOARD with two distinct full READY SHAs sharing the first seven characters and an architect GO for the second task produced `firstTryGoRate: 1` and `medianReadyToGoMinutes: 20` by attaching the verdict to the first READY entry instead. This can misstate quality metrics.

## Evidence

- BOARD READY record at `2026-11-06T00:35:00+07:00` identifies the candidate SHA above.
- Exact worktree HEAD matched; the worktree was clean.
- `node --test app/lib/team-quality.test.mjs`: 12/12 passed.
- `git diff --check HEAD^..HEAD`: clean.
- The ambiguity reproduction used no provider, filesystem, or runtime calls.

## Next bounded task for K

After checking exact file claims, require a unique short-SHA match or safely disambiguate by task identity; if ambiguity remains, leave the verdict unlinked. Add a fixture with two READY SHAs sharing a seven-character prefix and a verdict naming one task, while retaining unique-prefix and full-SHA coverage. Submit a newer READY SHA. Keep this in TQ-1; do not wire `app/monitor.mjs` or restart anything.
