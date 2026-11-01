# W103-B-ATELIER-KEYBOARD review — 69323f20042ade2cc87d42003bee80e088259daa

Reviewed at 2026-11-01T16:41:04+07:00 (Asia/Bangkok), read-only. Verified worktree HEAD: 69323f20042ade2cc87d42003bee80e088259daa (`cursor/W103-B-ATELIER-KEYBOARD`). No tests rerun; no runtime, deploy, or browser actions.

## Verdict

NO-GO for the complete keyboard/accessibility acceptance at this candidate. The original renderer/handler mismatch is corrected in source: the three owl radio cards emit `data-hero` values `01-vabes`, `03-ada`, `05-evi`, and `team-atelier.js` binds keyboard handling to `.appearance-grid--team[role="radiogroup"]`. The fifth profession roster entries do not receive `data-hero`. `dist/team-atelier.js` matches the source selector change.

The new renderer test verifies those emitted IDs, but its keyboard test then constructs synthetic buttons with `makeGroup` and directly invokes `handleHeroRadioKeydown`; it does not dispatch through the production mounter's click/keydown listeners or connect generated markup to those handlers. Thus the prior wiring failure is fixed in the source, while the READY evidence still does not establish the production behavior.

## Bounded next task for K

Use the actual `atelier('ru'|'en')` output in a focused DOM-backed harness (or extract the production binding into a shared module that the mounted UI uses). Exercise click and ArrowLeft/ArrowRight wrap, Home, End; assert one tab stop, `aria-checked`, focus on the connected selected card, and synchronized preview text/state. Rebuild `dist` and submit a newer READY SHA with focused results. Keep runtime/deploy status unverified; no live UI check is implied.

Evidence: `.worktrees/cursor-W103-B-ATELIER/site-v2/atelier.mjs`, `atelier-professions.mjs`, `src/team-atelier.js`, `dist/team-atelier.js`, `atelier-radiogroup.test.mjs`; READY line in `BOARD.md`.