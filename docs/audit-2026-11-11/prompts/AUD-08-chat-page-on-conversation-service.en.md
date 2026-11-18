# AUD-08 — Chat page on the conversation service

Priority: P1 · Block 1 · Findings: C-01, C-04, C-06, C-07 (basic part) · Depends on: AUD-06, AUD-07 · Global rules: `00-README.en.md`

## Context

The chat page keeps history in localStorage, sends the architect request from the tab and re-renders the whole chat page on every change (measured 63–119 ms, 9.5 thousand DOM nodes, all 211 messages). The server-side conversation service (AUD-06) and streaming adapters (AUD-07) exist behind the setting `chat.serviceV2`. The page markup for chats is generated from `app/lib/chats-hub.mjs` by `tools/build-chats-hub.mjs`; behaviour lives in the main inline script of `app/index.html`.

## Goal

With `chat.serviceV2` on, the chat page is a thin view of the server conversation: nothing is lost on chat switch or reload, several chats answer at once, and adding a message does not re-render the list.

## Scope

1. **Client module** `app/chats-conv-client.js`, served like the other `/chat-workspace/*.js` files (external file, not inline). It provides: `send`, `cancel`, `history` (paged), `subscribe` (reads `/api/conv/events` with `fetch` and a stream reader, sends the token header, reconnects with back-off from the last `seq`), and a small store of per-conversation state (`busy`, `phase`, `lastSeq`, `unread`).
2. **Rendering.** Export from `chats-hub.mjs` the single-message template used by the full render, and use it for incremental rendering: append one node for a new message, update one node while a reply streams, never rebuild the list. Show the latest 50 messages; load older pages when the list is scrolled to the top, keeping the scroll position. Existing message actions (like, dislike, listen, copy) and the reading-size setting keep working because the same template is used.
3. **Streaming view.** While a job runs, the pending assistant row shows the phase label and elapsed seconds, then the text as it arrives (apply at most 10 updates per second). Auto-scroll only when the owner is already at the bottom.
4. **Text formatting.** New pure function `renderChatMarkdown(text)` in `app/lib/chat-markdown.mjs` (also bundled for the page): escape first, then apply a fixed subset — paragraphs and line breaks, fenced code blocks with a copy button, inline code, bold, italic, headings as bold lines, bulleted and numbered lists, simple pipe tables, links restricted to `http:` and `https:` with `rel="noopener noreferrer"` and `target="_blank"`. Raw HTML from a message is never inserted.
5. **Send path.** With the switch on, `submitProjectPlanningMessage` calls `send` with a `clientId` and returns at once; the compose box is cleared only after the server acknowledges the message, otherwise the text stays with an inline error. Remove the use of `PLANNING_BUSY` on this path: busy state is per conversation. The sidebar shows a busy dot and an unread mark per chat.
6. **Failures.** `job.failed` and `job.interrupted` render as an error row with the cause, the reset time when present, and two buttons: «Повторить» and «Сменить провайдера». Full visual design is AUD-22; here a plain bordered row is enough.
7. **Drafts and preferences** stay in localStorage (draft text per conversation, UI preferences). History does not.
8. **First open of an existing chat** triggers the legacy import on the server (AUD-06) and then shows the imported history. The legacy localStorage data is left untouched.
9. **Voice and other hooks.** Call the same existing functions the legacy path calls when a user message is accepted and when a final reply arrives (voice turn capture and speaking, owl pulse, forwarded-command refresh). Do not edit voice-live files.
10. **Legacy path unchanged** when the switch is off.

## Out of scope

Removal of legacy stores and code; header redesign, error-card design and message styling (AUD-22); "open in…" menu (AUD-09); council UI (AUD-10).

## Mode

IMPLEMENT in a worktree. Enable the switch only in an owner-present session, first on the orchestrator chat.

## Files

`app/chats-conv-client.js` (new), `app/lib/chat-markdown.mjs` (new) and its page bundle, `app/lib/chats-hub.mjs` plus regenerated embed, the chat functions in the main inline script of `app/index.html`, `app/monitor.mjs` (serve the new static file), tests.

## Tests

- `renderChatMarkdown`: fixtures for each construct; hostile input (`<script>`, `<img onerror>`, `javascript:` links, unclosed fences, nested markers) produces no executable markup; output is stable for partial text during streaming.
- Client store: events applied in order; duplicate and out-of-order `seq` ignored; reconnect resumes from `lastSeq`.
- Template export: full render and incremental render produce identical markup for the same message.
- Pure helpers for paging and scroll anchoring.
- `index-main-script-parse` and the chats-hub embed parity test pass.

## Acceptance (PASS), owner-present with the switch on

1. Send a question, switch to another chat, return: the answer is there. No toast about a changed chat.
2. Send a question, reload the page during the answer: the stream continues after reload.
3. Two chats (two projects) answer at the same time.
4. On a conversation of 500 imported messages: the DOM holds about 50 message rows; appending one message takes under 16 ms (performance mark around the append); scrolling up loads older messages without a jump.
5. A reply with a list, a table and a code block is displayed formatted; the code block copies correctly.
6. With the switch off, the chat behaves exactly as before.

## Stop conditions

A change would require editing voice-live (W89) or `CHAT-CYCLE-CHILD-*` files; `index.html` or `chats-hub.mjs` is under another claim.
