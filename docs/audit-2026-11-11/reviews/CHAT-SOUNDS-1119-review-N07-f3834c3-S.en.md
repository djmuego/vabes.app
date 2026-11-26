# CHAT-SOUNDS-1119 (N07) review - f3834c3 - Lane-S

Head `f3834c3cbf0146ceff97352f63c1ebefdd8784f9`, base `5f97c9c…` (BASELINE). Reviewer worktree `.worktrees/_review-B`, HEAD verified before the runs. Offline only.

| Scope item | Where | Result |
|---|---|---|
| Actual mic-ready only (no optimistic) | `chat-interaction-sounds.mjs` `microphoneReady` needs `ready === true` + per-session id; hook placement documented in plan (native `onstart`, local `op:start` ack) | OK; the hook itself is the VOICE-1 owner's, not in this head. Mutation: gate removed -> test 2 fails |
| Confirmed send only, deduplicated | `messageAccepted` needs `accepted === true`, `seen` by `cue:id` | OK. Mutation: `seen.add` removed -> tests 1,2,3,5 fail |
| Deduplicated notification, existing policy owns decision | `notification()` consumes `decision.play` in `SOUND_CLASSES` (`sound-events.mjs:3`), never reclassifies; non-new ids seeded silently | OK |
| Volume / mute | `level()` = `enabled && volume` x 0.5; `getSettings` = `VabesDashboard.status()` really exposes `enabled`, `volume: volumeDraft ?? volume` (`owl-dashboard.js:337`); `vabes-audio-setting` event exists (`owl-dashboard.js:48`, same effective shape as `buildAudioSettingDetail`) | OK; live slider draft and mute stop the active cue (`syncSettings`) |
| No autoplay / no resume from events | resume only in `prepare()` from trusted pointerdown/keydown; mutation: resume in `playOnce` -> test 1 fails | OK |
| Hidden page, overlap, dispose | `isHidden`, `active` -> `busy`, `disposed` guards. Mutation: hidden check removed -> test 6 fails | OK |
| Separate from the local voice worker | module is Web Audio only, no worker/provider/timer/filesystem | OK |
| Assets | three WAVs, measurements test (duration, silent edges, below -21 dBFS) passes | OK |

## Tests (own worktree, head f3834c3)

- Focused (adapter + sound-events): 21 / 21.
- App suite in `app\`, Node 24, machine slot: 1582 tests, 1578 pass, 0 fail, 4 skip. Control (BASELINE 5f97c9c): 1572 / 0 / 4; +10 are this head's new tests = 0 net-new.
- Four mutations (dedupe, hidden, resume-in-event, unconfirmed gate), each reverted (`git status` clean); each is caught by a named test.

## Non-blocking notes (for the owner of the integration)

1. `status().presentation.audioOwner` can be `'native'` (widget owns sound). The adapter ignores it, so with the native widget connected a browser cue would play in addition. The plan does not say which owner wins; the integrator must gate on `audioOwner === 'browser'` or accept it deliberately.
2. A mic or send event that arrives before assets are prepared is consumed (`seen`) and dropped by design; acceptable, documented.
3. Hooks are not wired in this head; acceptance of real mic-ready / accepted-send timing and of the owner's hearing stays owner-present.

VERDICT: GO f3834c3cbf0146ceff97352f63c1ebefdd8784f9
