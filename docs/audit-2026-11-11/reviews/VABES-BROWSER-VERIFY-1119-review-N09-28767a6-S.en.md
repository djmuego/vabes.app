# VABES-BROWSER-VERIFY-1119 (N09) — short-form review of 28767a6 (Lane-S)

Head `28767a6fa5496c897eebad29d1044218a7f0550f`, base `5f97c9c…`, rework of my NO-GO at `c44bb89` (`VABES-BROWSER-VERIFY-1119-review-N09-c44bb89-S.en.md`). `git diff c44bb89 HEAD` = one file, `app/lib/annotate-browser-ui.test.mjs` (+313); product source unchanged. Worktree `.worktrees/_review-B`, offline.

| Blocker / scope item | Where | Result |
|---|---|---|
| B1(a) postToFrame posts with exact origin + nonce, nothing before load | annotate-browser-ui.test.mjs "loopback bridge posts only with nonce and exact target origin" (real chats-browser-ui.js in `vm`, fake iframe) | Closed |
| B1(b) element without selector keeps page URL and manual selector | "external note without selector keeps page URL and manual selector line"; source app/chats-browser-ui.js:451 | Closed |
| B1(c) picker survives scrollHeight change | "same-origin picker move survives scrollHeight growth"; source app/chats-browser-ui.js:319-328 | Closed |

## Tests (own worktree, `git rev-parse HEAD` = 28767a6)
- Focused annotate-browser-ui + annotate-core + monitor-annotate-static: 16/16.
- App suite (machine slot): 1575 tests / 1571 pass / 0 fail / 4 skip = 0 net-new vs the empty control.

## Mutations (reverted, tree clean)
| # | Mutation | Result |
|---|---|---|
| M1 | `framePostTarget` uses undefined `frame` | test 5 fails — CAUGHT |
| M2 | no-selector branch back to `return ''` | test 6 fails — CAUGHT |
| M3 | `baselineScroll` back to `const` | test 7 fails — CAUGHT |

All three previously surviving mutations now fail. The tests run the shipped `chats-browser-ui.js` and `annotate-core.js`, not source greps.

Owner-present: real-browser check of navigation, pick and note.

VERDICT: GO — B1 closed, M1-M3 caught, suite 0 net-new.
