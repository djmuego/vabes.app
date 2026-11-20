# VABES-CAPTURE-GENERATOR-1119 — review N06 rework (Lane-S, 2026-11-20, short form)

Head `e4bbfe6b4f82d48b105199a9d68d6f3ed9bb51fc` on `de92a2728f4b33163519af6996c0cb6d666e3d21` (range 152d68d..e4bbfe6, 2 files under `tools/`). `.worktrees/_review-B`, offline.

| Blocker of review 152d68d | file:line | Result |
|---|---|---|
| B1 route block and import under the guard | `tools/prepare-chat-capture-integration.mjs:20-25` (four `MONITOR_WIRE_MARKERS`), test `:68-74`, `:60-66` | Closed in source. Primary `app/monitor.mjs`: output byte-identical; with an owner edit inside the route block: unchanged, one route block (checked by script). |

Tests: `node --test tools/prepare-chat-capture-integration.test.mjs` 4/4. App suite not run: only `tools/` files changed, no `app/` file touched.

Mutations (reverted, worktree clean):
- M1 drop the `CHAT_IMAGE_PATHS.has` marker from the guard: 3 of 4 tests fail. Caught.
- M2 drop the import marker from the guard: 4/4 pass. **Survives.** A wired monitor whose import line is removed (other three markers present) is then treated as wired and returned unchanged, a partial wiring that the first review asked to reject.

## Blocker (test-only)

B1. No test removes the import from a wired monitor. Add to `partial or repeated capture installation fails closed`: `assert.throws(() => wireCaptureMonitor(monitor.replace(/^import \{ createMonitorChatImageRuntime[^\n]*\n/m, '')), /incomplete or duplicated/)`. Then M2 must fail it.

Owner-present, separate: live PNG acceptance, clipboard / text / reload checks.

VERDICT: NO-GO at e4bbfe6b4f82d48b105199a9d68d6f3ed9bb51fc (B1, test only)
