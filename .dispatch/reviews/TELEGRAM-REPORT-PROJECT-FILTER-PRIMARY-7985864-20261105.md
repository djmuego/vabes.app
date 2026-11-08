# TELEGRAM-REPORT-PROJECT-FILTER-PRIMARY review

- Verified READY HEAD: $sha (cursor/TELEGRAM-REPORT-PROJECT-FILTER-PRIMARY); clean worktree.
- Review time: 2026-11-05T03:38:09+07:00 (UTC 2026-11-04 20:38:09Z).
- Scope: read-only source review against plans/telegram-report-project-filter-for-cursor.en.md; no tests rerun, no runtime/API/restart claim.
- Accepted: shared selected-project helper is used by 	ick and sendReport; manual report events are filtered to the effective project keys; explicit outside-selection project returns invalid-projects before sendDocument; diff is limited to the settings module and its tests; git diff --check clean.
- Defect: sendReport does not reject an empty effective project list. If the persisted selected-project keys have gone stale and config() filters them all out, a broad/manual send can pass zero projects/events to PDF generation and still call Telegram. 	ick already throws invalid-projects for the same empty set.
- Verdict: NO-GO at this exact SHA. READY-reported focused/npm checks were not rerun and do not cover this branch.
- K next: reject an empty selected list before getEvents/PDF creation, add a sendReport regression proving PDF builder and fetch are not called for empty effective selection, preserve all existing cases, submit a newer READY SHA. No restart/runtime action.
