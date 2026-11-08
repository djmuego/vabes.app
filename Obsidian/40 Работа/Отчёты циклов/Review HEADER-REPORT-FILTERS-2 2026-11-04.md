VERDICT: GO cursor/HEADER-REPORT-FILTERS d985049 (HR-F2)

Scope: app/lib/monitor-report-model-scope.mjs (+test), app/monitor.mjs (reportOptions, /api/history, /api/report.pdf), app/pdf-report.test.mjs stub. +99/-6.

- Diff read in full vs HR-F1 (844fb06). Query keys `models`/`model`/`includeUnknown` pass through `extendReportOptionsFromSearch` into the existing HR-F1 parse/filter; `/api/history` and the PDF route both filter events via `applyReportModelScopeToHistory`. Token/Origin checks on the PDF route are untouched. Not a SEC area: no secrets, network, process control.
- `npm test`: 107/107 pass (worktree d985049, node_modules junction).
- Mutation 1 (lib returns unfiltered events): 3 focused tests fail -> reverted. Caught.
- Mutation 2 (`/api/history` skips `applyReportModelScopeToHistory` in monitor.mjs): pdf-report + lib tests still 46/46 pass -> NOT caught. Reverted.

Nits (non-blocking):
1. monitor.mjs wiring is untested: the vm-based route test in pdf-report.test.mjs stubs `applyReportModelScopeToHistory: h=>h`, so neither route's filtering is exercised. Suggest a route-level test with a real scope and events of two models.
2. The "deliberate mutation" test in the lib suite is self-referential (builds the bad value itself), same weakness as HR-F1.
3. `history(days, options)` now also receives `models`/`includeUnknown` keys; harmless today, but check it never forwards unknown options to a reader.
