# Current speech owner and release-cue integration seam

20 November 2026, Asia/Singapore. Continuation of `e9a826c26afa854def13715dff8e92c02fc5a9e5`. Owned sound adapter/fixtures only. Shared dashboard, message playback and navigation files remain read-only.

## Result

20/20 focused checks passed and were independently rerun 20/20. This is 13 self-contained adapter tests plus seven explicit checks of the current voice-on-R2 page. Six of those seven are positive ownership/lifecycle traces across both navigation modes; one reproduces the still-missing publisher in the unchanged page. The prior composed/staged evidence probes also passed 22/22 after the fixture changes.

The owned adapter now consults `getSpeechState()` on every speech callback when that getter is supplied. A late `idle/error` from a replaced outer client cannot unmute cues while the current client is preparing/playing. A late `preparing/playing` from a replaced client cannot suppress a currently idle owner. Missing/throwing current state remains quiet. Callers without a getter retain the earlier event-payload behavior. Mount and persisted restore use the same path without reading the getter twice.

Two new regression tests failed against `e9a826c` before this change. A stale `idle` while the current getter still returned `playing` produced one cue. A stale `preparing` while the getter returned `idle` prevented an eligible cue. Both pass with the owned fix. This is a reproduced outer-owner contract gap. The current local/paid clients already filter stale internal sessions, so this evidence does not assert a race inside those clients.

## Current pinned composition

- UI R2 source `77db910d3abb1c2f0789acbc80c461eaa00b58ef`, evidence tip `9f9de2f…`, source pin `e638982e…`.
- Voice recheck `19ac6f2e76d960b5f98c237c660808c81b78e4fd`, derived from the voice navigation candidate `3ccb668`.
- Exact page `.worktrees/codex-voice-cpu-playback-1/.tmp/voice-project-nav-recheck-1120/revised/candidate.voice.html`.
- SHA-256 `0d96819df7a49e95e50510aa2f6d81c6a05d1f1689653bec96e9c8981a0f965e`.

The explicit probe refuses a different page hash. The fixture extracts that page's actual cached message factory and stop/play functions, and the actual parser/setSec/hash listener. The current getter reads the live lexical `CHAT_MESSAGE_AUDIO.playback`; the fake device fixture no longer stands in for that state. UI return/render helpers are boundary mocks.

## Verified traces

Both `ui.projectNavV2=false` and `true` execute these traces through the current source copy and actual owned adapter.

| Input | Observed output |
| --- | --- |
| Existing release count, actual local preparation, then new counts during playback | Zero cue starts while the current client is preparing/playing |
| Late stale-owner idle/error callback during current playback | Zero cue starts and zero policy evaluations for the consumed releases |
| Current speech cancellation, then the same old count | No delayed replay |
| Late stale-owner playing after current client is idle, then a new eligible count | One new cue, one policy evaluation, no legacy ordinary playback |
| Navigate Vabes project → another project → Back → Chats, reinstall repeatedly | One owned status/settings/gesture/pagehide subscriber throughout |
| Non-persisted pagehide and new VM/page at the saved hash | Previous subscribers removed, current-count baseline silent |
| Reload baseline, lower stale count, restored count | Silent, followed by exactly one cue for the next higher eligible count |
| Actual staged navigation during local speech | Real cached message client cancels; consumed release stays silent and a future eligible release may cue |

Legacy mode canonicalizes its return to `#chats`, while the newer mode retains `#chats:vabes`. This evidence accepts the current owner source's route contracts and checks sound subscription lifetime. It does not claim named-chat identity or menu acceptance for the navigation owner.

The history, devices and transport are synthetic. Audio uses fake Web Audio sources and fake Audio elements. Local transport is an in-memory `/api/tts` response. There are no real models, provider requests, physical audio output, runtime changes or cycle operations. These are browser-cue ownership checks; native-widget acoustic behavior remains with its audio owner.

## Exact required UI wires, schema unchanged

Keep one sound adapter for the page, outside project or route rendering. The current cached client getter is an authoritative source, not a captured previous-client reference.

```js
const events = mountChatEventSounds({
  document, window,
  getSettings: () => globalThis.VabesDashboard?.status,
  getSpeechState: () => CHAT_MESSAGE_AUDIO?.playback || { state: 'idle' },
  decideNotification: decideOrdinaryRelease,
  soundOptions: { assetBase: approvedChatCueAssetBase },
});
```

The voice owner supplies `onPlayback: event => events.onSpeech(event)` on the cached message client. The getter is synchronous and reads the current owner on each callback. This prevents old-owner callbacks from deciding whether the current owner is speaking. Callbacks still provide the transition timing needed to stop an active cue promptly.

The composition owner keeps the already-published snapshot contract unchanged: `vabes-status-snapshot` with `{snapshot, ordinaryReleaseEligible, audioOwner}`, or the same detail passed to `events.observeStatus`. Publish every valid snapshot so source progress is consumed before eligibility/ownership/mute/speech/policy gates. Delegate the legacy ordinary success sound to the single new path. Important alerts remain on their existing route. Load the module/dependencies/assets and the explicitly approved synchronous notification policy before the first status update.

The original current page still contains no snapshot publisher or sound adapter mount. With only the listener mounted in the disposable harness, the actual unchanged source yields zero new cue starts and one legacy success call. Positive tests inject the published publisher/delegation/callback wires into a copy. These are exact integration requirements, not changes to the working dashboard or the voice owner's source.

## Reproduce

From `.worktrees/codex-chat-sounds-1119`.

```powershell
node --test app/lib/chat-event-sound-adapter.test.mjs docs/audit-2026-11-11/evidence/CHAT-SOUNDS-1120-speech-ownership.probe.mjs
```

Expected 20 pass, 0 fail. The explicit probe requires the pinned sibling worktree artifacts; the adapter's 13 unit tests are self-contained. The task's BOARD handoff carries the resulting revision and is addressed to the current UI composition and voice-navigation owners. Working-page wiring, actual browser/hearing acceptance and their independent navigation scope remain with those owners.
