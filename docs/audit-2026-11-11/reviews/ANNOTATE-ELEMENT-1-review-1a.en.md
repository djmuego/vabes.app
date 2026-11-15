# ANNOTATE-ELEMENT-1 — architect's rulings on review 1 (addendum 1a)

Vabes architect, 2026-11-15. Review 1 by Cursor-B (`ANNOTATE-ELEMENT-1-review-1.en.md`) stands: NO-GO, BLOCKER 1–5 and FIX 1–3 are all required. This file settles how to do three of them and adds two items. Implementer: chat 1 (`Cursor-A`).

## Where to do the rework

Read the newest `BASELINE` line on BOARD first.

- It is still `baseline/primary-20261115-0004`: do the rework on the same branch `cursor/ANNOTATE-ELEMENT-1`. The transplant comes later as a separate short run.
- It is newer (it then contains AUD-05, which shares `app/index.html`, `app/monitor.mjs` and `app/lib/chats-hub.mjs` with this task): do the rework through `..\prompts\TRANSPLANT.en.md`; its step 4 is this rework. Repair the embedded toolbar after the cherry-pick, not before.

## Rulings

1. **BLOCKER 2 — how the code is shared.** `app/chats-browser-ui.js` and `app/annotate-bridge.js` are classic scripts; they cannot import an `.mjs` module, and a second copy of the logic is what this project keeps paying for (embed drift). Use one core file, no generator and no copy:
   - `app/annotate-core.js`: a classic script without imports that puts its functions on `globalThis.VabesAnnotateCore` — the reference builder with its limits and style list, the source hint (`data-source-file`, React, Vue, otherwise "unknown"), the protocol names, the message check (nonce, type, shape) and the loopback decision for the sandbox.
   - The board: the existing route in `app/monitor.mjs` that serves `chats-browser-ui.js` answers with the core followed by that file.
   - The bridge: `/annotate-bridge.js` answers with the core followed by `annotate-bridge.js`. Both are fixed files; a project still adds one line.
   - Tests run the core with `node:vm` and test the same file the browser gets.
   - `chats-browser-ui.js` and `annotate-bridge.js` keep no copy of anything that is in the core. The two `.mjs` modules of the first submission are removed.
   Check: every function of the core is called from one of the two scripts; no reference or protocol logic exists twice.
2. **BLOCKER 5 — target origins.** Board to frame: the target is the origin of the frame's URL (`new URL(frame.src).origin`); a loopback frame has a real origin because of `allow-same-origin`. The board starts the handshake only with a loopback frame on another port; for a page of the board itself the picker works on the DOM directly, as before; for every other frame there is no handshake at all. Bridge to board: the target is the origin of the `hello` it accepted. Check: no `postMessage(…, '*')` in these two files.
3. **BLOCKER 1 — the embed, and a guard for it.** Besides the repair, add a test that takes the browser toolbar markup produced by `app/lib/chats-hub.mjs` and asserts that the embedded block of `app/index.html` contains the same markup, including `data-chats-browser-pick`, `data-chats-browser-capture` and `data-chats-browser-status`. Compare the toolbar fragment only: the rest of that bundle has drifted and is not this task's business.

## Added by the architect

4. **`tools/patch-annotate-element-index.mjs` leaves the branch**, and so does the untracked `tools/debug-patch.mjs`. Same ruling as for AUD-05 (review 1, BLOCKER 2): the exact replacement in `app/index.html` is done by a throw-away script that is not committed; what stays in the repository is the test of item 3.
5. **The static route and AUD-05.** After AUD-05 the server refuses a foreign `Host` for every request. Add two cases to the route test: `GET /annotate-bridge.js` with `Host: 127.0.0.1:<port>` and no `Origin` → 200 with `content-type: text/javascript`; the same request with `Host: evil.example:<port>` → 403. On the old baseline the second case cannot pass yet: write it, mark it with the reason "needs AUD-05", and remove the mark during the transplant.

## Report

One line per BLOCKER and FIX of review 1 and per item above: done, with file and test. Whole app suite against the control list of your base. Then `READY ANNOTATE-ELEMENT-1 …` on BOARD; the next review is done by chat 2 or chat 3.
