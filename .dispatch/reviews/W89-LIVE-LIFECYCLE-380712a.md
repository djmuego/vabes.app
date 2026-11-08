# W89-LIVE-LIFECYCLE review — 2026-11-02 18:37 UTC

Candidate: `cursor/W89-LIVE-LIFECYCLE-r4` at `380712ad6e5f8ab9bae76477ebf9ed67e1f9d495` (verified worktree HEAD).
Scope: lifecycle patch and embed parity only; no tests rerun and no runtime/browser actions.

## Verdict

NO-GO for W89 drawer/live-session acceptance at this SHA. The latest candidate restores full `app/index.html` and adds static embed parity coverage, but the production close path still stops a live conversation when the drawer is closed. `app/owl-chat.js:154` calls `stopLiveConversation()` from `closePanel()`. The canonical W89 spec explicitly requires drawer close/collapse and explicit “Stop conversation” to remain distinct, with a visible stop control while collapsed. This means a drawer presentation action destroys the session, contrary to the shared single-session behavior.

The lifecycle changes add idempotent pagehide/hidden-document release and recognition-permission denial handling. READY reports 22/22 W89 tests and a shell-line mutation check; those claims were not independently rerun here. The parity assertion checks the generated bundle and shell markers, but does not validate drawer-close semantics.

## Next bounded task for K

In the existing W89 writer worktree, change only drawer close/Escape semantics: closing the dock must preserve the live controller and draft/history, while an always-visible live indicator plus explicit Stop action remains reachable in the collapsed state. Add a production-binding regression test proving close does not call stop, while explicit Stop and pagehide still release exactly once. Rebuild the embedded runtime through the guarded patch path, preserve current Home/cyber shell markers, and submit a newer READY SHA. Do not restart or claim runtime delivery.

Evidence: `plans/w89-live-drawer-latency-for-cursor.en.md`; reviewed source `app/owl-chat.js` in the candidate worktree. Actual runtime and responsive browser behavior remain unverified.
