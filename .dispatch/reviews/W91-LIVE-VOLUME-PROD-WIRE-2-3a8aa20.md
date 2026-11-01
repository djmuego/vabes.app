# W91-LIVE-VOLUME-PROD-WIRE-2 review

- Reviewed at: 2026-11-02T04:02:17+07:00 (UTC 2026-11-01T21:02:17Z)
- Candidate: `3a8aa20888da613640c18cee689e0390725137d6` (`cursor/W91-LIVE-VOLUME-PROD-WIRE-2`); branch HEAD verified equal.
- Verdict: **SCOPED GO** for production source listener wiring and generated/embedded runtime parity.
- Runtime, native/browser playback, and user-visible behavior: **unverified**.

## Evidence

- `app/owl-chat.js` calls `wireOwlChatLiveVolumeListener` during initialization; the embedded copy in `app/index.html` matches, and the generated `app/live-speech-volume-runtime.js` is embedded verbatim.
- The runtime wrapper delegates to `bindVabesAudioSettingListener`, which routes setting events to `applyLiveVolumeFromEvent` and updates the existing media player/utterance without creating a new speech request. Zero volume pauses the media player, cancels speech synthesis, and sets talk level to zero.
- The candidate test invokes the same exported wiring wrapper with a fake player and dispatches 0.8 → 0.2 → 0; its static source assertion also checks that owl-chat names the wrapper. These checks support source wiring, but do not execute the full owl-chat initialization in a DOM/browser.
- READY reports 393/393 tests and a wire-export mutation check; not rerun during this read-only review.
- `app/index.html` at the candidate contains the current sidebar metrics and BATCH_UI implementation; comparison with current root `fc4e287b4831c6918f0fb46e85ee0c01ead42541` shows no diff for this file. The desktop sidebar dock details were not re-reviewed as part of this task.
- No provider, audio playback, server, deploy, or runtime action was performed.

## Next bounded task

K: after checking exact active claims, continue W94-HOME-LIFE four-perch integration/acceptance. Verify four visible appearances at 390/1366/1920, one interactive/audio/request owner, active theme mapping, teardown and the current served revision; keep runtime status separate until renderer evidence exists. Preserve SIDEBAR-DOCK and BATCH_UI.