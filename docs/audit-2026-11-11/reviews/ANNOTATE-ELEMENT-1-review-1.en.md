# ANNOTATE-ELEMENT-1 review 1 (Cursor-B)

- **Branch:** `cursor/ANNOTATE-ELEMENT-1`
- **Base:** `461b97df63211fe8caa3cc7ba59d222c5df10354` (`baseline/primary-20261114-2153`)
- **Head:** `773a85da49dbb98dc4408fd0eb5471ad07120c71`
- **Plan:** `D:\project\vabes.app\plans\browser-annotate-element-for-cursor.en.md`
- **Verdict:** **NO-GO**

## Scope vs diff

| File | In plan | In diff |
|------|---------|---------|
| `app/chats-browser-ui.js` | yes | M |
| `app/annotate-bridge.js` | yes (new) | A |
| `app/lib/annotate-element-reference.mjs` | yes (shared module) | A |
| `app/lib/annotate-protocol.mjs` | yes | A |
| `app/chat-capture-workspace.js` | yes | M |
| `app/lib/chats-hub.mjs` | yes (index source) | M |
| `app/index.html` | yes (surgical) | M |
| `app/monitor.mjs` | yes | M |
| Tests | yes | A (5 files) |
| `tools/patch-annotate-element-index.mjs` | no | A |

No coordination files in diff. Worktree has untracked `tools/debug-patch.mjs` (not committed).

`app/index.html`: +11 / −7 lines; hunks are browser-toolbar / `syncChatsBrowser` only (no bundle rebuild). **Embedded markup does not match `chats-hub.mjs` (see BLOCKER 1).**

## Scope items (plan § Scope 1–9)

| # | Item | Status | Evidence |
|---|------|--------|----------|
| 1 | Two buttons; capture off pick | **partial / broken in embed** | `app/lib/chats-hub.mjs` ~687–690 correct; `app/index.html` ~22028–22029 corrupted — no `data-chats-browser-capture`, no `data-chats-browser-status`. `chat-capture-workspace.js` targets capture button. |
| 2 | Picker UX (overlay, Escape, 5 elems, Enter) | **partial** | `app/chats-browser-ui.js` implements overlay, `MAX_ELEMENTS`, Enter; **no tests that execute picker code** (only string matches in `annotate-browser-ui.test.mjs`). |
| 3 | Reference payload to architect | **partial** | Logic in `chats-browser-ui.js` / `annotate-bridge.js`; richer `readSourceHint` in `annotate-element-reference.mjs` **not wired** to runtime. |
| 4 | Destination chip + `sendNote` | **done** (source); embed has chip | `chats-hub.mjs` ~695; `index.html` ~22031; `syncChatsBrowser` destination routing in diff. |
| 5 | Hotkey Ctrl+Shift+D + Alt+Shift+A fallback | **done** | `chats-browser-ui.js` ~522–532. |
| 6 | Bridge + static route | **partial** | `annotate-bridge.js`, `monitor.mjs` ~1488–1490 (GET, `text/javascript`, `nosniff`). **postMessage target `*`**; nonce not from `crypto.getRandomValues`. |
| 7 | Loopback sandbox via `URL` | **done** | `chats-browser-ui.js` `iframeSandbox`; tests in `chats-browser-sandbox.test.mjs` + `annotate-protocol.test.mjs`. **Missing deceptive-host URL cases** (see BLOCKER 4). |
| 8 | Honest states + copy line | **done** in JS; embed missing status | `chats-browser-ui.js` `updateStatus`, bridge hint; `chats-hub.mjs` ~692. |
| 9 | Owner domain later | **done** (documented) | Bridge parent gate; no extra code required. |

## Tests

**Focused (Node 24):** 16/16 pass — `annotate-element-reference`, `annotate-protocol`, `annotate-browser-ui`, `chats-browser-sandbox`, `chats-capture-buttons`, `index-main-script-parse`.

**Full app suite (worktree):** 1408 tests, **22 fail**, 1 skip — same count as control `probe-app-2153-fail.txt` (20 baseline + 2 intermittent `owl-flight`). **No new failing test names** vs control.

