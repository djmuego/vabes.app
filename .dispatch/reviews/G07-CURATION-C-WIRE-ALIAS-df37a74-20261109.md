# Review: G07-CURATION-C-WIRE-ALIAS

Reviewed: 2026-11-09 12:09:00 +07:00 (2026-11-09 05:09:00 UTC)
Branch: cursor/G07-CURATION-C-WIRE
Worktree: D:\project\vabes.app\.worktrees\cursor-G07-CURATION-C-WIRE
READY SHA: df37a74d11f398c42298fbd2a63a669ea730f8df
Verified HEAD: df37a74d11f398c42298fbd2a63a669ea730f8df
Worktree clean: yes

## Verdict

NO-GO at verified READY SHA df37a74d11f398c42298fbd2a63a669ea730f8df. Exact model aliases are now explicit, but the provenance gate accepts impossible calendar dates (2026-02-30) and arbitrary HTTP(S) URLs, including https://example.invalid, as verifiable when version/date fields are present. Current offline-fixture rows still yield total:null.

## Evidence

- The READY SHA matches the clean branch HEAD. The commit changes only app/lib/token-rate-catalog.mjs and app/lib/token-rate-catalog.test.mjs.
- Existing focused checks rerun in the worktree: node --test app/lib/token-rate-catalog.test.mjs app/lib/monitor-tokens-api-equivalent.test.mjs app/lib/tokens-api-equivalent.test.mjs ? 19/19 passed. git show --check HEAD passed.
- Independent reproduction: isVerifiableRateProvenance with sourceUrl https://example.invalid/pricing, catalogVersion v1, and effectiveDate 2026-02-30 returns true. A valid leap date 2024-02-29 also returns true. The HTTP branch is accepted by the implementation despite the READY describing HTTPS.
- The catalog still contains only offline-fixture rows, and the current API-equivalent path keeps their numeric total unavailable. No fabricated numeric total was observed in current fixtures.
- Source-only review; no runtime, provider, server, restart, deployment, or main-branch action.

## Next bounded task for K

K: after an exact claim check, change only app/lib/token-rate-catalog.mjs and its focused tests: reject impossible calendar dates by strict UTC round-trip; require HTTPS and an explicitly trusted/verified official-source contract tied to the catalog row (never treat an arbitrary URL such as example.invalid as verified). Add 2026-02-30 rejection, leap-day acceptance, HTTP and untrusted-host rejection, and missing-field cases. Preserve exact model aliases, fixture total:null, Cursor-unknown, Codex-unsplit, cache arithmetic, and historical accounting. Submit a clean newer READY; no monitor/runtime/provider/restart/deploy/main.
