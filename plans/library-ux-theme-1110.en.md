# Library discovery and theme handoff — 2026-11-10

Owner request: after the approved-catalog contract, make the Library easy to browse and choose from, retain Vabes system colors, and offer the Hub-style light appearance. This is an implementation handoff, not a claim that the live Library UI has changed. The repository catalog contract in `plans/library-approved-catalog-1110.en.md` governs visibility.

## Current screen and constraint

The live `#stack-library` page presently opens with a large proposal form and little visible browsing content. Its legacy `/api/stack-library` list uses different statuses and cannot by itself imply the new `approved` audit gate. The existing `library/method/vibe` package remains unlisted until audited. Build the public projection from the validated new catalog, not from a badge or a visual filter over untrusted submissions.

## Navigation

Keep Library as one item in the global rail. Within it use three clear tabs: **Catalog** (default), **Stacks**, **My library**. Avoid deeper permanent navigation. The first viewport should show title, short safety explanation, one search field, a compact tab row, and actual results or an honest empty state. Move **Suggest material** into a compact header action; open the existing proposal form only on demand. Keep curator quarantine in a separate staff route, absent from learner navigation and search.

Catalog filters: type (`skill`, `mcp`, `plugin`, `prompt`, `mod`), audience, project compatibility, session cost, install scope, and explicit learner-safe eligibility. Put frequent filters in one row; the remainder in a collapsible panel. Keep active chips visible with a single Clear action. Search by title, purpose, and exact ID. A stack is a curated, pinned list, not a loose links collection. In My library, distinguish saved items, items bound to a project, updates requiring review, and the user's own submitted material; submitted items never enter Catalog before approval.

## Choice card and detail

Each card answers in order: what it does, for whom, where it works, what it costs in session context, and why it is trusted. Show a one-line purpose, type, audience, exact pinned ref, license, last audit date, and review condition. Use textual `Approved` status with an icon; do not rely on color. Open a detail view with source URL, audited file hashes, audit verdict/scope, compatibility, license conditions, always-on token estimate, hooks with event/frequency, postinstall scripts, one-line disable command, and a concise example. A hook on every prompt must display `high` session cost. If install/use is not actually wired, show Read/Save and an explicit unavailable reason, not a misleading Install button. A learner projection contains only `approved + safe + audience learners + kid_safe yes` after the full checklist and human age review; no quarantine or unreviewed Internet group appears in it.

Empty state: `Пока нет проверенных материалов` with `Предложить материал`; no invented starter cards or counts. In curator view, show quarantine, audited, rejected/deprecated, and missing evidence as a review queue with clear file/ref links and no auto-publish action.

## Theme and layout

Use shared Vabes typography and spacing; cards 12–14 px radius, 12–16 px gaps, 16–20 px inner padding, and a restrained line border. At desktop width, use two or three cards per row according to available space, never narrow columns containing truncated trust data. On mobile, one column and a sticky search/filter bar; tabs remain keyboard accessible. Make the proposal form a dialog/drawer, so it does not consume the initial viewport.

Provide `System`, `Light`, and `Dark` appearance choices. System follows `prefers-color-scheme`; an explicit choice persists. Light should use the Hub neutral palette (`#f0efeb` canvas, `#faf9f6` surface, `#e8e5df` border, `#1a1a1a` text, `#d6c4a5` accent). Dark uses Hub neutrals (`#181818`, `#202020`, `#353535`, `#f1efea`) while respecting the existing Vabes brand accent. Apply theme to the Library and shared shell together; avoid a light card island under a dark header. Use semantic labels/icons plus contrast-tested ink for safe, caution, and deprecated states; never use color alone. Preserve focus rings, reduced-motion behavior, and readable text at both themes.

## Delivery slices and acceptance

1. Read-only catalog projection endpoint or imported generated data, with server-side approval and audience gates. Do not expose quarantine paths in learner API responses.
2. Catalog search, tabs, filters, empty state, compact proposal action. Existing submission flow stays intact.
3. Stack detail and My library, then scoped staff review queue.
4. Shared System/Light/Dark tokens and a visual pass at desktop/mobile sizes.

Pass checks: no quarantined/suspicious/deprecated/internal entry in a learner view or API; an approved entry and exact stack pins appear once; an empty catalog remains honest; search/filter state is operable by keyboard; light and dark views have readable contrast and no overflow; proposal remains accessible. Preserve existing chats, Hub, cycles, providers, and monitor lifecycle. `app/index.html` and runtime routes require explicit file claims because other active work owns parts of them.
