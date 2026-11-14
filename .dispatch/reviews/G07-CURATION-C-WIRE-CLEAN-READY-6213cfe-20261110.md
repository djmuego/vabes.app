# G07-CURATION-C-WIRE-CLEAN-READY review

- Reviewed: 2026-11-10T16:02:39+07:00 (Asia/Bangkok); 2026-11-10 09:02:38 UTC
- Candidate: `cursor/G07-CURATION-C-WIRE` at full READY SHA `6213cfe5e7dbab314f56d6e144316b6068e5b955`
- Previous reviewed NO-GO: `7c37f694451ff27e0ed9fb910dbfb7f93a205c53` (source URL accepted non-default HTTPS ports)
- Queue state at review start: this READY was absent from `.dispatch/review-queue.json`; the absolute runtime task index and append-only BOARD both recorded it as awaiting C review, and the worktree HEAD matched the exact full SHA. The review result is added to the queue below.

## Verdict

SCOPED GO for default HTTPS-port enforcement on allowlisted pricing URLs and the focused clean-READY test bundle at `6213cfe5e7dbab314f56d6e144316b6068e5b955`. Source-only. This does not accept runtime integration, verified live pricing data, or a numeric API-equivalent total from fixture rates.

## Evidence

- Exact branch HEAD equals the READY SHA; worktree status was clean.
- `git show --check --oneline HEAD` passed.
- `node --test app/lib/token-rate-catalog.test.mjs app/lib/tokens-api-equivalent.test.mjs app/lib/monitor-tokens-api-equivalent.test.mjs`: 27/27 passed.
- `node --test app/lib/g07-curation-c-wire-clean-ready.test.mjs`: 6/6 passed; the wrapper also ran the focused bundle successfully.
- The cumulative diff from `7c37f69` changes only the token-rate catalog, its tests, and the clean-READY test.

## Findings

- The parsed URL must be HTTPS and match the provider-specific host/path allowlist; the additional gate accepts only an empty/default port or 443. WHATWG URL parsing canonicalizes explicit HTTPS `:443` to an empty `.port`; explicit `:443` acceptance and `:8443` rejection are both covered.
- Existing exact model aliases, strict calendar dates, provenance fields, and fixture accounting checks remain in the focused bundle.
- Offline fixture rows remain unverifiable, so the API-equivalent rate lookup returns no numeric total for them. No provider request or official pricing refresh was performed.
- Runtime/served behavior remains unverified; no monitor restart, deploy, or main change was made.

## Next bounded K task

K: continue at D:\project\vabes.app\plans\state-guard-json-board-auth-for-cursor.en.md after an exact source-claim check. Enforce strict per-path BOARD authorization tied to the exact expected SHA-256, refresh the baseline once, and keep unknown/malformed authorization fail-closed. Focused tests only; stop at READY; no runtime or restart.
