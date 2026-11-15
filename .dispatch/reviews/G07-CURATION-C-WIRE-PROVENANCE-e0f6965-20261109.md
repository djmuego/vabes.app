# Review: G07-CURATION-C-WIRE-PROVENANCE

Reviewed: 2026-11-09 12:24:51 +07:00 (UTC clock sampled: 2026-11-09 05:24:46Z)
Branch: cursor/G07-CURATION-C-WIRE
Worktree: D:\project\vabes.app\.worktrees\cursor-G07-CURATION-C-WIRE
READY SHA: e0f696589a5213d8d9a0efda1684a58d89896ae9
Verified HEAD: e0f696589a5213d8d9a0efda1684a58d89896ae9
Worktree clean: yes

## Verdict

NO-GO at verified READY SHA e0f696589a5213d8d9a0efda1684a58d89896ae9. The validator checks only that the hostname belongs to a provider allowlist. It does not verify that the URL points to a pricing source. A same-provider, official but unrelated documentation page is therefore treated as verifiable pricing provenance.

## Evidence

- The exact READY SHA matches the clean branch HEAD. The commit changes only `app/lib/token-rate-catalog.mjs` and `app/lib/token-rate-catalog.test.mjs`; `git diff --check HEAD^ HEAD` passed.
- Independently reran the focused existing checks: `node --test app/lib/token-rate-catalog.test.mjs app/lib/monitor-tokens-api-equivalent.test.mjs app/lib/tokens-api-equivalent.test.mjs` ? 21/21 passed.
- In `app/lib/token-rate-catalog.mjs:74-107`, `OFFICIAL_PRICING_HOSTS` is provider-specific, but `officialPricingHostAllowed` compares only `URL.hostname`; the validator never checks the source path or a pricing-source identifier.
- Independent probe: `https://docs.anthropic.com/en/docs/getting-started` with provider `anthropic`, a nonempty version, and a valid date returns `true` from `isVerifiableRateProvenance`. The test only proves a pricing-looking URL on an allowed host is accepted; it has no same-host non-pricing rejection case.
- The current catalog still uses `offline-fixture` sources. The existing API-equivalent test keeps the fixture total `null`; no current numeric total or runtime behavior was falsely reported in this review.
- Source-only review. No provider calls, runtime actions, server restart, deploy, or main-branch action.

## Next bounded task for K

After an exact file-claim check, change only `app/lib/token-rate-catalog.mjs` and `app/lib/token-rate-catalog.test.mjs`: make provenance require an explicit provider-bound pricing-source contract (for example, an exact trusted pricing URL/path registry), not hostname membership alone. Accept a known official pricing URL and reject an official non-pricing URL on the same host, including the getting-started page above. Test missing provider, version, and effective date independently; retain impossible-date rejection, leap-day acceptance, HTTPS/untrusted-host rejection, exact model aliases, fixture `total:null`, Cursor-unknown, Codex-unsplit, cache arithmetic, and historical accounting. Submit a clean newer READY with full SHA. No monitor/UI/runtime/provider/restart/deploy/main.
