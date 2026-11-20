# Home no-scroll acceptance checklist

## Target and evidence

Current source routes Home/brand to the Projects dashboard (`#project`), with `#home` as an alias. The explicit Hub entry opens `/galaxy/`. `renderHome()` in `app/index.html` identifies the old ship map as retired. Use the dashboard for the Home shell checks and the explicit Hub for crew/map checks. If an owner supplies a separate legacy-map candidate, record its exact URL and revision before using the map checklist against it.

The old console handoff (`BOARD.md`, HOME-CONSOLE-LAYOUT, and `.tmp/owner-console-edit-20261101/home-after.png`) and `.tmp/home-assistants-qa/qa-final-verdict.json` are historical references for control placement and crew/card clearance. The latter records 26/26 on its own source hashes. The current source-only `node --test app/lib/dashboard-nav-home.test.mjs` passed 10/10. Neither result establishes current viewport acceptance. AUD-21's past responsive measurements explicitly excluded Home and Hub.

## Replay matrix

| CSS viewport | Main check |
| --- | --- |
| 1920 × 1080 and 1440 × 900 | Desktop default and expanded rail. Branding, primary controls and the initial content fit. |
| 1280 × 720 and 1024 × 600 | Short desktop. Header, actions and content remain reachable when the event feed expands. |
| 820 × 1180 and 768 × 1024 | Tablet. Validate touch menu, Reports and the return to the same project context. |
| 390 × 844 and 320 × 568 | Portrait. Test collapsed menu, open menu, narrow labels, safe areas and browser toolbar changes. |
| 844 × 390 | Landscape. Close buttons, controls and focused items stay reachable as height contracts. |

Run from clean preferences, then repeat the tight desktop and mobile cases with saved rail/feed state and populated fixtures. Check Russian and English in the tight cases, and 200% browser zoom on desktop as an accessibility reflow case.

- [ ] First paint and after status data. At default zoom the outer Home shell has no horizontal overflow and needs no vertical scrolling to reach the brand, primary navigation or global actions. Compare `document.scrollingElement` dimensions with its client dimensions (1 CSS px tolerance). Verify visible targets with bounds, focus and hit testing, including near the bottom edge. Long lists may scroll inside their own pane. At large zoom or with long content, allow controlled scrolling and preserve access to every control.
- [ ] Header and rail. Brand/Home and the menu toggle work at each width. Start, Stop, Reports, notifications, power, profile and settings have an obvious reachable entry where the candidate exposes them, directly or in the disclosed rail/menu. Open and cancel each guarded chooser with synthetic data. Never confirm Start, Stop or recovery. Check that status, localization and opening the feed cannot cover or push a primary action offscreen.
- [ ] Keyboard and touch. Tab reaches expected controls with visible focus; Enter/Space opens them; Escape dismisses transient panels and returns focus. Touch targets and labels remain distinguishable on a coarse pointer. Rotate or resize with a menu open, then confirm that the resulting menu and its dismissal are still reachable.
- [ ] Project overview. Use empty, single and many-project fixtures plus long names. First view exposes the project list and a visible project entry in populated cases. Any overflow stays in a bounded list. Open a project, follow its report entry, then use Back and reload to verify route, project, filter and focus where defined by the project candidate. Verify that `#home`, Home and the brand resolve to the dashboard while the explicit Hub entry opens the map.
- [ ] Crew and map. Use the crew owner's approved artwork build and default camera plus a saved custom layout. Check that figures, nameplates, tooltips and reduced-motion poses do not obstruct map controls or project action targets. Verify fit, pan and zoom and the app return affordance on desktop and mobile. Open and dismiss one crew panel and one project panel. A free camera may move beyond the initial map bounds; required controls must remain reachable without moving the camera.
- [ ] Capture the exact revision or artifact hash, viewport, route after navigation, theme/language, fixture, scroll dimensions and first-frame screenshot. For failures, record the blocked target and the element covering it. Use PASS, FAIL or NOT RUN per row and repeat affected rows after a candidate change.

## Owner handoff

- Shell/Home owner provides the exact candidate and confirms the route under acceptance. If acceptance is for the legacy no-scroll map, the missing artifact is the exact exposable legacy-map candidate.
- Crew artwork owner provides the pinned Hub build, approved artwork family and reference poses for clearance. Existing art is a visual baseline only.
- Project-interior/release owner provides the exact composed dashboard candidate and fixture data. `PROJECT-RELEASE-MONITOR-DELTA-1120` records staged base package `83794f3c` and HTML `d48976fa`; that evidence is for project composition and does not approve this Home viewport matrix.
- Browser acceptance starts on those owner pins in an isolated fixture. Current result: checklist ready, source checks PASS 10/10, responsive browser replay NOT RUN. No release HTML or occupied sources were edited.
