# VABES-BROWSER-VERIFY-1119 (N09) — review of c44bb89 (Lane-S)

Head `c44bb89899631b6e548f6ef682eb8266dd85d93e`, base `5f97c9c…`, one file: `app/chats-browser-ui.js` (+14/-14). Worktree `.worktrees/_review-B`, offline.

| Scope item | Where | Result |
|---|---|---|
| Bridge scope: `framePostTarget`/`postToFrame` moved into `mount` (they used `frame` and `bridgeNonce`, which live in `mount`) | app/chats-browser-ui.js:52-62 (declared at :29, :46) | Correct; real fix, callers :169, :261, :351 are all inside `mount` |
| External note context: element without selector now carries page URL and the manual selector | app/chats-browser-ui.js:451 | Correct; `manual` (:41) and `label` are in scope |
| Picker `baselineScroll` is reassignable | app/chats-browser-ui.js:319, :328 | Correct; `const` would throw on the first height change |

## Tests (own worktree, head verified by `git rev-parse HEAD`)
- Focused annotate-browser-ui + annotate-core + monitor-annotate-static: 13/13.
- App suite (machine slot): 1572 tests / 1567 pass / 1 fail / 4 skip. The failure `conversation bindings` (lib/conversation/providers/bindings.test.mjs) passes alone 2/2, file untouched = flaky, 0 net-new vs the empty control.

## Mutations (reverted, tree clean)
| # | Mutation | Focused result |
|---|---|---|
| M1 | `framePostTarget` refers to an undefined `frame` | 13/13 pass — SURVIVES |
| M2 | no-selector branch back to `return ''` | 13/13 pass — SURVIVES |
| M3 | `baselineScroll` back to `const` | 13/13 pass — SURVIVES |

The commit changes no test file; `annotate-browser-ui.test.mjs` only greps source strings (wildcard postMessage, hotkeys, loading order). None of the three behavior changes is guarded.

## Blocker (test-only)
B1. Add a behavior test for the three changes, e.g. in `app/lib/annotate-browser-ui.test.mjs`, with a jsdom-free fixture or an extracted pure helper: (a) `postToFrame('hello')` posts with the exact origin and nonce and does nothing without a nonce; (b) an element with an empty selector produces a block containing `Page:`/`Страница:` and the manual selector; (c) the picker `move` handler survives a `scrollHeight` change. Each of M1-M3 must then fail.

VERDICT: NO-GO — source change correct, but all three behavior changes are unguarded (M1-M3 survive); add B1. Owner-present: real browser check of navigation, pick and note.
