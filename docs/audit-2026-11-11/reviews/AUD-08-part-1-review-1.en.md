# AUD-08 part 1 — review 1 (Cursor-C)

**Branch:** `cursor/AUD-08`  
**Base:** `c256383e295113b6a5f86ca2c055bd56c14e1866`  
**Head:** `6e7958fef5da998c684a7c0e13677a0bd17a3689`  
**Verdict:** GO (part 1 scope only; part 2 items deferred per ruling 59)

## File scope

`git diff --name-status c256383..6e7958f`: four new files only — `app/chats-conv-client.js`, `app/lib/chat-markdown.mjs`, `app/lib/chat-markdown.test.mjs`, `app/lib/chats-conv-client.test.mjs`. No `app/index.html`, no `app/monitor.mjs`, no coordination files.

## Scope table (part 1 per ruling 59)

| Item | Status | Evidence |
|------|--------|----------|
| 1 Client module (`chats-conv-client.js`: send, cancel, history, subscribe, store, SSE parse) | Done (foundation) | `app/chats-conv-client.js` L1–230 — `createChatsConvClient`, store, `parseSseMessages`, subscribe with backoff |
| 2 Incremental rendering / template export | Deferred part 2 | Not in diff |
| 3 Streaming view UI | Deferred part 2 | Not in diff |
| 4 `renderChatMarkdown` + hostile input | Done | `app/lib/chat-markdown.mjs` L84–170 escape-first; `chat-markdown.test.mjs` L5–50 |
| 5–10 Page integration, legacy path, voice | Deferred part 2 | Not in diff |

## Security / quality notes

- Markdown: escape before inline transforms; links via `safeHttpUrl` (http/https only, no credentials). Tests assert no `<script>`, no `javascript:` hrefs.
- Client: no production wiring; `chat.serviceV2` unchanged (no server/static route in this slice).
- Tests: `fakeFetch` only in `chats-conv-client.test.mjs` L31–52; no real network.

## Tests (_review-C detached `6e7958f`, Node 24)

| Run | Result |
|-----|--------|
| Focused `chat-markdown.test.mjs` + `chats-conv-client.test.mjs` | 8/8 pass |
| Whole suite `cd app; node --test --test-reporter=tap` | 1459 pass / 0 fail / 4 skip (1463 tests) |
| vs `probe-app-0118-fail.txt` | 0 net-new (+8 tests vs base 1455 pass) |

## Follow-ups (part 2, not blockers)

- Explicit hostile fixture for nested markers (`**` inside `*` etc.) if not covered by part 2 tests.
- Serve `chats-conv-client.js` from monitor and wire page (scope 1 remainder).