# W107-CYBER-BOARD-ROOT-INTEG ? review

- Reviewed: 2026-11-02T04:33:50+07:00 (Asia/Bangkok); UTC: 2026-11-01T21:33:50+00:00
- Verified branch: `cursor/W107-CYBER-BOARD-ROOT-INTEG`
- Verified HEAD: `f0886ad134d7cac16ea20f0fcf3144336320026f`
- Scope: source integration only; no tests rerun, runtime actions, browser, restart, or deployment.

## Verdict: NO-GO for functional board-event integration

The commit embeds and serves `app/cyber-home-board-runtime.js` through `app/mascot-delivery.mjs`, and cyber Home calls its listener. However, `tools/build-cyber-home-board.mjs` concatenates `cyber-vabes-home-bind.mjs` without `cyber-vabes-status-feed.mjs`; the generated bundle references `CYBER_BOARD_LINE_EVENT` without defining it. `attachCyberHomeBoardListener()` therefore throws `ReferenceError` when the cyber Home mount calls it. The surrounding `sync()` catch replaces the stage with an error message. This is a static call-path defect in the submitted source.

Separately, no production call site dispatches `vabes-board-line`: `diffCyberStatusFeed()` is not included by the builder or called from `owl-dashboard.js`. The `/api/status` response already has a `feed` array, so there is a bounded source for an emitter. Thus a repaired listener alone would still receive no real status events. The READY statement itself notes that the status-feed emitter to `owl-dashboard` remains follow-up. The reported 38/38 focused cyber-board checks were not rerun; they do not override the missing declaration/emitter found in committed source.

## Bounded next task for K

In a new claim, include the status-feed module and event constant in the generated bundle; wire `owl-dashboard.js` to emit only newly observed rows from `data.feed` through that event; add coverage that executes the built bundle listener and production emitter together, including dedup across polls, listener teardown/re-attach, quiet-mode behavior, empty feed, and no event for unchanged rows. Keep sound disabled, preserve four Home perches, and do not change monitor endpoints or control paths. Rebuild and submit a newer READY SHA. Runtime/browser/deploy remain unverified.
