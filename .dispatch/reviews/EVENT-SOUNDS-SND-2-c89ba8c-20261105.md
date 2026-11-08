# EVENT-SOUNDS SND-2 mute policy review

- Decision time: 2026-11-05T03:45:43+07:00
- Verified candidate HEAD: c89ba8c5caf9406a2537c1026d17510f1e07e2b0 (cursor/EVENT-SOUNDS-SND-2)
- Verdict: NO-GO for this candidate.
- Reproducible source defect: nextMorningEightMs documents the next local 08:00 at or after the input time, but at exactly 08:00 its comparison advances the target to the next day. A mute started exactly at 08:00 therefore lasts 24 hours, although the documented boundary has already been reached. READY tests cover 22:00 to next morning, not exactly 08:00.
- K next: in app/lib/sound-mute-policy.mjs, make the exactly-08:00 boundary expire at the current 08:00 instant; add boundary coverage for 07:59, 08:00 and 08:01 (08:01 should target next day); submit a newer READY SHA. Keep this slice pure; no UI/widget wiring or runtime claim.
- Evidence provenance: READY reports 17/17 focused sound tests and 114/114 npm, with an important-only mutation check; not independently rerun. Static review only. UI, widget integration and live audio remain unverified.