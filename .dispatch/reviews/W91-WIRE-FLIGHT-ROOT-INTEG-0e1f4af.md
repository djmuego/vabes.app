# W91-WIRE-FLIGHT-ROOT-INTEG review — 0e1f4af

- Verdict: NO-GO for the stated <=1.2 s wing-sound cap on the native-audio path.
- Verified candidate: `cursor/W91-WIRE-FLIGHT-ROOT-INTEG`, commit `0e1f4af83ca711eeecf9d80efa6adcf3acafde1b`.
- Evidence: in `app/index.html`, `syncFlightSound()` branches on `nativeAvailable()`. The local branch schedules `audio.setFlightPlaying(false)` after `wingCapMs=1200`; the native branch instead calls `queueFlightLease(true, ...)`, whose request uses `leaseMs:5000`, and does not schedule a matching stop at 1200 ms. Thus the advertised cap is not enforced for native playback. READY's reported 344/344 tests do not establish this native timing behavior.
- Scope: source candidate only; no tests rerun, runtime/browser/native playback not exercised.
- K next: keep the same 1.2 s cap on the native path by scheduling a generation-guarded lease stop at 1200 ms; ensure cancel/visibility/mute paths still stop immediately and stale timers cannot stop a newer flight; add fake-request timing coverage for both local and native paths, then submit a newer READY SHA. Preserve STOP/HOLD and shell patches. No live audio or restart.
