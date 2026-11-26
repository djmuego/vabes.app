# VABES-CAPTURE-GENERATOR-1119 — N06 rework review (Lane-C, 2026-11-20)

Head `57e5dfbbbeaff30538a77af54e0f3cdd3e4db10d` on base `de92a2728f4b33163519af6996c0cb6d666e3d21`; branch `codex/capture-generator-1119`. Offline review in `.worktrees/_review-C`.

| Queue requirement | Evidence | Result |
|---|---|---|
| Clean inputs receive one repeatable integration | `tools/prepare-chat-capture-integration.mjs:24-35`; `tools/prepare-chat-capture-integration.test.mjs:23-36` | Pass on the isolated clean fixtures. The inline page script and monitor module parse; a second pass returns the same result. |
| Already wired input stays unchanged, including owner edits and CRLF | `tools/prepare-chat-capture-integration.mjs:24-25,36-50`; test `:38-53` | Pass. The fixture preserves edits and CRLF. Running this candidate against the current primary `app/index.html` and `app/monitor.mjs` returned both byte-for-byte unchanged. |
| Partial or duplicate wiring is rejected | generator `:36-50`; test `:55-72` | **Blocker B1.** The monitor guard now checks import, runtime, start and route markers. The index guard checks only workspace code markers, after rewriting the capture script tags and image-history predicate. Partial or duplicated asset wiring is accepted and can be duplicated further. |
| Owner-present live PNG and separate clipboard/text/reload checks | Queue N06 | Remain owner-present and separate from this offline review. |

## Rework delta

`git range-diff de92a27..e4bbfe6 de92a27..57e5dfb` shows the first two commits unchanged and one added test commit. The test at `tools/prepare-chat-capture-integration.test.mjs:64-67` now covers removing the monitor import marker, closing the previous review's B1. The route-marker absence is also covered at `:68-71`.

## Blocker

**B1 — index asset wiring does not fail closed on partial or duplicate state.** At `tools/prepare-chat-capture-integration.mjs:37-42`, `wireCaptureIndex` runs `once()` for the script group and image-history predicate before its `alreadyWired()` check at `:44-50`. That check omits the four capture script tags and the image-history predicate. In an isolated Node 24 check, removing the `capture-core.js` tag did not throw and produced two `capture-ui.js` tags; adding an extra `capture-core.js` tag did not throw and returned three core tags and two UI tags. The output therefore retains duplicated wiring instead of rejecting the partial/duplicate source.

Fix: count each capture script tag and the image-history predicate before the first rewrite. Treat all-zero markers as clean, one of each as fully wired and unchanged, and any partial or repeated count as `Capture integration incomplete or duplicated`. Add tests for a missing and a duplicate asset tag and for partial/duplicate history-filter wiring; assert that each input throws.

## Checks

- Focused: Node 24 `node --test --test-reporter=tap tools/prepare-chat-capture-integration.test.mjs` — 4/4 passed.
- Candidate app suite at `57e5dfb`: 890 tests, 856 passed, 34 failed, 0 skipped.
- Exact base `de92a27` control suite: 890 tests, 856 passed, 34 failed, 0 skipped. The 34 failing test names match exactly; 0 net-new failures. TAP files: `.worktrees/_review-C/.tmp/audit/N06-57e5df-app.tap` and `.worktrees/_aud-probe/.tmp/audit/N06-de92a-control.tap`.

VERDICT: NO-GO at 57e5dfbbbeaff30538a77af54e0f3cdd3e4db10d (B1: index asset wiring accepts partial and duplicate states)