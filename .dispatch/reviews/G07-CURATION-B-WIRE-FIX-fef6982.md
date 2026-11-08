# G07-CURATION-B-WIRE-FIX — scoped source review

- Candidate: `cursor/G07-CURATION-B`, verified worktree HEAD `fef698279180cab6d36fddedabb0583ca2758977`.
- Review time: 2026-11-03 14:46:09 UTC / 2026-11-03 21:46:09 Asia/Bangkok.
- Verdict: **SCOPED GO** for the source-level iteration telemetry contract and explicit unavailable task-outcome/rework metrics.
- Evidence: static review of the exact commit diff, its caller in `app/monitor.mjs`, the G07 handoff, and `git diff HEAD^ HEAD --check` (clean). No test suite was run; READY-reported 7/7 focused, 15/15 G07 bundle and 112/112 npm checks are implementer-reported, not independently verified here.

## Findings

The earlier false mapping from iteration types (`REVIEW`, `DONE`, `IMPLEMENT`) to accepted/matured task episodes is removed. The monitor call path still attaches this data to Tokens, but the new output labels it `loop_iteration`, counts rows by type, and leaves outcome numerator/denominator and rates null with an explicit unavailable reason. Rework is likewise `unknown_history`; dataset-quality calculation remains independent. Added tests cover multiple iterations, REVIEW without acceptance, unknown rework and date filtering.

No source defect found within this bounded acceptance. No runtime, UI consumer, restart, merge or deployment was verified or performed. This verdict does not establish task-level outcomes, acceptance events, rework history, or runtime delivery.

## Next bounded task for K

Proceed with the next unclaimed independent manifest slice after checking exact file claims. Keep this G07 iteration telemetry source-only; do not wire UI labels that imply task outcomes. A later outcome slice requires an explicit task/acceptance event source with task identity and attempt lineage, followed by its own bounded READY and review.
