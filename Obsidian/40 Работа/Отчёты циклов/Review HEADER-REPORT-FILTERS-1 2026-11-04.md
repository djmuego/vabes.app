VERDICT: GO cursor/HEADER-REPORT-FILTERS 844fb0611369a5ced55bb17208e75f2f2c2be196

# Review HEADER-REPORT-FILTERS-1 (HR-F1)

- Diff vs loops-main: 2 new files (app/lib/report-model-filter.mjs + test), 131 lines, pure functions, no I/O, no network, not SEC.
- `npm test` in the worktree: 103/103 pass.
- Real mutation (`if (scope.includeUnknown)` -> `if (true)`): 3 tests fail -> reverted, tree clean.
- Logic: "all" keeps everything; explicit selection excludes unknown/auto unless requested; disjoint selection yields empty, not all; empty list sets invalidEmpty.

Nits (non-blocking):
- The test named "deliberate mutation" mutates its own input scope, so it proves nothing about the implementation (the other tests do catch the real mutation).
- `models: ['all']` passed as an array is treated as a literal model id "all", not as the all-scope; only the string form is recognised.
- Superseded in practice by later HR-F2..F6 slices (monitor-report-model-scope), which are reviewed separately.
