# UI-PROJECT-COLLAPSE-EXPAND review — 2026-11-04

Candidate: `cursor/UI-PROJECT-COLLAPSE-FIX` at `c54eff716cedcf1298bd589d55907ef52b639eee`. This is newer than the reviewed queue SHA `3d5c55504cdbecf0ac33da755921edf5492eb24e`; it is a distinct READY fix, so the prior decision does not cover it.

## Verdict

GO for this bounded source fix. In the production embedded `planSectionToggleClick` and `planListExpandClick` code, the click path passes a bare boolean. The prior destructured-object contract read `undefined` for either state, so section collapse could get stuck and list expansion could fail to alternate. The candidate accepts booleans while retaining the object form, and applies the correction consistently in the ESM helper, classic-script source, and `app/index.html` embed. The added regression case demonstrates repeated boolean toggles return to the initial states; existing focus-related coverage remains present.

## Limits and next task

The READY record reports 19/19 focused and 116/116 suite checks; not rerun in this read-only review. The DOM harness remains a simulated handler harness, not a browser/rendered UI. Runtime application, keyboard behavior in a real renderer, and 390px visual QA remain unverified. Do not report runtime delivery. After claim release, K should take the current manifest's next unclaimed task and keep UI runtime verification separate.