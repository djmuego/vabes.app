# VABES-BROWSER-VERIFY-1119 (N09) — short-form review of `dfd4890` (Lane-C)

Head `dfd489049e951fc940751704709160dbff35a49d`, base `5f97c9c01271607285f67fd26a45d0251ef41116`. Rework of Lane-C NO-GO at `e38bff6454fccd974408b609060dd0027abd4fd1` (B1: no regression for interval-driven same-origin SPA navigation). Review worktree: `.worktrees/_review-C`.

`git range-diff` keeps the earlier three commits unchanged; `dfd4890` adds only the polling fixture and regression in `app/lib/annotate-browser-ui.test.mjs`. The full base-to-head diff is limited to `app/chats-browser-ui.js` and that test file. `git diff --check` is clean; the review worktree is clean after checks.

| Scope item | Evidence | Result |
|---|---|---|
| Exact-origin bridge and nonce; external note keeps its page URL and manual selector; picker survives scroll-height growth | Prior independent GO at `28767a6` (`VABES-BROWSER-VERIFY-1119-review-N09-28767a6-S.en.md`); the three earlier commits are unchanged in the range-diff | Closed |
| Honest state when the current frame URL is unreadable | `app/chats-browser-ui.js:126-158,196-221` retains the last-known `tab.url`, marks the current URL unknown, disables reload and removes the external link. `app/lib/annotate-browser-ui.test.mjs:374-401` verifies the unknown label/status and disabled reload | Closed |
| Same-origin SPA navigation without a frame load (prior B1) | `app/lib/annotate-browser-ui.test.mjs:218-250,424-447` captures and invokes the registered interval callback, then verifies the address, persisted URL and Back state. A targeted mutation that removed `observeFrame(activeTab)` from the callback failed this test (1 test, 1 failure); the mutation was reverted | Closed |
| Capture and shared-page ownership | Base-to-head name-status contains only the browser UI module and its local test; no capture transport, attachments, or `app/index.html` changes | Closed |

## Tests

- Node 24 focused set (`annotate-browser-ui`, `annotate-core`, `monitor-annotate-static`, `chats-browser-sandbox`): 20 tests, 20 pass, 0 fail, 0 skip.
- Node 24 app suite in the machine slot at the reviewed head: 1578 tests, 1574 pass, 0 fail, 4 skip. The base control file `probe-app-2200-fail.txt` is empty (0 bytes); 0 net-new failing names. Slot released.
- Mutation result above; source restored and worktree clean.

Owner-present real-browser navigation, pick and note acceptance remains deferred as recorded on BOARD. No apply or runtime action.

VERDICT: GO — B1 is covered by an executable SPA-poll regression and all prior reviewed slices remain unchanged.
