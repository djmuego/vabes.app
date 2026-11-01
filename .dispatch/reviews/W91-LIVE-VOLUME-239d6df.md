# W91-LIVE-VOLUME review — 239d6df

- Reviewed: 2026-11-01 15:44 +07:00 (08:44 UTC)
- Candidate: `cursor/W91-LIVE-VOLUME`, verified READY/worktree HEAD `239d6df4208da12a54f340a4d21e77014a4c0ec0`.
- Verdict: SCOPED GO for correcting the stale draft-volume event at this source SHA. Runtime, native bridge, and real browser speech behavior remain unverified.

## Evidence and limits

The candidate changes both the dashboard source and its embedded `app/index.html` copy so `vabes-audio-setting` publishes `volumeDraft ?? volume`. The already-present `app/owl-chat.js` listener resolves that event volume and applies it to the current media player and browser utterance; at zero it pauses/cancels playback. The new helper and fake-event sequence cover committed 0.8 with draft values 0.8→0.2→0, including the same fake player. The source path therefore removes the exact stale-committed-value defect recorded at e3b001e.

The fake test exercises the helper and player operation, not the production DOM event listener end-to-end; it also does not establish mid-utterance browser SpeechSynthesis volume support or native bridge behavior. No test was rerun in this review, and no runtime, audio, browser, or native action was performed. READY reports 82/82 checks.

## Next bounded task for K

After the current claim is safely released, add focused coverage of the production `vabes-audio-setting` listener/call site using a fake event/player: verify draft 0.8→0.2 updates the same active player, a status poll cannot replace an active draft, and zero silences/cancels without resynthesis or replay. Keep browser SpeechSynthesis and native capability as separately reported host checks. Preserve the single audio owner and current shell changes; no provider calls, restart, or runtime claim.
