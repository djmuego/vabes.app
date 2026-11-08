VERDICT: GO-SEC cursor/TELEGRAM-REPORT-PROJECT-FILTER-PRIMARY a72e13ec9f2f8612784a634e4d260d8867e3e13d

Scope: app/telegram-settings.mjs (+15/-3), app/telegram-settings.test.mjs (+88). Diff vs loops-main merge base 320d5a9.

Checks
- Isolation: sendReport now intersects with configured selection (selectedProjects), rejects empty selection and out-of-selection options.project with invalid-projects BEFORE getEvents/PDF/Telegram; events post-filtered by allowed keys (fail-closed for keyless events). Fixes the 03:38 NO-GO (empty PDF).
- Tests: telegram focused 19/19; npm 104/104 on the exact sha.
- Mutations (real): removing the events filter -> 2 tests fail (caught). Removing the first empty-selection guard -> 0 fail because the later pdfProjects guard is redundant backup (not a defect).
- SEC: no secret printed/logged/committed; no real network (fake sendDocument); no process control; no hard-floor file touched. Worktree restored clean after mutation.

Findings (non-blocking)
1. REGRESSION (functional, not security): sendReport passes includeOwner:true to makePdf, but the new event filter drops key==='owner' events (allowedKeys has only project keys; pdf-report.mjs:69 keeps owner when includeOwner). Manual Telegram reports lose the owner section. Fix: allowedKeys.add('owner') (or filter only non-owner keys) + a test.
2. Two "mutation" tests (guard/event-filter mutation) are tautological (assert on local lambdas, not production code); the real production tests above carry the coverage.
3. Tick path does not pre-filter events; relies on makePdf selectReportData (safe, it filters by allowed project keys).

Runtime unverified; READY primary-apply status not assessed here.
POST-REVIEW OPUS: confirm whether owner events must be in manual reports.
