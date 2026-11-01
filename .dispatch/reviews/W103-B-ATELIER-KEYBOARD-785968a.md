# W103-B-ATELIER-KEYBOARD review — 785968a

- Reviewed: 2026-11-01T16:34:27+07:00
- Candidate: `cursor/W103-B-ATELIER-KEYBOARD`, verified worktree HEAD `785968a808c21e8fc98fcb1476f0d1fd89fd7a67`.
- Verdict: NO-GO for production keyboard/card interaction at this SHA. Runtime/deploy remain unverified.

## Evidence

`site-v2/atelier.mjs:31` renders profession cards with `data-profession="${prof.id}"`; the Owl Team radio group is assembled from those cards at line 72. Production `site-v2/src/team-atelier.js:99-101,199-207` discovers and binds buttons using `[data-hero]`, and the helper also reads `button.dataset.hero`. The actual renderer emits no `data-hero`. Therefore `heroButtons()` is empty for the rendered group: mouse selection and keyboard handling are not attached, and radio state cannot be synchronized. Added tests use synthetic buttons with `dataset.hero`; the source assertion checks imports/names only and misses the renderer/selector mismatch. `site-v2/build.mjs` copies this source/helper into `dist`.

Branch HEAD was resolved with git to the full SHA recorded above. READY reports 109/109 tests; not rerun. No runtime, deploy, or process actions were performed.

## Finite next task for K

Make the profession-card contract consistent between `site-v2/atelier.mjs` and `site-v2/src/team-atelier.js`: bind/sync the rendered owl cards, map selectable appearance IDs to canonical preview character IDs, and leave non-owl profession cards as ordinary buttons outside radio semantics. Add a renderer-to-production-handler regression starting from `atelier()` markup; verify rendered controls are discovered, then exercise click and Arrow wrap/Home/End with ARIA/tabindex and preview synchronization. Rebuild via `site-v2/build.mjs`, verify source/dist parity, and submit a newer READY SHA. Source only; no deploy/runtime claim.
