# Night run Cursor-A — 2026-11-15 (items 22–23)

## Item 22 AUD-16 deep re-check

| Branch | HEAD | Result |
|--------|------|--------|
| cursor/AUD-16 | 2c3227d2fffac8112ad4e59727151c446918d9f4 | GO (deep) |

Review: `docs/audit-2026-11-11/reviews/AUD-16-review-deep-2.en.md`

## Item 23 PPL-NAV-1 slice 1 (NO-GO review-1)

| Branch | HEAD | Result |
|--------|------|--------|
| cursor/PPL-NAV-1 | 76a720953c8a44fa9f635807abb279ff7871484c | NO-GO (review-1 embed orphan import) |

## Item 24 PPL-NAV-1 rework (ruling 46)

| Branch | HEAD | Result |
|--------|------|--------|
| cursor/PPL-NAV-1 | ffd5280080a071c074f873fd9a7274af32e2c2e2 | READY (reviewer Cursor-B) |

Commits: `bfd2759c3c58cb78d9802e6c28cbe183cf7d1693`, `ffd5280080a071c074f873fd9a7274af32e2c2e2`

Worktree: `.worktrees/cursor-PPL-NAV-1`

Tests (app): suite 1425 total / 1406 pass / 18 fail / 1 skip; vs base `91cc145` fail names **0 net-new** (18 ⊂ 19; `index embeds project plan launch bundle` now green). Focused strip+parity+model+plan+wire+parse: 40/40.

Evidence: `.worktrees/cursor-PPL-NAV-1/.tmp/audit/ppl-nav-1-fail-diff-vs-91cc145.txt`, TAP `.tmp/audit/ppl-nav-1-head-suite-r3.tap`.