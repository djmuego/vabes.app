# EVENT-SOUNDS SND-2 boundary fix review

- Reviewed at: 2026-11-05 04:24 +07 (2026-11-04 21:24 UTC; system clock checked).
- Candidate: `cursor/EVENT-SOUNDS-SND-2` at `741b8d150ce21eac07bb4a489ff324a61094edf5`.
- Evidence: READY line at BOARD 2290; exact worktree HEAD; commit diff against prior SND-2 candidate; `app/lib/sound-mute-policy.mjs` and its focused tests; canonical spec `D:\project\vabes.app\plans\event-sounds-for-cursor.en.md`.
- Verdict: SCOPED GO for the `until_morning` local 08:00 boundary behavior.

## Finding

The mute deadline is the next local 08:00 at or after the start time. Using `>` to advance the target means a mute begun exactly at 08:00 expires immediately, consistent with the comment and intended boundary. The added regression covers 07:59, 08:00, and 08:01 and checks expiration at 08:00. The change is limited to this helper and its tests; it does not implement sound pack, widget/UI wiring, or runtime delivery.

## Limits and next step

Static source review only; READY reports 18/18 focused and 115/115 npm tests, not independently rerun. No runtime, audio, widget, or visual verification. K may continue the next bounded SND-2 sound-pack/UI slice only after exact file-claim check; owner listening/selection remains GO + VISUAL, and live wiring remains gated by ENGINE-INTEGRATION.
