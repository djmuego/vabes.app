# AUD-23A review 1

Reviewer: **Cursor-B** · Branch: `cursor/AUD-23A` · Head: `87e1ab150c6e9ee2a3a77fcd093c83a529e0786f` · Base: `c256383e295113b6a5f86ca2c055bd56c14e1866` · Worktree: `_review-B` (detached at head)

**Verdict: GO** — Scope items 1–6, 9 and projection (item 10) are implemented under `app/lib/license/` with synthetic keys only; verification returns structured failures; no call-site wiring (items 7–8 deferred to AUD-23B).

## Scope (AUD-23A subset)

| Item | Status | Evidence |
| --- | --- | --- |
| 1 Token format | done | `entitlement-token.mjs`: EdDSA only, 8192-byte cap, unknown header params rejected |
| 2 Verification | done | `entitlement-verify.mjs`: crypto verify, try/catch, never throws |
| 3 State machine | done | `license-state.mjs` + tests: trial/offline-grace/clock skew |
| 4 Device identity | done | Injected readers in tests; spy logger asserts no raw GUID in logs |
| 5 Store | done | `license-store.mjs` temp dir atomic test |
| 6 Gates | done | `license-gates.mjs` Basic/Pro/trial/restricted cases |
| 7–8 Observe/enforce wire | deferred | Not in diff (AUD-23B) |
| 9 Dev issuer | done | `tools/license-dev-issuer.mjs`; keys gated on `VABES_DEV_LICENSE` |
| 10 Projection | done | `license-projection.mjs`; no token/fingerprint in JSON |

## Tests (`_review-B`, Node 24)

| Run | pass | fail | skip | Notes |
| --- | ---: | ---: | ---: | --- |
| Focused `license-core.test.mjs` | 8 | 0 | 0 | includes mutation on signature |
| Full app suite | 1460 | 0 | 4 | +9 vs baseline; 0 net-new vs `probe-app-0118-fail.txt` (empty) |

## BLOCKER

None.

## FIX

None.