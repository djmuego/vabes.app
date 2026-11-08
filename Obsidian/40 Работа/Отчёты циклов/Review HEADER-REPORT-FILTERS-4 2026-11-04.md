VERDICT: GO cursor/HEADER-REPORT-FILTERS 336acf6f1dda310b7792c5980435e20c4ed9c8c5

# Review HEADER-REPORT-FILTERS-4 (HR-F4), lane S, 2026-11-04

- Scope: model scope shared by save-archive, tg-send, archiveText/archiveMd, Telegram getEvents, PDF route (`extendReportOptionsFromBody/Search`, `selectArchiveReportEvents`, `applyReportModelScopeToHistory` in app/lib/monitor-report-model-scope.mjs + monitor.mjs wiring).
- `npm test` in exact-sha worktree: 114/114 pass.
- Mutation 1: `selectArchiveReportEvents` ignores the model scope -> 2 focused tests fail. Reverted.
- Mutation 2: `archiveText` in monitor.mjs uses `H.events` (no scope) -> npm test still 114/114 (NOT caught). Reverted.
- history() does not apply the scope itself, so no double filtering. Not SEC: no secrets/network/process code; Telegram send path only forwards extra option fields.

## Findings (non-blocking)
1. monitor.mjs wiring (archiveText/archiveMd/save-archive/tg-send/getEvents) has no behavioural test; same gap as HR-F2. Suggest one test through the real archive path.
2. With an explicit model scope, OWNER rows (empty model) are dropped unless includeUnknown is set, though the project filter intends to keep `owner` rows. Confirm intent.
3. Body fields `models`/`includeUnknown` are passed through without type validation; parseReportModelScope is relied on to coerce.

Runtime not exercised; offline source review only.
