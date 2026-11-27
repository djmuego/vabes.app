# Current project composition: confirmed chat event sounds

20 November 2026, Asia/Singapore. Task `CHAT-EVENT-SOUND-COMPOSITION-1120`, based on sound adapter `5425d197f21c49f2390a5379a2952e60047288f0` in `codex/chat-sounds-1119`. This candidate adds three isolated fixture/evidence files; the approved adapter, shared page, voice engines, assets and live settings are unchanged.

## Result and exact inputs

**70/70 focused checks PASS; independent final review and rerun 70/70, exit 0.** Thirteen self-contained adapter tests plus 57 explicit composition cases. The latter comprise 48 positive wired cases, four absent-wire reproductions and five deliberate negative controls. Positive source wiring exists only in disposable VM strings. This is an integration handoff, not working-page or acoustic acceptance.

| Exact input | Repository-relative path | SHA-256 |
| --- | --- | --- |
| Accepted project cold-feed UI `4efa3790901b3d18a1a81b0e621885d5417f1958` | `.worktrees/codex-project-interior-1119/.tmp/project-composition-1120/cold-feed/verified/index.html` | `6862c5d05ff89c33e98cdfe5f2250d6eb6bbbc630bf2b17a31f991c503fdc251` |
| Voice overlay `542b06f800656437994734f4e8ee4c11f0ac4b93` on that UI | `.worktrees/codex-voice-cpu-playback-1/.tmp/voice-overlay-composition-1120/ready-stage/candidate.voice.html` | `e08757b617b9356e12b70882f4d515104d292bbfd80eb8586c3b6326d65915e3` |
| New navigation-context READY `5522d023b3f327620587e720141640d31a683e30` | `.worktrees/codex-project-interior-1119/.tmp/project-composition-1120/nav-context/verified/index.html` | `2a1b9df97aeb15623d58bd9cdde027f1faaefeca0690b3ea3e3f648389c0a0cf` |
| Same owner's published voice-on-navigation composition | `.worktrees/codex-project-interior-1119/.tmp/project-composition-1120/nav-context/voice/index.html` | `844e8921c340a5ef5bfef63e30fac7d45b533065d4224d9b0de4f739aa6e501c` |

All four immutable pages contain zero occurrences of `VabesChatSounds`, `onMicrophoneReady`, `vabes-status-snapshot` and `mountChatEventSounds`. With the actual adapter prepared but the original source functions unchanged: committed send and actual microphone start produce zero new cues; a fresh release produces zero new cues and one old legacy success request. This explicitly reproduces the missing-source integration gate. The last two inputs were added when the UI owner published its new READY during this task, retaining the accepted cold-feed inputs as regressions.

The original voice overlay has its own scoped navigation NO-GO on BOARD: native Back from address-entered voice settings under navigation V2 loses a valid custom named-chat identity. The newer navigation-context candidate addresses that path, but independent review recorded a separate flag-off named-chat return failure. These sound checks neither accept those contracts nor claim them fixed; navigation acceptance remains with its owners.

## Executed checks

Both navigation flags run on all four exact inputs. The actual full `submitProjectPlanningMessage`, current busy/visibility helpers, `getChatsVoiceController`, embedded controller/local-recognition modules, call TTS client/integration and `getChatsTtsBridge` execute. Existing staged fixture executes actual notify/update, route parser, setSec/hash handler and message playback/client code. All use the same prepared production event adapter and tracked Document/Window.

| Boundary | Observed fake audio result |
| --- | --- |
| Optimistic saved row; unresolved architect request; busy repeated submit | Zero starts; one request remains pending |
| Explicit `r.ok === true` plus persisted message ID | One `message-sent-soft.wav` start |
| Completion after switching project | One cue for original request; its captured project remains Vabes |
| Same persisted chat/message ID delivered again after returning | No additional cue |
| Failed, null or ambiguous response; storage failure; passport-only `/memory` path | No additional cue |
| Recognition launched but actual `onstart` absent | Zero mic starts |
| Actual native `onstart`, duplicate callback and automatic recognizer rearm | One `mic-ready-soft.wav` for the explicit controller generation |
| Stopped recognizer's late callback | Silent |
| Next explicit start or new controller at generation 1 | One new cue; factory UUID separates controller namespaces |
| Local media and running capture graph before STT acknowledgement | Silent |
| Accepted nonempty local STT session ID | One mic cue |
| Release baseline, duplicate/receding/restored count, project switch and synthetic Back | One cue only for the new high-water release; one policy call |
| Repeated page mount attempts | Same adapter object; one snapshot/settings/gesture listener and one Window lifecycle listener each |
| Persisted hide, suppressed new count, restore and replay | Suppressed count stays silent; next eligible release plays once |
| Normal teardown | Owned snapshot and Window pagehide listeners removed |
| Master mute across send, mic and release, followed by unmute/replay | Silent; only a future ID sounds, saved master volume preserved |
| Actual message or call playback preparing/playing | Confirmed mic/send/release actions stay silent; no delayed replay after cancel |
| Stale idle/error callback while either current speech pipeline plays | Silent; getter remains authoritative |
| One real speech client goes idle while the other still plays | Silent until the other also stops; only a future action sounds |

