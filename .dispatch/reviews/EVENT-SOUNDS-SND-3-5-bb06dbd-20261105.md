# EVENT-SOUNDS-SND-3-5 review

- Reviewed: 2026-11-05 08:19:34 Asia/Bangkok
- READY SHA / worktree HEAD: `bb06dbd18cfc75cefc9f80af522bc2d94e017736`
- Verdict: **NO-GO** for this exact source candidate.
- Scope: read-only review of the latest SND-3-5 commit and the settings-row data it renders. Worktree was clean at candidate verification. READY reports 2/2 HTML checks and 23/23 focused notify checks; not independently rerun. No settings UI integration, browser rendering, sound playback, network request, runtime, or restart was checked.

## Blocking findings

1. **Claude snippets in every rendered row are incomplete.** `buildSoundNotifyHookSettingsRows()` puts the same generic `type: command` handler object into each row. The HTML builder renders that object unchanged under every event label. It contains no Claude `hooks` event registration and no `Notification` matcher, `Stop`, or `StopFailure` entry. A user cannot copy one row into Claude settings and get the event-specific behavior promised by the handoff. The previous SND-3-3 handoff explicitly required complete per-event registrations.
2. **The reported mutation test does not exercise the HTML guard.** It checks a local poison string against a regex and compares a hard-coded zero to `rowCount`; it never feeds poisoned snippet content through the builder or asserts that `FORBIDDEN_SNIPPET` rejects generated output. Removing the guard would not make this test fail.

The wrapper continues to filter Claude input to fixed identifiers and the generated URL builders constrain destinations to loopback. Those earlier issues are addressed in the current branch. This commit remains source-only and does not provide a visible or audible settings feature.

## Bounded next task for K

After the queued `STATUS-UTF8-WAITING` review is resolved, take one SND-3-5 fix slice after an exact file-claim check:

- Emit complete Claude registration JSON for the four event rows: `Notification` with `permission_prompt` and `idle_prompt`, plus `Stop` and `StopFailure`; keep the stdin filter and loopback restriction.
- Replace the dummy mutation assertion with a real regression that exercises the snippet/HTML rejection path using injected sensitive content.
- Keep this slice source-only. No DOM wiring, live request, sound playback, or server restart.

Evidence: `.dispatch/reviews/EVENT-SOUNDS-SND-3-5-bb06dbd-20261105.md`
