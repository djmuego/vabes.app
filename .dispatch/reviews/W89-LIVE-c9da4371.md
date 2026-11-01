# W89-LIVE review

- Candidate: `cursor/W89-LIVE` at `c9da4371e6a3c7cda1a5824f81f3ef7d77b17dad` (verified branch HEAD; READY record in `BOARD.md`).
- Scope: offline controller and playback queue only; no production binding, browser/runtime, microphone, provider, or deployment acceptance.

## Finding

`app/lib/voice-live-controller.mjs` `markError()` flushes playback and changes state to `error`, but does not call `notifyReleaseOnce()` or otherwise release session resources. `startConversation()` explicitly accepts `error`, then resets `releaseNotified` and starts a new session. If an error occurs after capture/session resources have been acquired, the controller can leave them active and permit another start. This violates the W89 stop/error cleanup contract.

## Verdict

NO-GO for the offline session-controller acceptance at this SHA. This is a scoped source finding; no checks were rerun.

## Next bounded task for K

Make error handling release resources through the same idempotent cleanup path as explicit stop, clear active turn/capture suppression, and prevent restart until cleanup has completed. Add fake tests proving one release on error, repeated error/stop idempotence, and safe explicit restart after completed cleanup. Keep microphone/provider/browser/runtime out of tests; submit a newer READY SHA.