READY line correctly noted focused-only runs; reviewer re-ran full suite.

## Security checklist (REVIEWER queue)

1. **Foreign-page data as text:** Note summary uses `textContent` in `chats-browser-ui.js`; no `innerHTML` for picked data in board UI. **OK.**
2. **Loopback sandbox via `URL.hostname`:** Production path uses `URL` in `browserUrl` / `iframeSandbox`. **Tests omit** `127.0.0.1.evil.example`, `localhost@evil.example`, fragment tricks — **BLOCKER 4.**
3. **Nonce + `event.source`:** `event.source === frame.contentWindow` and nonce check present. Nonce from `Math.random()` + timestamp — **BLOCKER 3.**
4. **Bridge trust:** Bridge gates parent `origin` with `URL`; replies use `postMessage(..., '*')` — **BLOCKER 5.**
5. **Route `/annotate-bridge.js`:** Static read, correct headers; script tag load (no Origin). **OK.**

## BLOCKER

1. **`app/index.html` embedded browser toolbar is corrupt.** At ~22029: literal ``<button type        <form class="chats-browser-note"`` — truncates capture button markup and drops `data-chats-browser-status`. Runtime uses embedded `renderChatsHubPage`, not `chats-hub.mjs` directly. **Fix:** Re-sync embed from `app/lib/chats-hub.mjs` (exact replacement per plan) using a single-match patch; verify `data-chats-browser-capture` and `data-chats-browser-status` exist in the generated string. **Check:** `grep data-chats-browser-capture app/index.html` shows button markup (not CSS only); manual or DOM smoke opens browser view with both buttons.

2. **Shared modules have no production call sites.** `annotate-element-reference.mjs` and `annotate-protocol.mjs` are imported only from `*.test.mjs`; `chats-browser-ui.js` and `annotate-bridge.js` duplicate logic. Plan requires a shared module **with tests** used by product code. **Fix:** Import/build reference and protocol from shared modules in browser UI (and align bridge handshake with `annotate-protocol.mjs`) OR document a single bundled entry — preference: wire imports. **Check:** `rg "from './annotate-element-reference" app` hits `chats-browser-ui.js` or a server-served bundle that includes it.

3. **Session nonce not from `crypto.getRandomValues`.** `handshakeBridge` uses `Math.random()` (`chats-browser-ui.js` ~205). **Fix:** Generate nonce with `crypto.getRandomValues` (board page); regenerate on each frame load. **Check:** test or grep rejects `Math.random` for `bridgeNonce`.

4. **Missing deceptive loopback URL tests.** `annotate-protocol.test.mjs` / sandbox tests do not assert refusal of `http://127.0.0.1.evil.example/`, `http://localhost@evil.example/`, `http://evil.example/#127.0.0.1:3000`, or external https while keeping board-origin attribute unchanged. **Fix:** Add cases to `iframeSandbox` / `iframeSandboxAttribute` tests. **Check:** tests fail if `isLoopbackHost` uses substring matching.

5. **Bridge `postMessage` target is `*`.** `annotate-bridge.js` ~110 and board→frame posts in `chats-browser-ui.js` use `'*'`. Queue requires board-targeted origin, not wildcard. **Fix:** Board passes target origin to bridge hello; bridge posts back to that origin only. **Check:** no `postMessage(..., '*')` in annotate paths.

## FIX (non-blocker)

1. Replace `annotate-browser-ui.test.mjs` string-only checks with tests that load `chats-browser-ui.js` in vm/jsdom and exercise hover `scrollHeight`, Escape, five elements, single Enter submit (per plan Tests).
2. Remove untracked `tools/debug-patch.mjs` from worktree before next READY; keep only `patch-annotate-element-index.mjs` if still needed, or fold into one idempotent patch with post-write assert for capture button.
3. Report hotkey fallback in READY (Alt+Shift+A) for owner acceptance.

## Apply blockers

Do not apply until BLOCKERs 1–5 are resolved and embed matches source. After fix: re-run focused + full suite vs `probe-app-2153-fail.txt`; owner-present acceptance per plan § Acceptance.