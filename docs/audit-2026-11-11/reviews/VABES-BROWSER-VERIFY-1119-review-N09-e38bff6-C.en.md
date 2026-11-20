# VABES-BROWSER-VERIFY-1119 (N09) — review of `e38bff6` (Lane-C)

Branch `cursor/VABES-BROWSER-VERIFY-1119`, head `e38bff6454fccd974408b609060dd0027abd4fd1`, base `5f97c9c01271607285f67fd26a45d0251ef41116`.

The range-diff against the prior GO at `28767a6` shows commits `c44bb89` and `28767a6` unchanged; `e38bff6` is the only new commit. The diff stays within `app/chats-browser-ui.js` and `app/lib/annotate-browser-ui.test.mjs`; capture transport and shared HTML are untouched.

| Scope item | Evidence | Result |
|---|---|---|
| Close the annotation bridge with exact origin and nonce | Prior GO review `VABES-BROWSER-VERIFY-1119-review-N09-28767a6-S.en.md`; range-diff confirms no change | Closed |
| Preserve URL and manual selector for external notes | Prior GO review above; current diff preserves its tested source | Closed |
| Keep the picker working when page height changes | Prior GO review above; current diff preserves its tested source | Closed |
| Address/reload use only readable browser navigation state and make unreadable state clear | `app/chats-browser-ui.js:136-159,196-240,327-348,477-485`; unknown state is labelled and reload is disabled. Tests cover an unreadable location and a same-origin `load` (`app/lib/annotate-browser-ui.test.mjs:367-418`) | Partial: the claimed SPA address/history update is driven by the 250 ms interval at `app/chats-browser-ui.js:237-240`, but the test fixture replaces `setInterval` with a no-op at `app/lib/annotate-browser-ui.test.mjs:225`; no test invokes the polling callback or verifies a same-origin SPA URL change without a frame load. |
| Preserve attachment/capture ownership | `git diff --name-status base..head`: only the two browser UI files above | Closed |

## Blocker

**B1 — Add an executable regression for the interval-driven SPA navigation path.** Make the fixture capture and invoke the registered interval callback, change the readable same-origin frame URL without firing `load`, and assert the address and persisted/history state update. Keep the unreadable-location assertion showing the last-known address, explicit unknown status, and disabled reload. The current “same-origin frame load updates address” test does not exercise the new polling path.

## Tests

- Node 24 focused set (`annotate-browser-ui`, `annotate-core`, `monitor-annotate-static`, `chats-browser-sandbox`): 19 tests, 19 pass, 0 fail, 0 skip.
- Node 24 app suite in the machine slot: 1577 tests, 1573 pass, 0 fail, 4 skip. The base control list `probe-app-2200-fail.txt` is empty; 0 net-new failing names. Slot released; review worktree clean.

VERDICT: NO-GO — B1 is the missing regression for the new SPA polling behavior; other reviewed slices remain closed.
