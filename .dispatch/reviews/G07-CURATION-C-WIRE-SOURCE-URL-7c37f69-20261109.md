# G07-CURATION-C-WIRE-SOURCE-URL review

- Reviewed at: 2026-11-09T12:48:31+07:00
- Candidate: `cursor/G07-CURATION-C-WIRE` at `7c37f694451ff27e0ed9fb910dbfb7f93a205c53`
- Verification: exact branch HEAD matched the READY SHA; worktree was clean.
- Scope: cumulative catalog/provenance changes since previously reviewed SHA `e0f696589a5213d8d9a0efda1684a58d89896ae9`, including the current source-URL regression commit.

## Verdict

**NO-GO** for this candidate. The official pricing source contract still accepts a non-default HTTPS port on an allowlisted provider host and path.

## Finding

`app/lib/token-rate-catalog.mjs` checks `parsed.hostname` and `parsed.pathname` in `officialPricingSourceAllowed` (lines 113-122), but does not check `parsed.port`. `isVerifiableRateProvenance` then accepts any HTTPS URL passing that helper (lines 128-144). For example, `https://www.anthropic.com:8443/pricing` has the allowlisted hostname and path, so it passes the current contract even though it targets a non-default endpoint. A catalog row using that URL would be treated as verified provenance. The shipped offline fixture rows still use `sourceUrl: 'offline-fixture'` and remain non-verifiable.

## Required bounded correction

Require the allowlisted source to use the default HTTPS port; add a regression rejecting `https://www.anthropic.com:8443/pricing` and retaining acceptance for the default pricing URL (including explicit `:443`, which URL normalization treats as default). Preserve provider/path binding and all existing missing-field, strict-date, exact-alias, null-fixture, and accounting behavior. K should claim the catalog module and focused tests exactly before editing, then submit a clean newer READY.

## Evidence and limits

- `git show --check` passed for the exact candidate.
- READY reports 23/23 focused token-catalog checks; not rerun in this review.
- Static source review only. No runtime, provider, restart, deploy, or main action.
