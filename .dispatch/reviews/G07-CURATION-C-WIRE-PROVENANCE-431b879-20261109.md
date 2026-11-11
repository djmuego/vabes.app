# Review: G07-CURATION-C-WIRE-PROVENANCE

Reviewed: 2026-11-09 11:50:15 +07:00 (UTC 04:50:15)
Branch: cursor/G07-CURATION-C-WIRE
Worktree: D:\project\vabes.app\.worktrees\cursor-G07-CURATION-C-WIRE
READY SHA: 431b8792042fea62592c80cff741738b5e31a969
Verified HEAD: 431b8792042fea62592c80cff741738b5e31a969
Parent: 0ecb7bfa0b17a1993ac1bca36bb3b1a0765f40f5

## Verdict

NO-GO at this exact READY SHA for completing the provider/model/provenance gate. The new vendor allowlist prevents an unknown-vendor Claude-like model from resolving an Anthropic fixture, and current fixture rows correctly produce no numeric API-equivalent total. Two required guards remain incomplete:

1. `isVerifiableRateProvenance` checks only that `sourceUrl` starts with HTTP(S). A direct call with `{sourceUrl: 'https://example.invalid/pricing'}` returns `true` even when `catalogVersion` and `effectiveDate` are absent. Numeric totals could therefore be enabled without the required source version/date evidence if a future catalog row uses such a URL.
2. `modelBucket` maps by substring. `rateForTokenLane({vendor:'claude', model:'claude-sonnet-999'})` returns the `claude-sonnet` bucket despite no exact supported model mapping.

## Evidence

- The READY full SHA matches the current branch HEAD. The worktree was clean before and after review.
- The commit changes only `app/lib/token-rate-catalog.mjs`, its test, and the tokens API-equivalent helper and test. It does not change `app/monitor.mjs`.
- `git show --check HEAD` passed.
- Focused tests: `node --test app/lib/token-rate-catalog.test.mjs app/lib/monitor-tokens-api-equivalent.test.mjs app/lib/tokens-api-equivalent.test.mjs` ? 17/17 passed.
- Full suite rerun: `npm test` ? 114/114 passed. The READY note reported 113/114; this review rerun did not reproduce that failure.
- Current catalog entries remain `offline-fixture`, so the API-equivalent caller returns `total: null` with an unverified-provenance reason for fixture prices. No current numeric fixture total was observed.
- This is source-only review. No runtime/server action, restart, provider call, deployment, or main-branch action was performed.

## Next bounded task for K

After an exact single-writer claim check, update only `app/lib/token-rate-catalog.mjs` and its focused tests: use explicit supported vendor + model aliases/IDs rather than substring matching; require the source URL, catalog version, valid effective date, and verified non-fixture provenance before a rate is considered numeric. Missing or fixture-only provenance must continue to return `total: null` with a reason. Add regressions for URL-only/missing-version/missing-date provenance and unsupported Claude-like model IDs; preserve the unknown-vendor, Cursor-unknown, Codex-unsplit, known-usage and cache cases. Keep `app/monitor.mjs`, UI/runtime wiring, pricing acquisition, provider calls, restart, deploy and main out of scope. Submit a clean newer READY SHA.
