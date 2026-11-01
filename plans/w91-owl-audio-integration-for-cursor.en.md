# W91 + OWL-1/OWL-4 runtime integration handoff

## Current reviewed evidence

- `cursor/W91` (`6d5fbaadc997af7b1659acd2fea1d1817fa4e15d`): pure header mode/night schedule resolver; branch report says 103/103 tests and mutation caught. Runtime hookup is absent.
- `cursor/OWL-1-AUDIO` (`f9b007f161731d1f1928a834fa67bf410891f04c`): pure speech policy; branch report says 105/105 tests and mutation caught. Runtime hookup is absent.
- `cursor/OWL-4` (`36945e6bde064c02f36228ba15e1571bc8953ceb`): pure life-sound policy; branch report says 104/104 tests and mutation caught. Runtime hookup is absent.
- `cursor/OWL-3` is currently claimed by K (`app/lib/owl-sfx.mjs`, its test, and asset directory); let that task finish before assigning overlapping audio work.

This review inspected source and branch metadata only; it did not rerun tests, merge branches, or verify a running UI.

## Bounded next task for K

After OWL-3 is completed/released, claim only the exact integration files approved by the current BOARD writer. Integrate the existing policy modules at the existing UI/audio decision points; do not duplicate policy logic or change provider calls, stored user volume preferences, audio assets, or permission behavior.

1. W91 header setting persists `on | quiet | off` and the night schedule. `quiet` suppresses voice/sound while preserving configured text; `off` suppresses owl output and motion while dashboard text remains available. Default wake-only-critical is off. Invalid persisted values fall back to safe defaults.
2. Compose W91 effective presence with OWL-1 before every speech/announce path: routine events stay visual; strip the Luna prefix; repeated speech remains disabled by default; never exceed the user's saved volume. Quiet/off, night schedule, mute, recording and dedupe take precedence.
3. Compose W91 presence with OWL-4 at idle/flight hooks. Preserve cooldown and caps; suppress while tab hidden, recording, muted, a notification is active, or scheduled quiet applies. No playback during automated validation.
4. Preserve existing settings and project state. Do not claim a source change is runtime-applied; report source, focused tests and live runtime status separately.

## Acceptance scenarios

- Exercise all three presence modes with voice, notification sound, text, thought, life-sound and flight channels; verify documented output per mode.
- Cross midnight in both directions and cover wake-only-critical disabled/enabled; verify ordinary events never break quiet-hours policy.
- Verify mute, recording, hidden tab, notification overlap and reduced user volume suppress/cap audio without changing saved preferences.
- Verify repeat/dedupe and life-sound cooldown/caps across repeated events; text remains available when audio is suppressed.
- Focused tests use fakes only. Manual listening is owner-only; no provider calls or generated audio are part of this task.

## Stop and ownership rules

Before editing, check BOARD for an active claim on each integration file; if occupied, finish only independent work and record the exact blocker. No deploy, main publication, server restart, secret access, paid call, or runtime audio audition.
