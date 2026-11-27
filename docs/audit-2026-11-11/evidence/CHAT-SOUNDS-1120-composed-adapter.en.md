# Owned event sound adapter on composed pages

20 November 2026, Asia/Singapore. Follow-up to `7c910388f3e7d5d901db8e96c3ddda7588600f40`. This slice turns the proven listener prototype into owned module `app/lib/chat-event-sound-adapter.mjs`, plus isolated fixtures and evidence. Existing cue synthesis/assets, shared HTML/navigation, composition and message speech sources remain with their owners.

## Result

22/22 new focused checks passed and were independently rerun 22/22. Ten tests exercise the module without sibling-checkout dependencies. Twelve explicit composition cases exercise the actual adapter on three byte-pinned page inputs. Three of those twelve are missing-publisher reproductions, one per source. The other nine verify the proposed source wiring, singleton/stale/refresh behavior, speech suppression and mute. These counts are separate from previous asset/demo acceptance.

`mountChatEventSounds` retains one adapter per Document. It owns the Document snapshot, settings, visibility and gesture listeners and Window pagehide/pageshow lifecycle. New ordinary-release observations are consumed before eligibility, native ownership, mute, visibility, speech or policy gates. Preparing/playing stops an active cue and suppresses new cues. Idle/error permits future confirmed actions. Suppressed IDs/counts never replay later. Saved master settings are read, not mutated.

Normal pagehide disposes the audio context and listeners. Persisted pagehide suspends cues while retaining history and the singleton. Persisted pageshow reads the current speech state and restores eligibility for future events. A new page after reload seeds its first release snapshot silently. BFCache and reload are distinct fixture cases.

The policy callback is explicitly synchronous. Policy refusals and exceptions are quiet. Accidental Promise results are drained and refused without scheduling delayed playback. Initial speech state can be read at mount, but ongoing coordination still requires the owner's actual playback callback.

## Pinned composed inputs

| Input | Location in the canonical repository | SHA-256 |
| --- | --- | --- |
| Published project/report/concurrency `e071de76` | `.worktrees/codex-project-interior-1119/.tmp/project-composition-1120/verified/index.html` | `355f362adba4a8767f25862e3ffe317467431ab617603290eb9a2ca7abfa97f5` |
| Published voice-on-composition `3ccb668` | `.worktrees/codex-voice-cpu-playback-1/.tmp/voice-project-nav-1120/composed.voice.html` | `86b490b37196936a10d9255e225bd9991599c7e8b471e2d16152cfef3d8c6a30` |
| Active R2 owner's immutable replay/monitor handoff | `.worktrees/codex-project-interior-1119/.tmp/project-composition-1120/revised/verified/index.html` | `e638982e9276e4bdf2783486afdf514e7736b5fe2f85b92435d745d0b706a352` |

R2 was ACTIVE during the audit. The composition owner published its exact replay pin on BOARD at 15:42. That permits this read-only sound replay, without treating the draft as final READY or navigation/menu acceptance. No staged file was rewritten. Re-pin and replay when that owner publishes a different final source.

## Focused verification

From `.worktrees/codex-chat-sounds-1119`.

```powershell
# Self-contained module checks
node --test app/lib/chat-event-sound-adapter.test.mjs
# Explicit composed-source replay, requires the pinned sibling worktrees
node --test app/lib/chat-event-sound-adapter.test.mjs docs/audit-2026-11-11/evidence/CHAT-SOUNDS-1120-composed-adapter.probe.mjs
```

Module cases cover one mount, listener cleanup on Window, baseline/duplicate/stale/reload silence, actual preparation/playback suppression, unchanged master volume/mute, persisted hide/show, native and hidden events, policy denial/failure/async refusal, initial speech-state loading, and confirmed microphone/send IDs across speech suppression.

Each composed input runs its actual notify/update, parser, setSec and hash handler in VM. The real message client and local playback code use fake transport and device sinks. `eventSoundFixture` mounts the actual new module. The historical prototype listener remains available only for the earlier evidence path, and is not selected by this composed probe.

Back, refresh and BFCache are synthetic lifecycle/history boundaries. These checks do not establish native browser history, physical audio output, model operation or working-page integration. The staged rendering and identity-return helpers are inert boundary mocks. All audio and `/api/tts` responses are in memory. No model, provider, process control, live endpoint or cycle action runs.

## Exact module API and shared-owner handoff

The page/composition owner loads or bundles the module and its dependency closure (`chat-interaction-sounds.mjs`, `chat-release-sound-source.mjs`, `sound-events.mjs`) before the first status update, and serves the existing cue WAV assets through the approved route. The asset base is an absolute URL with a trailing slash. Required inputs prevent the module from inventing a production sound policy.

```js
const events = mountChatEventSounds({
  document, window,
  getSettings: () => globalThis.VabesDashboard?.status,
  getSpeechState: () => CHAT_MESSAGE_AUDIO?.playback || { state: 'idle' },
  decideNotification: decideOrdinaryRelease, // Required synchronous owner policy.
  soundOptions: { assetBase: approvedChatCueAssetBase },
});
globalThis.VabesChatSounds = events;
```

`messageAccepted` and `microphoneReady` retain the earlier confirmed-hook API. Ordinary-release notifications use `observeStatus` or the single `vabes-status-snapshot` listener so the source watermark remains authoritative. Event detail is `{snapshot, ordinaryReleaseEligible, audioOwner}`. The source must publish every valid snapshot before ownership/mute/policy branches, including baseline and ineligible snapshots. The actual fresh ordinary-release branch supplies eligibility. Important-alert routing remains with its existing owner.

The adapter observes every snapshot first. It permits a browser cue only when both the event owner and current dashboard owner allow browser audio, the page is visible, master sound permits it and speech is idle/error. The normal legacy ordinary success call must be delegated to this one path. A second old browser success sound at the same source would duplicate playback.

The voice owner connects the cached message client's existing callback once.

```js
onPlayback: event => events.onSpeech(event)
```

The speech getter provides initial/restored state; the callback provides ongoing transitions. The module never changes the user's persisted master sound flag or the selected speech provider.

## Exact remaining gates and coordination

BOARD has an INTEGRATION REQUEST addressed to the actual `VABES-PROJECT-COMPOSITION-1120-R2` shared-page owner and `VOICE-PROJECT-NAV-1120` voice owner. Their shared files remain read-only in this slice. The source contract stays compatible with the prior `7c91038` handoff.

All three pinned pages still lack the snapshot publisher and sound mount. With the owned adapter installed only in the disposable harness and no publisher injected, each original source produces zero cue starts and one legacy release call. This is the exact missing-source reproduction. Positive cases inject the same narrow publisher and exclusive ordinary delegation into a copy, then connect the actual speech callback to the module.

Working-page integration therefore waits for that publisher or an equivalent direct `events.observeStatus` call, an approved synchronous policy and asset/module load, exclusive ordinary playback ownership, and the message speech callback. The module itself is isolated source-ready and independently tested. Actual browser/hearing acceptance and final R2 navigation acceptance remain separate owner checks.
