# W89-LIVE-OWL-BIND review

- Reviewed: 2026-11-02T04:15:42+07:00 (UTC 2026-11-01 21:15:42)
- Branch: `cursor/W89-LIVE-OWL-BIND`
- Verified HEAD: `1f9c7c14292051b3c59e1efc948aa80266c88604`
- Verdict: NO-GO for safe lifecycle acceptance at this SHA; source review only.

## Evidence

`app/owl-chat.js` stops speech and wake handling when the document becomes hidden (`visibilitychange`), but does not stop the W89 bridge or its continuous SpeechRecognition session. `app/lib/voice-live-owl-chat-bind.mjs` only releases recognition through explicit `stopLiveConversation()`; the bridge is not connected to `pagehide`/unload, and its recognition `onerror` handler is empty. Thus hidden-tab and teardown paths can leave the live capture owner active or without a visible recovery state. This conflicts with W89 lifecycle expectations and makes the live mic state unreliable.

The branch HEAD matches the queued READY SHA. Existing branch tests cover fake start/stop, barge-in and source markers, but do not exercise document visibility, unload, permission revocation or recognizer errors. No tests were run and no runtime, microphone, provider, or server actions were taken.

## Bounded next task for K

After exact shared-file claim check, wire hidden-document, `pagehide`/teardown, and `not-allowed`/`service-not-allowed` recognition errors to one idempotent bridge stop/release path. Clear the live UI state and expose a recoverable permission/error status; do not auto-restart capture after permission denial. Add fake event-driven tests for hide then stop, pagehide then release, permission error then off and repeated cleanup, then submit a newer READY SHA. Keep fake/offline only; no live mic/provider test.