Send confirmation is **request completion**, because that is the existing authoritative `r.ok` boundary. This does not prove immediate server receipt. Retry coverage means busy duplicate submit and repeated delivery of the same persisted ID; it does not simulate the request owner's full HTTP retry mechanism.

Five intentionally unsafe variants demonstrate that the probe detects wrong wiring: (1) publisher plus retained legacy ordinary playback yields one new cue and one legacy request; (2) a manually added independent second snapshot consumer yields two listeners and two cue starts; (3) a message-only speech getter allows a cue during actual call playback; (4) optimistic row insertion sounds before acknowledgement; (5) optimistic `rec.start()` sounds before actual readiness. These are counterexamples, not defects alleged in the unchanged page. The real singleton itself refuses repeated mounts on the same Document.

## Minimal owner handoff

The shared page owner performs these wires under its own exact claim. Do not mount from render/route/report functions. Load the module and approved dependency/asset closure once, after the cached speech variables are declared and before user actions/first status update. The fixture uses an in-memory sound policy; production still requires the owner's authorized synchronous policy and approved cue asset base.

```js
function currentChatSpeech() {
  const states = [CHAT_MESSAGE_AUDIO?.playback, CHATS_TTS_BRIDGE?.playback];
  return states.find(state => ['preparing', 'playing'].includes(state?.state)) || { state: 'idle' };
}
const events = mountChatEventSounds({
  document, window,
  getSettings: () => globalThis.VabesDashboard?.status,
  getSpeechState: currentChatSpeech,
  decideNotification: decideOrdinaryRelease,
  soundOptions: { assetBase: approvedChatCueAssetBase },
});
globalThis.VabesChatSounds = events;
```

**This aggregate getter supersedes the earlier message-only getter for whole-chat exclusivity.** Read both CURRENT cached clients on every invocation, never a captured previous instance. Add `events.onSpeech(event)` to BOTH the actual message `createMessagePlayback` callback and the existing call `getChatsTtsBridge` callback, preserving the latter's existing error/UI updates. The current getter remains authoritative when any old client's callback arrives.

Keep the existing source contract: publish every valid `vabes-status-snapshot` with `{snapshot, ordinaryReleaseEligible, audioOwner}` or call `events.observeStatus` directly. Publish baseline and ineligible observations too, before ownership/mute/policy exits. Delegate the old ordinary success playback exactly once; preserve native and important-alert ownership. Calling both owners duplicates playback, as the negative control demonstrates.

At the current unique request catch anchor in `submitProjectPlanningMessage`, before the changed-dialog return:

```js
if (r?.ok === true && messageId) {
  try { events.messageAccepted({ messageId: chatIdentity.chatId + ':' + messageId, accepted: true }); } catch {}
}
```

The microphone owner adds optional `onMicrophoneReady({generation})` only at actual guarded `rec.onstart`, clears it on teardown, and forwards local readiness only after media, running graph and an accepted nonempty STT session ID. Forward actual native-fallback start as well. The page factory allocates one UUID per controller instance and sends `events.microphoneReady({sessionId: uuid + ':' + generation, ready:true})`. Automatic recognition rearm retains that generation. The exact disposable transformations are in `actionSources` in the new fixture; reconcile the module sources and rebuild embedded hub parity under the source owner's claim.

## Replay, provenance and limits

From `.worktrees/codex-chat-sounds-1119`:

```powershell
node --test app/lib/chat-event-sound-adapter.test.mjs docs/audit-2026-11-11/evidence/CHAT-EVENT-SOUND-COMPOSITION-1120.probe.mjs
```

The explicit probe requires all four pinned sibling compositions. The reused staged fixture also eagerly checks historical navigation `980d439` / `45efa971` and message modules `e5cd789`; the old hook helper reads its historical source files. Those inherited artifacts are replay dependencies, not attribution of the new action sources. This probe deliberately lives outside default `app/lib/*.test.mjs`; it is not self-contained CI.

Current embedded controller, local recognition, TTS and call integration text is extracted directly from each byte-pinned page. The independent audit verified normalized embedded hashes `c9a8a0ca…` (controller), `7b94db87…` (local recognition), `2d85c9da…` (TTS client), `8c37ca54…` (integration), equal to the existing module texts with import/export wrappers removed. Final fixture SHA-256 `8ec06988cb09246b3f059dc9c533c40ff8588d23715cb0951200693ee3c9be08`; probe `3bb59cf8ba1b6c66205c01c3bfba2370f7434f22acb8a7e312850f6737a15026`.

There are two VM globals sharing one event target/adapter, not a complete browser page. Rendering, storage, active project/chat identity, backup and request boundaries are mocked. Back and BFCache events are synthetic; this checks sound lifetime, not native browser or named-chat restoration. The call bridge uses its actual settings parser with only a fake `/api/owl` status response explicitly selecting fake browser synthesis. Local recognition and message synthesis transports are in memory; uncontrolled fetch throws and paid synthesis is forbidden. No physical microphone/audio, model, network endpoint, live settings/provider/cycle, process restart, merge or deployment is used or changed.

**Fixture/evidence DONE; shared-page integration BLOCKED on the owner wires above.** No change to the production adapter is required by these checks. Final working-page behavior and hearing acceptance remain owner/runtime verification after integration.
