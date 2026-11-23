# LIBRARY-BROWSER-MODULE-1120 — isolated route candidate

Base: `codex/library-ux-1119` `efe086f446f28fc94db6c1395055478d3f005953`; the route helper in that base and the primary read-only source both had Git blob `0ee61760d5fa2897f227a77a25dd556729abafe6` before this change. The primary `dashboard-browser-modules.test.mjs` was untracked and copied byte-for-byte as the test baseline; its existing tests were preserved. Candidate adds only `/lib/library-presentation.mjs` to the existing explicit map, pointing to `app/lib/library-presentation.mjs`. The candidate depends on that module from earlier library revision `8a4bacad6f2e0033db682662b3b0f65d82d88ef2`; merging the route alone without its module yields the existing 404 behavior.

## Monitor dispatch (this head only)

This head modifies `app/monitor.mjs` in the candidate worktree only: import at line 12 and `if (serveDashboardBrowserModule(req, res, here)) return;` at line 1125, after `audioGallery.handle` and before `handleHubRoute`. The live primary folder is not changed by this branch; read-only inspection of primary `app/monitor.mjs` still shows the helper import present without a dispatch callsite (unused import until apply).

`app/lib/dashboard-browser-modules.test.mjs` pins that import, callsite line number and order in `monitor.mjs` source text. That pin is not a real HTTP request through the running monitor (importing `monitor.mjs` starts a server).

## Focused verification

`node --test app/lib/dashboard-browser-modules.test.mjs app/lib/library-presentation.test.mjs app/lib/library-professions-stub.test.mjs`: 11/11 passed. Route checks verify GET including a query string, exact actual module bytes, JavaScript content type, no-store, 405 for POST and HEAD (existing policy), and refusal of unlisted, nearby, traversal and encoded path variants. Dispatch pin checks verify the import and callsite placement. Existing route tests are retained.

The three candidate WebP files were each read and checked for RIFF/WEBP signatures. A loopback fixture passed `/assets/library-ux-1119/{empty-library,cover-guides,cover-practice}.webp` through the existing audio-gallery, candidate module and Hub handlers then a 404 fallback; all returned 404. This is fixture evidence for these handlers, not a request to the live monitor and not an end-to-end proof of all monitor routes. Read-only inspection of primary `app/monitor.mjs` (not this candidate head) still shows the module handler registered with unmatched requests falling through to 404; there is no general `/assets/` handler in that dispatch. An explicitly scoped static asset route with correct `image/webp` content type remains for the asset/monitor owner; do not expose arbitrary filesystem paths. The icon SVG route was not part of the three-WebP fixture and must also be checked before use.

## Integration boundaries

This candidate makes the adapter module available only after the candidate module, route helper and monitor dispatch callsite are included in the same app installation. It does not mount the adapter UI, serve the artwork, modify `app/index.html`, change catalog admission, alter permissions/data, or correct loading/error behavior. N10 remains held for catalog mapping, page state/focus integration, static asset routes and independent review. The existing `/lib/` allowlist remains exact; no prefix or wildcard route was added. No live server, restart, provider, cycle or deployment was used.