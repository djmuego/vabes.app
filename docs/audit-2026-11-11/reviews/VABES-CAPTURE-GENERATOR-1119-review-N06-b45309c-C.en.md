# VABES-CAPTURE-GENERATOR-1119 — N06 review (Lane-C, 2026-11-20)

Head `b45309c1ac39fa86c717f1b8a37eddc3724c5643` on base `de92a2728f4b33163519af6996c0cb6d666e3d21`, branch `codex/capture-generator-1119`. Reviewed at the exact head in `.worktrees/_review-C`; the review worktree was clean before and after validation. The diff adds only `tools/prepare-chat-capture-integration.mjs` and `tools/prepare-chat-capture-integration.test.mjs`.

| Queue requirement | Evidence | Result |
|---|---|---|
| Clean input receives repeatable index and monitor wiring; generated inline scripts and monitor parse | Generator `tools/prepare-chat-capture-integration.mjs:37-49,50-90`; test `tools/prepare-chat-capture-integration.test.mjs:27-36` | Pass. A second pass returns the same strings; inline scripts and the monitor module parse. |
| Already-wired source, owner edits, and CRLF remain byte-for-byte unchanged | Generator `:38,51-54,61`; test `:38-53,95-100` | Pass on fixtures. Running the generator on the current primary sources also produced byte-identical files: index SHA-256 `6ba5ccdfc443eb3a645c8548defc2b153fd93914f3059efe0205dee11b246523`; monitor SHA-256 `f0446ea3f9afe7dfaf599c7efd8e915a848e109615ec868b080368c5864124f2`. |
| Partial or duplicate monitor and index wiring fails closed | Marker groups and checks `:16-35,38-61`; regression tests `:55-94` | Pass. The monitor import, runtime, start, and route are checked together; each of the five index asset/history markers and all five workspace markers are checked before the corresponding wiring is accepted. Tests cover missing and duplicate assets, partial history/workspace wiring, and missing/duplicate monitor wiring. |
| Owner-present live PNG acceptance and clipboard, text, and reload checks stay separate | Queue N06 | Deferred to the owner; these checks are outside this offline generator verdict. |

## Previous blockers

The route and import markers are now in `MONITOR_WIRE_MARKERS`, and the route/import removal cases are rejected by the test at `:55-94`. The index asset markers are now checked before `once()` rewrites anything, closing the partial/duplicate asset state from the previous review. The current source also preserves an owner-edited route block byte-for-byte (`:95-100`).

## Checks

- Node 24 focused test: `node --test --test-reporter=tap tools/prepare-chat-capture-integration.test.mjs` — 4 tests, 4 passed, 0 failed.
- Node 24 app suite at the reviewed head: 890 tests, 856 passed, 34 failed, 0 skipped. The exact base control run at `de92a2728f4b33163519af6996c0cb6d666e3d21` has the same 890 / 856 / 34 / 0 counts and the same 34 failing test names; 0 net-new failures. TAP evidence is in `.worktrees/_review-C/.tmp/audit/N06-b45309-focused.tap` and `.worktrees/_review-C/.tmp/audit/N06-b45309-app.tap`; base control is `.worktrees/_aud-probe/.tmp/audit/N06-de92a-control.tap`.
- The live primary index and monitor were read only; the generator wrote candidate outputs under the review worktree, and both hashes match the primary sources.
- No owner live PNG or browser acceptance is inferred from these checks.

VERDICT: GO at b45309c1ac39fa86c717f1b8a37eddc3724c5643 (all prior blockers closed; owner acceptance remains deferred)