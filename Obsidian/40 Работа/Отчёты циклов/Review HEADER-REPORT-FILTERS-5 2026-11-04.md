VERDICT: GO cursor/HEADER-REPORT-FILTERS 33b2f234e31943c161cb407858fd3d933e8dcbea

# Review HEADER-REPORT-FILTERS-5 (HR-F5) — 2026-11-04

- Scope: delta 33b2f23 only (app/lib/report-header-chooser.mjs + test, +215 lines, pure, no I/O, no network, no secrets). Not SEC.
- Tests: full npm test 121/121; focused 7/7.
- Mutation: disabled the `days < 1` range-order check -> 2 focused tests failed; reverted (worktree clean).
- Logic: inclusive local-day presets, strict ISO date validation, 366-day cap, explicit empty model selection fails closed (never widened to all), open href is the scoped /?...#archive, not legacy /report.
- Nits (non-blocking):
  - Last test "mutation: skipping range validation" is a self-mutation that asserts the same call twice; the if(broken) branch is dead.
  - formatHeaderReportScopeSummary has identical RU/EN template branches (only labels differ) and the "unknown model bucket" test does not assert the includeUnknown label at all (name overpromises).
  - Preset tests depend on local TZ via Date.parse(+07:00) vs setHours; fine on +07 and UTC, may be off near midnight in far zones.
  - headerReportDraftDiffers compares applied vs draft via JSON key order; ok today, fragile if scope key order changes.
- Runtime/UI unverified (no popover wiring in this slice; see HR-F6).
