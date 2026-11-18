# Library catalogue and mount probe — 2026-11-19

Status: evidence and a reproducible **isolated fallback**, not an integration approval and not the N10 independent review. Source candidate is `codex/library-ux-1119` at `8a4bacad6f2e0033db682662b3b0f65d82d88ef2`; the separate `LIBRARY-HANDOFF-PROBE-1119` commit contains this report and `tools/library-handoff-probe-1119.mjs` only.

## Reproduce

Run `node tools/library-handoff-probe-1119.mjs` from the candidate worktree on the current Windows setup. The tool reads the primary `app/index.html` and relevant modules without modifying them. It asserts that the copied catalogue mapper and professions module match the primary bytes; uses fabricated entries shaped like `knowledge-catalog-phase01.test.mjs`; and serves the extracted actual page section and library script on loopback only. It blocks non-loopback browser requests. The tool writes only to its isolated `.tmp/library-handoff-probe-1119/` directory. Primary HTML SHA-256 before/after was `6ba5ccdfc443eb3a645c8548defc2b153fd93914f3059efe0205dee11b246523`.

On that snapshot the probe passed these observed checks:

- The real `buildKnowledgeCatalogCards` generated `skill-vabes` on skills/builtin and `prompt-vibe-methodology` on methodology/verified from two fabricated approved projection DTOs; the empty input generated zero cards. These are not records from the live dataset.
- The extracted real page script, with the isolated presentation hooks, displayed the correct card, matched title/purpose/ID search, applied the existing tab/chip filters, showed zero-match and empty-catalog text, opened the compact professions entry and its real list, and returned to skills. Browser page errors: zero. All six generated classic inline scripts parsed.
- The main HTML hash remained unchanged. No live server, account, data write, provider, cycle, restart or deploy was used.

## Findings that block a full integration claim

1. **Approved materials can be invisible.** `buildKnowledgeCatalogCards` iterates `KNOWLEDGE_CATALOG_STARTER_ENVELOPE` and only maps matching IDs. The fabricated approved `skill-not-in-envelope` was dropped. The probe does not change or bypass approval; the catalog owner must decide how all eligible approved IDs map to a tab/chip and add regression coverage. This is independent of the presentation fallback.
2. **New module URL is not served.** `serveDashboardBrowserModule` returned `false` for `/lib/library-presentation.mjs` on the current route allowlist. The original handoff's dynamic import therefore cannot be assumed to work. The static route owner can explicitly allow the module; asset routes likewise require separate verification.
3. **A failed catalog response looks empty.** The current `loadLibraryCatalog` catch assigns `[]`; the fixture returned `{ok:false}` and the actual page displayed the same no-approved-cards message as an empty success. Loading, error and stale-response handling need the page owner before integration acceptance. This probe deliberately does not alter those semantics.

## Verified fallback and exact boundary

When shared HTML is held, the tool creates an **unapplied generated copy** at `.tmp/library-handoff-probe-1119/index.snapshot.generated.html`. It does not change the source. It inlines the already-reviewed presentation adapter and CSS into the existing script rather than requiring a new module URL. The source snapshot hash above and strict unique anchors make drift fail closed. This is a reproducible review artifact, not permission to replace the shared page. The generated copy contains the original shared page and must remain local; do not commit it or distribute unrelated page content.

The isolated transform makes only these bounded library-script changes:

1. At `const LIBRARY_UI`, introduce the presentation functions/CSS and `libraryPresentation` state; mount once immediately before the existing delegated `[data-library-tab]` click handler.
2. After `VabesLibraryProfessionsStub?.onChrome?.()` call `libraryPresentation?.sync()`; after the existing professions import resolves, register then refresh chrome (and render the professions panel if selected). Existing event delegation and panel remain intact.
3. After existing tab/chip filters, apply `matchesLibraryQuery` to those already-authorized cards. Distinguish typed no-match text from empty-filter text. Search stays scoped to current tab/chip.

Do not apply the full generated page over a concurrent owner edit. The page owner should re-run the probe against the current snapshot, review the small anchored changes, reconcile them in the owned page, and separately resolve all three findings above. The copied source may be an uncommitted current checkout; hash pins what was actually inspected, not a release revision. Artwork is preserved but not mounted in this fallback. It makes no changes to approval gates, audience, legacy stack flows, proposal/admin controls, routes or catalog files.

The browser exercise uses a synthetic surrounding shell and synthetic responses, not the full application runtime. It does not prove live authentication, proposal submission, source links, responsiveness of the actual shell, error recovery, or production static asset routing. Existing screenshot and keyboard evidence remains in the prior handoff; no extra assets were created.
