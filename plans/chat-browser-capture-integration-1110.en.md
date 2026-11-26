# CHAT-BROWSER-CAPTURE-1110 — integrated source

Date: 2026-11-10. Follow-up: CHAT-BROWSER-CAPTURE-WIRE-1110.

Status: canonical source wiring complete; 48 focused Node tests, 10 isolated browser scenarios and full Chats browser acceptance passed on synthetic data. The running monitor was not restarted. Live provider/browser permission acceptance remains separate; no owner screen, microphone, provider job, cycle or deployment was used.

## User path

In Chats → Browser, the pencil is labelled «Снимок». A direct click opens the browser tab picker. One decoded frame from a verified browser tab is frozen; all capture tracks stop before editing. The owner selects a rectangle, optionally adds marks/comment, and sends one actual PNG message to the pinned project, named chat and architect thread. A blank comment is valid. Screen/window/missing surface fails closed. External tab URL/DOM/file/line are neither read nor guessed.

The crop survives Chats rerender. Changed project/chat/connection requires explicit reselect. Unsupported capability retains the crop. The composer never controls voice tracks or automatic speech.

## Applied wiring

- `app/chat-capture-{core,ui,message,workspace}.js`: capture, composer, authenticated image bubble and workspace bridge.
- `app/lib/chat-image-{png,contract,authorizer,store,executor,api,connection}.mjs`: validation, scope, receipts, actual Codex image transport and installed capability evidence.
- `app/lib/monitor-chat-image-runtime.mjs`: exact API/static routes, trusted project/chat lookup, persisted selection and retention lifecycle.
- `app/monitor.mjs`: narrow runtime import/init/route wiring; existing account/chat/voice routes preserved.
- `app/index.html`: deferred assets, installChatsCapture bridge, image-aware history filter; generated Chats history embed refreshed by the existing builder.
- `app/chats-browser-ui.js`: capture-owned pencil bypasses the old DOM annotation handler; navigation and tabs unchanged.
- `app/lib/chats-history-store.mjs`: blank-comment image counts as a meaningful conversation when archiving.
- `tools/prepare-chat-capture-integration.mjs`: idempotent candidate transformer with unique-anchor checks.
- `app/lib/monitor-chat-image-runtime.test.mjs`: selection/restart/scope/auth/capability/history/integration regressions.

Shared index/footer/sensor owners released their claims before integration. Only capture/history hunks were applied. Backups, hashes, synthetic screenshots, browser runners and results: `.tmp/chat-browser-capture-wire-1110/`. Earlier isolated evidence remains in `.tmp/chat-browser-capture-1110/`.

## Trusted selection

The browser first mirrors the existing named chat through the existing planning backup path. Authenticated POST `/api/chat-image/selection` accepts project/thread/chat UUID and requested existing channel. It resolves the registry and exact saved active chat, binds architect identity to the stable architect thread, and persists a server-owned selection in `.dispatch/chats/image-connections/`. Human-readable labels come from the existing chat header.

Model, executable, billing, authentication requirement, capability flags and revision never come from the client. Codex evidence uses bounded noncredential config.toml root settings, a recent models_cache.json with explicit image modality, the existing CLI path probe, native exec --help and read-only login status. These reads are fake in tests. Missing/unknown/custom-provider/API-auth/stale evidence blocks image delivery. No login/logout or forced-auth policy occurs. Evidence caches for 30 seconds; the workspace refreshes selection while idle once a minute. Dispatch rechecks the pinned revision/gate and ChatGPT authentication.

An explicit channel remains that channel. Existing planning auto defaults remain (meta architect → Codex, other thread → Cursor); unsupported routes never fall back to supported or paid routes. Only the selected Codex subscription image transport is implemented. Cursor/Claude/other image support is not claimed.

## Storage and history

PNG limits: 4 MiB, 4096 pixels per side, 8 million decoded pixels. Only cropped validated static PNG is stored; original frame and browser object URLs are disposed. PNG metadata is stripped. Comment/context/reply use the existing secret masker.

Stable UUID, immutable payload fingerprint and atomic disk reservation prevent duplicate executor dispatch across retries/instances/restarts. Unknown delivery stays unknown. Status 404 permits only identical frozen ID/body retry. Route changes invalidate new sends without hiding the same named chat's image history.

The workspace merges image/reply IDs into existing history once, retaining previous text and feedback. PNG content requires authentication; no token URL/base64 history. Delivery/expiry states remain visible. Local storage failure leaves the authoritative server ledger intact with a visible explanation. Blank-comment images survive starting a new chat.

Image bytes expire after 30 days or beyond 200 per named chat. Deduplication receipts remain. Cleanup runs on send/history and monitor startup/hourly maintenance against existing registry-owned image storage. It creates no automation or provider work.

## Verification

```powershell
node --test app/lib/chat-capture-core.test.mjs app/lib/chat-image-stack.test.mjs app/lib/monitor-chat-image-runtime.test.mjs app/lib/chats-history-store.test.mjs app/lib/chats-call-playback-index.test.mjs app/lib/index-main-script-parse.test.mjs
node .tmp/chat-browser-capture-wire-1110/verify-capture-browser.cjs D:/project/vabes.app
node .tmp/chat-browser-capture-wire-1110/verify-capture-workspace.cjs D:/project/vabes.app
```

The full page harness serves actual current HTML/capture/browser source, uses real image runtime/planning mirror on temporary fixtures, supplies a synthetic canvas stream and a fake executor receiving PNG bytes. It verifies direct pencil capture, track shutdown, crop survival across full rerender, one image bubble with empty comment, unchanged fake voice state, history after runtime recreation/browser reload, and bounded explicit reconnect. No page errors remain.

The integrated check caught the generic data-send collision with the dashboard answer delegate. Capture now uses data-capture-send with a regression assertion.

Source integration and local fixture acceptance are DONE. Activating the new routes/assets in the running process requires a separately authorized monitor reload; runtime application and live owner/provider acceptance are not claimed.

References: [MDN getDisplayMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia), [Codex CLI](https://learn.chatgpt.com/docs/cli/reference), [authentication](https://learn.chatgpt.com/docs/auth), installed CLI help.

