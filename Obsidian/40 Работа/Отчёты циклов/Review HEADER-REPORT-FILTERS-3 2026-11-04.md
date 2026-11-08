VERDICT: GO cursor/HEADER-REPORT-FILTERS 0f95dbe0cd8dcc5a38090d397ca768f430c85b6f

# Review HEADER-REPORT-FILTERS-3 (HR-F3), lane S, 2026-11-04

- Scope: header repBtn opens scoped `/?...#archive` instead of legacy `/report`; `reportScope()` carries models/includeUnknown; `applyArchiveScopeFromSearch` reads the query back.
- `npm test` in the exact-sha worktree: 112/112 pass.
- Mutation: `window.open(reportArchiveOpenHref(),...)` -> `window.open('/report',...)` in app/index.html: report-archive-url-index.test.mjs fails (pass 0 / fail 1). Reverted.
- Not SEC: no secrets, network, process or licensing code.

## Findings (non-blocking)
1. **index.html is a wholesale stale-base snapshot.** The commit changes app/index.html by +4320/-214 lines against its parent, and still differs from loops-main by ~4.4k lines. The real HR-F3 change is ~6 lines (repBtn title, reportScope, reportArchiveOpenHref, applyArchiveScopeFromSearch, loadHistory, click handler). A merge or copy of the whole file would regress newer shell work. C/K: transplant only those hunks into the current index.html (same as the W89-LATENCY-5 decision).
2. `report-archive-url.mjs` (tested) is not used by runtime. index.html re-implements `reportArchiveOpenHref` inline, so the lib tests do not prove the shipped code. The index test is regex-only. Nit: inline code is already tied to the lib only by convention.
3. `parseArchiveReportScope` / index `applyArchiveScopeFromSearch` are not covered by a behavioural test with real `location.search`; runtime and renderer unverified.

Runtime not exercised; offline source review only.
