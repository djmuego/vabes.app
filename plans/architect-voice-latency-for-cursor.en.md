# W111 — Architect voice call: long delay before speech (owner 01.11) — P0

Owner: in a voice call with the architect owl in Vabes, the reply audio starts with a long delay; in the Luna project (D:\project\AI-Assistant-Luna) there is no such delay.
1. Measure per stage with timestamps in the log (no secrets): end-of-speech detected → STT text ready → LLM first token → first sentence complete → TTS request sent → first audio byte → playback start. Repeat 10 calls; report median/p90.
2. Compare with Luna's pipeline (read its code; do not copy secrets): streaming LLM, sentence chunking, streaming TTS endpoint/model, VAD silence threshold, audio player buffering.
3. Likely causes to check: waiting for the full LLM answer before TTS; non-streaming TTS or slow model; long VAD end-of-speech timeout; TTS request per whole text; extra hops through the monitor server; cold audio context; W91 policies blocking/serializing speech.
4. Fix: stream LLM → split into sentences → stream TTS (low-latency model) → start playback on the first chunk; keep W91 quiet/volume rules. Target: first audio ≤ 1.2 s after the owner stops speaking (p50), ≤ 2 s p90.
PASS: timing report before/after; tests for chunking and cancel-on-barge-in; owner live call.
