# Library presentation handoff — 2026-11-19

Status: **prototype only; not ready for integration**. The shared `app/index.html` is actively owned, and this branch does not modify it. This handoff describes the precise integration boundary; no route, entitlement, data or provider changes are proposed.

## Proposed hooks in current `app/index.html`

1. Import `mountLibraryPresentation`, `matchesLibraryQuery`, and `libraryPresentationCss` from `./lib/library-presentation.mjs` in the existing library bootstrap. Append the CSS once and mount once on `#s-stack-library`, with `lang: () => LANG` and `onQuery: () => renderLibraryCatalogCards(LIBRARY_UI.catalog)`.
2. At the end of `renderLibraryChrome`, after `VabesLibraryProfessionsStub.onChrome()`, call the mounted adapter's `sync()`. The professions module recreates its tab on every chrome render, so this order matters. Preserve its existing click handler and panel.
3. In `filterLibraryCards`, after existing tab/chip filters, apply `matchesLibraryQuery(card, adapter.query)` only to the already returned cards. Never bypass the server projection or modify approval/permission behavior.
4. Replace the current catch-to-empty in `loadLibraryCatalog` with distinct loading/error/empty state rendering, retaining the current API and token. Ensure stale responses cannot overwrite newer requests and make language switches update the adapter. Render honest no-results text when a search has zero matches.
5. Add the generated artwork only as decorative (`alt=""`) in an actual empty state; use the local file and avoid inventing material cards. The fixture banner is illustrative only, not the proposed production placement.

## Required before review

- Build and test an isolated integration against a snapshot of the current shared page; verify actual route, proposal form, professions details/wizard, tab keyboard focus, search and loading/error/empty states. This has not yet been done.
- Complete the requested coherent set of card artwork and category icons. Only one empty-state illustration exists at present.
- Verify desktop/tablet screenshots using the real page integration. The four current screenshots are a simplified local fixture with invented, visibly labelled examples and must not be represented as screenshots of the actual application.
- Review contrast and responsive behavior on the actual shared shell and check current file claims again before any integration. Do not publish the draft links; their audit, immutable refs, hashes, license and age checks are missing.

## Evidence so far

`node --test app/lib/library-presentation.test.mjs`: 1 pass. `node tools/library-presentation-fixture.mjs`: local Edge fixture search, professions entry and horizontal overflow checks pass at 1440 and 1024. These checks do not establish integration correctness or preserve all existing behaviors.

Image created using built-in ImageGen; prompt: quiet editorial illustration for a dark knowledge-library empty state, folded paper pages and a bookmark, matte paper, charcoal and muted sand, no text or logos. Converted to 640px WebP for the isolated prototype.
