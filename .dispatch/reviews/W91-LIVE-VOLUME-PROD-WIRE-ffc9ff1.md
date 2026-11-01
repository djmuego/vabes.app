# W91-LIVE-VOLUME-PROD-WIRE review

- Reviewed at: 2026-11-02T03:51:07+07:00 (UTC 2026-11-01T20:51:07Z)
- Candidate: `ffc9ff1bae7a268558543d5a83879680e61a9888` (cursor/W91-LIVE-VOLUME-PROD-WIRE)
- Verdict: **SCOPED GO** for source-level live-volume listener wiring and embedded runtime parity.
- Runtime, browser playback, and user-visible delivery: **unverified**.

## Evidence

- pp/owl-chat.js invokes VabesLiveSpeechVolume.bindVabesAudioSettingListener(doc, state, ...) at initialization. The binder attaches the abes-audio-setting handler; it reads draft volume from the event, updates the existing state.audio / state.browserUtterance, and silences at zero without replacing the player.
- pp/lib/live-speech-volume-owl-chat-bind.test.mjs exercises the shared production binder with one fake player over 0.8 РІвЂ вЂ™ 0.2 РІвЂ вЂ™ 0, including pause, talk reset, and synthesis cancellation at zero. Its wrapper calls the same binder used by the production inline function; this is offline evidence, not a browser test.
- pp/lib/live-speech-volume-runtime-parity.test.mjs checks generated runtime exports, static owl-chat wiring, and that the generated runtime is embedded verbatim in pp/index.html.
- pp/index.html retains the current SIDEBAR-DOCK and BATCH_UI markers. Candidate changes also touch Home layout/assistant positioning; this review does not accept those unrelated visual changes or authorize copying the candidate HTML wholesale into root.
- READY reports 393/393 tests; not rerun during this read-only review.

## Next bounded task

K may continue the next independent unclaimed manifest task after exact source-claim check. Keep runtime volume behavior unverified until separately checked in the real renderer. Do not make live audio/provider calls or restart a server for this review.