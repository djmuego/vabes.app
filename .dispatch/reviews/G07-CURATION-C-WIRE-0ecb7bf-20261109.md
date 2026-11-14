# Review: G07-CURATION-C-WIRE

Reviewed: 2026-11-09 09:25:50 +07:00 (UTC 02:25:50)
Branch: cursor/G07-CURATION-C-WIRE
Worktree: D:\project\vabes.app\.worktrees\cursor-G07-CURATION-C-WIRE
READY SHA: 0ecb7bfa0b17a1993ac1bca36bb3b1a0765f40f5
Verified HEAD: 0ecb7bfa0b17a1993ac1bca36bb3b1a0765f40f5
Parent: 2343872b345e47852acfd4b18f1af6c6b680b3be

## Candidate basis

The 2026-11-09 09:13 review-queue projection did not contain this item. BOARD has an unresolved READY FOR REVIEW record for the exact SHA above; the branch is clean and HEAD matches it. The vendor-routing reproduction below is material evidence for a finite review. This verdict covers C-WIRE at this SHA only.

## Verdict

NO-GO for attaching numeric API-equivalent totals using the current rate catalog. The source can return an Anthropic-priced number for a lane whose vendor is unknown, and the configured catalog rows are explicitly fixture rates rather than verified pricing sources. This does not reject the pure cost helper or make any runtime acceptance claim.

## Evidence

- Read-only diff of the exact commit shows `attachApiEquivalentToTokensReport` added to `tokensReport`, with per-lane totals and `rateModel`/`rateDate` returned from the API path.
- `node --test app/lib/tokens-api-equivalent.test.mjs app/lib/monitor-tokens-api-equivalent.test.mjs`: 12/12 passed. `git diff --check HEAD^ HEAD`: passed. Worktree `git status --short` was clean.
- Reproduction: `rateForTokenLane({vendor:'unknown-vendor',model:'claude-sonnet-4'})` returns the Anthropic `claude-sonnet` USD rate row because provider identity is not checked before model substring matching.
- `token-rate-catalog.mjs` labels its entries offline fixtures (`sourceUrl: 'offline-fixture'`, `effectiveDate: '2026-01-01'`). The API result omits `sourceUrl`; its disclaimer says "offline rates" but the returned numeric `total` is not tied to a verifiable official source. The G07 C acceptance requires provider/model and rate provenance and unavailable values when those are unknown.
- No server/runtime, restart, provider call, deployment, or main-branch action was performed.

## Next bounded task for K

After the active W89 claim is safely released, check exact writer claims for `app/monitor.mjs` and `app/lib/token-rate-catalog.mjs`. In G07-CURATION-C-WIRE only: require an explicitly supported provider and model mapping before returning a rate; unsupported vendor/model or unverified rate must produce `total: null` with a reason. Carry a verifiable rate source/version/effective date into the API result, or keep fixture-only values non-numeric. Add focused cases for an unknown vendor paired with a Claude-like model, an unsupported Claude model, and missing/unverified rate provenance; preserve the existing Cursor-unknown, Codex-unsplit, known-usage, and cache tests. Submit a clean newer READY SHA. Do not change token extraction or historical accounting, wire UI, launch/restart runtime, call a provider, deploy, or touch main.
