# W91 native wing-sound cap root integration review

- Reviewed at: 2026-11-02T03:55:58+07:00 (Asia/Bangkok)
- Candidate: `cursor/W91-WIRE-FLIGHT-NATIVE-CAP-ROOT-INTEG`
- Verified commit: `bf1d98c2929f3c3d913c449d9b36de8b6aa8657f`
- Verdict: **SCOPED GO for source integration and bundle parity; runtime/native behavior unverified.**

## Evidence

- `app/index.html` calls the generated `VabesOwlAudio.scheduleWingCapStop` on both native and local paths with the 1200 ms cap. The native callback queues `playing:false`; local playback stops via `audio.setFlightPlaying(false)`.
- The timer captures the flight sound generation and checks it before stopping, preventing a stale cap timer from stopping a newer flight. Existing `stopFlightSound`/flight cancellation remains wired.
- `tools/build-owl-audio-runtime.mjs` includes `owl-flight-sound-cap.mjs`; generated `app/owl-audio-runtime.js` and the embedded HTML bundle contain the cap API. READY reports a full build parity check and focused tests.
- The 5000 ms native lease request is now paired with a queued stop at 1200 ms. This establishes a source-level stop request, not proof the native host receives or honors it at that time.
- READY reports `npm test` 368/368 and a wing-cap mutation check. Not independently rerun in this read-only review.

## Limits and next task

No sound playback, native widget, browser runtime, or server action was performed. Keep runtime status unverified. K may take the next independent unclaimed manifest task after exact file-claim check; if native timing is later verified, capture host-side evidence without real provider activity.
