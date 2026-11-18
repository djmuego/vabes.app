# FIX-AUD-05 review 1

**Reviewer:** Cursor-A  
**Branch:** `cursor/AUD-05-FIX`  
**Base:** `ff8976100ec1bb81c3879d4d173e62aa750765bc`  
**Head:** `03701fc22e5fd95a8bf0f0dd8a6e5a04ddcbad05`  
**Verdict:** GO

## Scope table

| Item | Status | Evidence |
|------|--------|----------|
| 1 Host gate tests on real handler for `/`, `/api/status`, `/api/session/token` | done | `app/lib/monitor-host-gate-routes.test.mjs` (9 tests); evil/missing/wrong-port → 403; loopback hosts pass |
| 2 MCP, library catalog, stack library → `authorizeLocalRequest`; no route widening | done | Three modules + tests; matrix in `docs/audit-2026-11-11/evidence/AUD-05-request-matrix.en.md` |
| 3 Evidence matrix | done | 8 stack/MCP/library routes; Luna `luna://app` denied on base and after change |
| Tests per task | done | Auth-focused cases pass; catalog tab assertion still fails (pre-existing on base, in `probe-app-2153-fail.txt`) |
| Whole app suite | done | 1424 tests, 20 failures, 0 names outside `probe-app-2153-fail.txt` |

## Diff scope

`git diff --name-status ff89761..03701fc`: eight paths — three API modules + four test files + evidence MD. No `app/index.html`, no `BOARD`, no coordination files. Worktree clean.

## Security / behaviour notes

- `LOCAL_ORIGIN_RX` + `chatRequestAuthorized` replaced by `authorizeLocalRequest` with `deps.port`; hostile Host and Origin cases covered in module tests.
- Public `GET /api/stack-library` keeps `requireToken: false` behind auth gate (Host/Origin only), matching base.
- Host gate tests extract the real `monitor.mjs` `createServer` callback with stubs; no live board.

## Tests (Node 24, reviewer run)

- Focused: `monitor-host-gate-routes` 9/9; MCP 10/10 auth paths; stack 6/6 auth paths; library auth rejects 3/3; legacy catalog card test fails (control-listed).
- Full suite: 20 failures = `D:\project\vabes.app\.tmp\audit\probe-app-2153-fail.txt` exactly.

## BLOCKER / FIX

None.