# Review: W91-INTEGRATION-ANNOUNCE

- Reviewed READY: `cursor/W91-INTEGRATION-ANNOUNCE`
- Verified HEAD: `4d2f0b0f6d1fab1a7d01d836b7c6a26f9ff7d7c8`
- Decision time: `2026-11-01T15:31:33.2250542+07:00` (UTC `2026-11-01T08:31:33.2440788Z`)
- Verdict: **NO-GO for this SHA; one bounded call-site defect remains.**
- Evidence: `app/owl-chat.js:208-215`; embedded copy `app/index.html:3236-3243`.

`announcePolicy` checks whether the same message was announced during the previous ten minutes using `state.lastAnnounceText` and `state.lastAnnounce`, then sets only `lastAnnounceText`. It never advances `lastAnnounce`. Consequently, the condition uses a stale/zero timestamp and duplicate identical events are pushed into chat history instead of being suppressed by the existing ten-minute window. Speech-ledger dedupe does not prevent the visible duplicate.

## Next bounded task for K

Continue the existing `W91-INTEGRATION-ANNOUNCE` claim. Update the announcement timestamp consistently when accepting an announcement, add a focused regression proving an identical event within ten minutes is not added twice, and preserve distinct-message behavior, persistent speech ledger, live-volume hooks, `SIDEBAR-DOCK`, and `BATCH_UI`. Run the focused checks, then submit a new READY commit for finite review. No playback, provider calls, runtime action, or deployment is part of this task.

Runtime remains unverified; the review establishes source behavior only.
