# Library presentation — shared-page handoff (2026-11-19)

Standalone candidate for review only. The shared `app/index.html`, catalog, routes, approval controls and monitor are excluded. Coordinate with the page owner and recheck claims before integration; do not apply this handoff mechanically to a diverged page.

## Exact mount boundary

In the library script containing `LIBRARY_UI`, `renderLibraryChrome`, `filterLibraryCards`, `renderLibraryCatalogCards` and `renderKnowledgeLibraryPage`:

1. Define `let libraryPresentation = null, libraryMatches = () => true;` adjacent to `LIBRARY_UI`. At the existing library bootstrap, dynamically import `./lib/library-presentation.mjs`. Once loaded, insert a single `<style>` whose `textContent` is `libraryPresentationCss`, set `libraryMatches = m.matchesLibraryQuery`, and call:

```js
libraryPresentation = m.mountLibraryPresentation({
  root: document.getElementById('s-stack-library'),
  lang: () => LANG,
  onQuery: () => renderLibraryCatalogCards(LIBRARY_UI.catalog),
});
renderLibraryChrome();
renderLibraryCatalogCards(LIBRARY_UI.catalog);
```

Mount only once; use a stable style ID to prevent duplicate injection. A failed import must leave the existing page intact. Existing module URLs must be served by the same static route as the professions module.

2. At the end of `renderLibraryChrome`, **after** `VabesLibraryProfessionsStub?.onChrome?.()`, invoke `libraryPresentation?.sync()`. The stub regenerates its navigation; reversing that order leaves professions in the primary tablist. When the existing professions dynamic import resolves, invoke `renderLibraryChrome()` once after registration so the secondary entry is available even if that import resolves after initial rendering. Do not change the stub's panel, click handler, data or feature flag.

3. In `filterLibraryCards`, retain the existing tab and chip filters and, before `return list`, append `list = list.filter(c => libraryMatches(c, libraryPresentation?.query || ''));`. This filters only the server's already authorized response and never changes its audience, approval gate, routes, or data. Search is scoped to the selected tab and chip. Distinguish a query with zero matches from a genuinely empty catalog in `renderLibraryCatalogCards`; keep `role="status"`.

4. Current `loadLibraryCatalog` catches errors as `[]`, conflating failure with an empty catalog. The owner should show loading before the existing request, distinguish error from success/empty after it, and protect against stale request completion when switching language/tab. Preserve the API, headers, auth and data. This status wiring is **not implemented by the standalone adapter**, and must be reviewed with the real page.

5. The existing profession navigation and card renderers must remain functional. The adapter moves only the regenerated professions button outside the primary tablist; it preserves the existing delegated `data-library-tab` activation and makes the primary tabs reachable while the profession panel is active. Preserve focus across any other page-owner rerenders and check ArrowLeft/ArrowRight/Home/End, Tab, Enter and Space in the integrated page.

## Assets and draft

- `app/assets/library-ux-1119/empty-library.webp` is decorative empty-state artwork; `cover-guides.webp` and `cover-practice.webp` are optional decorative card covers. Use empty `alt`, intrinsic dimensions and lazy loading; do not imply that a cover confers approval. None is inserted into real catalog data by this branch.
- `category-icons.svg` contains `guide`, `practice` and `collection` symbols, using `currentColor`; a text label must accompany each icon. Confirm the existing static asset route before use.
- `plans/library-draft-links-1119.ru.md` is a human review queue, not valid published catalog data. Official source purpose was checked, but pinned bytes, hashes, license terms, child-safety and audit remain unknown. MDN links to partner material. Neither draft may be promoted without the full existing contract and owner decision.
- The three raster assets were created with built-in ImageGen. Prompts: quiet dark library paper still life; respectively folded pages and bookmark (empty state), an open paper guide and bookmark, and folded paper with overlapping tabs (practice). Charcoal/sand, no text or logos. Converted locally to 640×360 WebP; each is under 4 KiB. Icons are original SVG paths matching the existing 1.6px outline vocabulary.

## Evidence and remaining integration gate

`node --test app/lib/library-presentation.test.mjs app/lib/library-professions-stub.test.mjs`: 5/5 passed. `node tools/library-presentation-fixture.mjs`: Edge, localhost-only, 1440×900 and 1024×900; search, no-match state, primary arrow/Home selection and focus, secondary Enter and focus, actual professions module detail/back/wizard, return to search, no horizontal overflow or page errors passed. Four screenshots in `docs/screenshots/library-ux-1119/` show labelled draft examples, not the actual live page. The test uses real standalone professions and presentation modules but a synthetic shell and synthetic catalog, so it does not prove shared-page routes, fetch states, proposal/admin permissions or runtime CSS compatibility.

Before integration acceptance: run the same keyboard and visual checks against an isolated current-page snapshot, including delayed/failed catalog fetch and actual approved and empty responses, proposal flow, existing permissions, narrow viewport and focus on language changes. Verify source link behavior separately using approved local fixtures, not external browser targets. Do not deploy, restart or modify product data as part of this handoff.
