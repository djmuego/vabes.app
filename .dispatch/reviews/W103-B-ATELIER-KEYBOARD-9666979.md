# W103-B-ATELIER-KEYBOARD review — 9666979

- Reviewed: 2026-11-01T15:52:14.229+07:00
- Candidate: `cursor/W103-B-ATELIER-KEYBOARD`, verified worktree HEAD `966697930cb59d90a90a45eedef783c99dc2b7b6`.
- Verdict: NO-GO for this READY candidate. Runtime/deploy remain unverified.

## Evidence

`site-v2/src/team-atelier.js` implements roving tabindex/`aria-checked` in `syncHeroRadios()` and handles arrow/Home/End keys in the actual `[role="radiogroup"]` listener. The listener calls `choose()` and focuses the target; Space/Enter are not intercepted. Initial state calls `update()`, which syncs radio state.

However, the candidate adds `site-v2/atelier-radiogroup.mjs` and tests its helpers without importing or invoking those helpers from the production `team-atelier.js`. The tests' `makeGroup()` and `planHeroRadioKeydown()` therefore do not exercise the production listener or prove that selection, connected focus, ARIA state, and the visible role/skills/owl preview stay synchronized after an actual keyboard event. The production code duplicates the helper logic. READY reports 105/105 tests; not rerun. No runtime or deployment actions were performed.

## Finite next task for K

Either wire the tested radiogroup helpers into `site-v2/src/team-atelier.js`, or remove the unused module and add a focused fake-DOM test harness that loads/invokes the actual production listener. Exercise ArrowRight/Down and ArrowLeft/Up wrap, Home/End, connected target focus, `aria-checked` and tabindex, updated hero/role/skills/owl preview, and native Space/Enter click behavior. Rebuild `site-v2/dist/team-atelier.js` through the existing workflow and submit a newer READY SHA. Keep this source-only; no deploy/runtime claim.
