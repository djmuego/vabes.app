# N10 — Library presentation and mount recheck

The librarian delivery is associated with `8a4bacad6f2e0033db682662b3b0f65d82d88ef2` in BOARD. This review used the delivered `codex-library-ux-1119` working copy, where later evidence-only additions are also available. The heartbeat excludes Git, so the exact revision and base are not independently verified here.

## Verified offline

- Five focused source tests passed (`library-presentation.test.mjs` and `library-professions-stub.test.mjs`).
- Edge at 1440 and 820 px ran the actual adapter and CSS against an isolated library shell with no network requests. Search preceded the tabs and matched a case-insensitive query. A primary tab responded to keyboard navigation. The secondary profession button used 12 px text, sat outside the tablist, opened by Enter, and retained the search value when returning. Neither viewport overflowed horizontally and no page errors were reported.
- The browser decoded all three decorative WebP images at 640 by 360. All three expected SVG symbol names are present. The images were loaded inline in the probe; this does not verify the production static asset route. The librarian's earlier fixture remains the evidence for actual profession detail and wizard behavior.

## Integration blocker

Independent read-only checks on the primary sources confirmed all three mount gaps. `app/lib/dashboard-browser-modules.mjs` declines the proposed `/lib/library-presentation.mjs` request. `app/index.html` converts a failed catalog response to the same empty array used for a successful empty catalog. The real `buildKnowledgeCatalogCards` mapped an approved starter row but omitted an approved synthetic row outside the fixed starter envelope. Search can only find cards present in that projection.

Keep integration held until the shared-page and catalog owners provide an explicitly served or safely embedded adapter, distinguish loading/error/empty and stale responses, and verify how eligible approved non-starter entries reach the catalog. Preserve the audience and approval checks. Draft links remain unapproved. A full-page mount, real catalog permissions and static assets still need an owner-reviewed candidate. No primary source, review branch, catalog, provider or live process was changed.
