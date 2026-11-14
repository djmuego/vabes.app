# ANNOTATE-ELEMENT-1 — «Аннотировать» in the Vabes browser: point at an element, say what to fix, send to the architect (W199)

Vabes architect, 2026-11-14. Owner's wish of 2026-11-14 (with a screenshot of the Cursor button "Annotate — Point at anything and tell the agent what to fix", Ctrl+Shift+D): the same function in the browser section of Vabes; today's variant «какой-то скриншот» is not what is wanted; it must be easy to hand the remark to the main architect. Scope set by the owner: internal pages and local development only; external sites are not needed; the owner's own domain possibly later. Global rules for the executor: `docs/audit-2026-11-11/prompts/00-README.en.md`.

## What exists today (checked on the live code)

- `app/chats-browser-ui.js` has an element picker: for a page of the board's own origin the pencil arms a click handler inside the frame, builds a reference (`elementReference`: URL, CSS selector, text, trimmed HTML, `data-source-file` / `data-source-line` when present) and sends a text note to the architect chat through `sendNote`. For any other origin it only offers a note attached to the address.
- Since 2026-11-10 the capture feature owns that button: `app/chat-capture-workspace.js` sets `data-capture-ready="1"` and renames it to «Снимок»; a click opens the browser's tab picker (`getDisplayMedia`), the owner draws a rectangle and a PNG goes to the chat. The picker handler in `chats-browser-ui.js` returns early when `captureReady` is set, so the element picker is unreachable. Image transport exists for Codex only.
- A frame with another origin gets `sandbox="allow-scripts allow-forms allow-popups"`, so a local development server (`http://localhost:<port>`) runs without its own origin and the board cannot read its DOM.

## Goal

In the browser section the owner presses «Аннотировать» (or Ctrl+Shift+D), points at an element of the page, types what to fix and sends it. The architect receives the remark together with an exact description of the element. It works for pages of the board and for local development servers.

## Scope

1. **Two buttons instead of one.** «Аннотировать» (`data-chats-browser-pick`) is the element picker again and is the primary button, with the tooltip «Покажите на элемент и напишите, что исправить · Ctrl+Shift+D». The capture keeps working on its own new button «Снимок» (`data-chats-browser-capture`): `chat-capture-workspace.js` binds to that one and stops marking the pick button. Nothing of the capture logic changes.
2. **Picker behaviour.** While armed: the element under the pointer is outlined by an overlay box with a small label (tag, class, width × height) that follows the pointer without changing the page layout; a click selects; Escape or a second press of the button cancels; scrolling keeps working. After the click the element stays outlined and the note form opens with the caret in the text field. Enter sends, Shift+Enter makes a new line. «Ещё элемент» lets the owner add up to five elements to one remark before sending.
3. **What the architect receives** (one text message, existing masking applies): page URL; CSS selector; visible text (200 characters); trimmed outer HTML (1000 characters); box (`x, y, width, height`, viewport size, device pixel ratio); the computed style that matters for a fix (`display`, `position`, `font-size`, `font-weight`, `line-height`, `color`, `background-color`, `padding`, `margin`, `border-radius`, `gap`); source file and line when the page provides them (`data-source-file` / `data-source-line`, React development `_debugSource`, Vue `__file`) — never guessed, written as "unknown" when absent; then the owner's remark. Several elements are numbered.
4. **Destination.** A chip «Кому» in the note form: the architect of the open chat (default) or «Главный архитектор Vabes». The choice is remembered per browser tab of the panel. Sending uses the existing chat path (`sendNote`); no second message channel.
5. **Hotkey.** Ctrl+Shift+D arms and disarms the picker when the browser view of the workspace is visible. If Edge or Chrome does not let the page take this combination, use Alt+Shift+A, show the working one in the tooltip and say so in the report.
6. **Local development servers — the bridge script.** New file `app/annotate-bridge.js`, served by the board at `/annotate-bridge.js` (add it to the fixed list of static files; `content-type: text/javascript`, no token inside). A project includes it in development only, with one line: `<script src="http://127.0.0.1:7090/annotate-bridge.js"></script>`. Inside the page the script does nothing until a message arrives from its parent window whose `origin` is `http://127.0.0.1:<board port>` or `http://localhost:<board port>`. Protocol over `postMessage`: `vabes-annotate:hello` (handshake with a random session nonce from the board), `:start`, `:stop`, `:picked` (the reference of item 3), `:cancel`, `:hotkey`. The board accepts messages only when `event.source` is the window of the active frame and the nonce matches; the page-side origin is not trusted as a string because a sandboxed frame reports `null`. The bridge implements the same hover box and click capture inside the page and sends back data only, never code. It reads nothing but the element the owner clicked.
7. **Sandbox for loopback origins.** For a frame whose host is `localhost`, `127.0.0.1` or `[::1]` on a port other than the board's, use `sandbox="allow-scripts allow-forms allow-popups allow-same-origin allow-modals"` so that a development server works normally (storage, cookies, hot reload). The board's own origin and every other origin keep today's rules.
8. **Honest states.** A local page without the bridge: the status line says «Чтобы показывать элементы на этой странице, добавьте в проект одну строку» and shows the line with a copy button; the note to the address stays available. An external site: note to the address only, as today.
9. **The owner's domain later.** No work now. The bridge already ignores every parent that is not the local board, so a test build may include it without effect elsewhere. Record this in the report as the path for a later slice.

## Out of scope

External sites; a proxy that injects the script; automatic pictures of the element; changes to the capture feature other than its button; image transport for Claude or Cursor; edits of the page from the board (the board only reads the clicked element).

## Files

`app/chats-browser-ui.js`; `app/annotate-bridge.js` (new) and a shared pure module for the reference and the protocol with tests; `app/chat-capture-workspace.js` (button binding only); the toolbar markup of the browser panel and its styles in `app/index.html` — by exact replacement in the embedded block and the same change in its source module, no bundle rebuild; `app/monitor.mjs` — one entry in the static file list. Tests beside the modules.

This task shares `app/index.html` and `app/monitor.mjs` with AUD-05, AUD-03 and AUD-04B. Start it from a baseline that already contains what is applied, and let the integrator merge.

## Tests

- Reference builder: selector uniqueness, text and HTML limits, style list, "unknown" source when no hint exists, source from `data-source-file`, React and Vue fixtures.
- Protocol: a message from a window that is not the active frame is ignored; a wrong nonce is ignored; `:picked` with a valid nonce opens the note form; the bridge ignores a parent whose origin is not the local board.
- Picker: hover box follows the pointer and adds no layout shift (the page's `scrollHeight` is unchanged); Escape cancels; up to five elements; Enter sends once.
- Buttons: the pick button is never marked `captureReady`; the capture button still opens its composer (mocked media API).
- Sandbox attribute per origin kind: board origin, loopback with another port, external.
- Hotkey toggles only while the browser view is visible.

## Acceptance (PASS), owner-present

Open a page of the board in the Vabes browser, press Ctrl+Shift+D, point at a button: the box follows the pointer; click, type «сделай кнопку шире», Enter — the architect chat receives one message with the selector, the size and the remark, and answers about that element. Open a local project with the bridge line: the same works. Open a local project without the line: the hint with the line to copy is shown. «Снимок» still works on its own button.

## Stop conditions

The bridge would need access beyond the clicked element; the hotkey cannot be taken and no alternative works; the toolbar markup cannot be changed without rebuilding a bundle.
