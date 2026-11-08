# Review: EVENT-SOUNDS-SND-3-6

Reviewed: 2026-11-05 08:31:42 +07:00 (2026-11-05 01:31:42 UTC)
Candidate: `cursor/EVENT-SOUNDS-SND-3` at `c370ba18e25fbebbcc1094e67d79b6b661879c3b`.

## Verdict

**SCOPED GO ? source-only approval for the two-file settings embed helper in this commit.** This verdict does not accept the full SND-3 feature, settings UI integration, runtime behavior, or the prior SND-3-5 slice.

## Evidence

- Verified worktree HEAD equals the full candidate SHA. The worktree was clean at review.
- The commit adds only `app/lib/sound-notify-settings-embed.mjs` and its focused test. The helper anchors on the sounds settings panel, wraps one marked block, replaces an existing marked block, and returns unchanged input when the panel or a complete marker pair is absent.
- The new cases cover insertion, repeat idempotence, replacement, missing-panel failure, event-row presence, and a missing-anchor mutation. READY reports 6/6 embed cases, 29/29 focused notify cases, and 159/159 npm tests; these checks were not rerun for this review.
- No settings `index.html` wiring or live/runtime check is included in this commit. No restart or provider call was made.

## Known separate blocker retained

The prior `EVENT-SOUNDS-SND-3-5` NO-GO remains in force. Its current generated Claude snippet is still a generic `type: command` object; it does not register `Notification` with `permission_prompt` / `idle_prompt` matchers, `Stop`, and `StopFailure`. The new embed helper does not change that behavior. The full SND-3 task therefore remains incomplete.

## Next bounded task for K

After `STATUS-UTF8-WAITING` review and an exact file-claim check, implement the SND-3-5 follow-up only: generate complete Claude Code event registration for the four required event cases, then add offline regressions that inspect the generated registration and exercise the sensitive-content rejection against generated output. Preserve loopback-only delivery, identifier-only payloads, and the token placeholder. Submit a newer READY SHA; do not wire to the live settings UI or claim runtime delivery in this slice.
