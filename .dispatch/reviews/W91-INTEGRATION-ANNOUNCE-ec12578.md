# Review: W91-INTEGRATION-ANNOUNCE

- Reviewed READY: `cursor/W91-INTEGRATION-ANNOUNCE`
- Verified HEAD: `ec12578d2118105d9d1957e4d54cdf4ef3795d54`
- Decision time: `2026-11-01 08:39:40 UTC` (`2026-11-01 15:39:40 Asia/Bangkok`)
- Verdict: **Scoped GO for the identified duplicate-announcement fix; source only.**
- Runtime: **unverified**; no playback, browser session, restart, or deployment was performed.

## Evidence

The new READY is the root checkout HEAD. In both `app/owl-chat.js` and its embedded copy in `app/index.html`, `announcePolicy` now assigns `state.lastAnnounceText=msg; state.lastAnnounce=now` before appending the accepted message. This closes the precise defect recorded for `4d2f0b0`: the ten-minute duplicate guard now has a current timestamp after the first accepted announcement. The new pure helper and tests cover empty, first, duplicate, expiry, distinct-message, and mutation cases. The READY record reports 310/310 tests, but this review did not rerun them.

The helper is not called by the production path; the production fix is the direct timestamp assignment. The helper tests therefore support the rule but do not independently execute the embedded UI call site. The production change itself is narrow and matches the acceptance condition. The root diff also contains broader previously integrated UI work, so this verdict does not certify unrelated behavior, runtime application, or visual QA.

## Next bounded task

Keep runtime status unverified. For the next W91 integration slice, add a focused test that exercises the actual production announcement adapter or verifies the embedded call-site behavior through the established source test harness; preserve duplicate suppression, distinct-message acceptance, speech ledger, live-volume event, `SIDEBAR-DOCK`, and `BATCH_UI`. No live playback or deployment.
