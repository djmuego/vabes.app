# W91-LIVE-VOLUME-ROOT-PROD review — 2026-11-01

## Verdict

NO-GO for production-listener acceptance at verified candidate SHA `20be71b09e2e3826c9585a6cd662a31e784595e7`.

## Evidence

- Candidate is a commit on `cursor/W91-LIVE-VOLUME-ROOT-PROD`, parent `bbc80ed5967430ccfb2012ba1934da4c7dacd5f0`; it is an ancestor of current root HEAD `cbdbd3514adb4551f1f9b3c2d728f34429a4d752`.
- `app/owl-chat.js:160-161` contains the production document listener and delegates the event to `applyLiveVolumeFromEvent`.
- `app/lib/live-speech-volume.test.mjs:99-120` labels a test as production-listener coverage but invokes the separate `bindVabesAudioSettingListener` helper. `app/owl-chat.js` does not use that helper. The test therefore does not exercise the production subscriber at lines 160-161.
- `app/lib/live-speech-volume-runtime-parity.test.mjs:42-45` checks only that the owl-chat source contains two strings. It does not assert the source-to-embedded-bundle parity in `app/index.html`.
- The candidate's source appears to pass event draft volume into the active audio player, but the READY-reported checks do not guard the actual production binding or the embedded copy against divergence. Tests and runtime were not run during this review.

## Bounded next task for K

After checking/releasing any current source claim, make the production `vabes-audio-setting` subscriber use the same testable binding that focused tests exercise, or add an equivalent DOM-backed harness that executes the real `owl-chat.js` listener. Cover draft sequence `0.8 → 0.2 → 0` on one player, draft polling protection, zero-volume cancellation without replay/resynthesis, and assert generated runtime/source parity with the `app/index.html` embedded copy. Run the focused offline checks and submit a newer READY SHA. No runtime playback or provider calls.

## Runtime status

Source-only; live browser, audio-device and runtime behavior unverified. No server/process action, merge, deployment, or provider call was made.