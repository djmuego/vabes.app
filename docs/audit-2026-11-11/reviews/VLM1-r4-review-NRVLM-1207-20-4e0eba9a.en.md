# Review NRVLM-1207-20 — VLM1 round 4 (head 4e0eba9a, codex/night-VLM1-r4)

Reviewer: Claude (night). Base compared: c6fd2cc8 (round 3).

## Verdict: GO (with limits below)

## Scope checked
- `app/index.html` (+9/-5): embedded `createChatsVoiceLatencyTracker.finish` now calls `reset()` synchronously before `await request(...)`, so turnId is consumed before the await (B2). Matches `app/lib/chats-voice-latency.mjs` (reset at line 106 before the await) — source/embedded parity holds.
- `getChatsTtsBridge` onPlayback: `preparing` marks `ttsRequest` only when `lat.turnId` exists (B1): several `preparing` chunks no longer open or re-open a turn, so one row per turn.
- New `app/lib/chats-voice-latency-playback.test.mjs` (14 tests, source + embedded, real page bridge via vm, real TTS client with fake speech/HTTP).

## Run
- `node app/lib/chats-voice-latency-playback.test.mjs` — 14/14 pass.
- `node app/lib/chats-voice-latency.test.mjs` — 7/7 pass (S1–S3 pins intact).
- Mutation: remove `&&lat.turnId` from the `preparing` branch in index.html → 8 of 14 red (multiple-preparing x3 and no-recognition, both source and embedded). Restored, tree clean.

## Not run
- Mutations M1, M3, M4, M5 (definitions not re-derived), and the embedded reset-order mutation; full `npm test` suite (free RAM 3.5 GB < 4 GB).
- No real browser/audio run.

## Notes
- Embedded finish: `serverDurations = null` removed because `reset()` clears it (line 36 in the source; embedded copy assumed equal — covered by the embedded tests).
- Test-only change in `planning-architect-cli.test.mjs` is already in the base range, not in this round's diff.
