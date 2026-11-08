# G07-CURATION-B-WIRE review — 76a62fcb9a23b6979dbb4c4a8422bf41c5537b30

- Reviewed at: 2026-11-03T14:41:44Z UTC / 2026-11-03T21:41:44+07:00 local (Asia/Bangkok)
- Scope: static source review of the verified READY candidate; no tests rerun, runtime actions, restart, provider calls, or source edits.
- Evidence: .worktrees/cursor-G07-CURATION-B/app/lib/loop-iter-outcome-episodes.mjs, app/lib/monitor-tokens-work-progress.mjs, app/lib/monitor-tokens-work-progress.test.mjs, and app/monitor.mjs at 76a62fcb9a23b6979dbb4c4a8422bf41c5537b30; requirement contract plans/tokens-log-curation-for-cursor.en.md.

## Verdict: NO-GO for work-progress outcome semantics at this SHA

The adapter converts every parsed loop iteration into a separate matured=true episode. The source rows are iteration records (parseLog rows with iteration key/time/type), not task episodes with an identified task lineage and maturity/acceptance events. Consequently, multi-iteration tasks are counted repeatedly in the outcome denominator and open/ongoing work is treated as matured.

It also maps every REVIEW iteration to reviewed_accepted and sets accepted=true for REVIEW/IMPLEMENT/FIX/DONE. The iteration type records the work category, not a successful review or explicit owner acceptance. A review may reject or request changes; the current record contains no acceptance evidence. This can inflate the verified-or-reviewed numerator. Rework history is always null, so this wire cannot produce a rework estimate; that is safely unknown, but must not be presented as a measured zero.

The fromT filter is correctly applied in this adapter, but the focused test only checks that an iteration outside the time window is omitted; it does not establish task-level episode uniqueness or outcome evidence.

## Bounded next task for K

Keep the data model honest and scoped: do not derive accepted tasks from iteration types. Either (a) wire only an authoritative, explicit task/acceptance event source already present in the monitor data, grouping by stable task identity and preserving open/right-censored tasks, or (b) expose the metrics as iteration telemetry with names/denominators that do not imply task outcomes, while keeping verified/reviewed acceptance unavailable until that event source is wired. Add fixtures for multi-iteration single task, rejected review, accepted review evidence, open task, and missing history; keep rework unknown when attempt lineage is unavailable. Submit a newer READY SHA. No UI claim, runtime/deploy claim, or restart.

Reported READY checks (11/11 focused G07 progress and npm green) were not rerun. Source-only; runtime remains unverified.