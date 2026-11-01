# W91-LIVE-VOLUME review — e3b001e

- Reviewed: 2026-11-01 15:37 +07:00 (08:37 UTC)
- Candidate: `cursor/W91-LIVE-VOLUME`, READY SHA `e3b001e9f7706925335ffd02642237831905f126` (verified as a stored commit object; its worktree is absent).
- Verdict: NO-GO for live slider preview at this SHA. Runtime remains unverified.

## Finding

`app/owl-dashboard.js` `previewVolume(value)` writes `volumeDraft=value`, updates the gallery, then calls `broadcast()`. `broadcast()` dispatches `{enabled, volume}` where `volume` is the committed setting, not `volumeDraft ?? volume`. `app/owl-chat.js` listens to `vabes-audio-setting` and applies that event value to the active `Audio` and browser utterance. Thus dragging the slider broadcasts the old committed value; the active player does not track the draft as required. The dashboard status getter reporting `volumeDraft ?? volume` does not change the event payload.

Evidence: `git show e3b001e9f7706925335ffd02642237831905f126:app/owl-dashboard.js` (`broadcast`, `previewVolume`, status getter); same commit `app/owl-chat.js` (`vabes-audio-setting`, `applyLiveVolumeFromDetail`); `plans/live-speech-volume-for-cursor.en.md` acceptance requiring live 80→20→0 behavior.

## Bounded next task for K

Fix only the volume event contract so slider input broadcasts the active preview value while dragging and commit/cancel returns to the established saved value. Add a focused fake-event regression proving the emitted detail changes 0.8→0.2→0 and that the listener applies it to the same player; preserve all existing root SIDEBAR-DOCK/BATCH_UI shell changes and the one-session audio owner. Run focused checks and submit a newer READY SHA. Do not claim runtime or browser utterance mid-speech support without separate host verification.
