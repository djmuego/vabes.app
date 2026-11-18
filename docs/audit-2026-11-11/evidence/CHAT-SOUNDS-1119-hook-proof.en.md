# CHAT-SOUNDS-1119 confirm-only wiring proof

19 November 2026. Manual owner follow-up on `439baa7`, source cues still `f3834c3`. N07 keeps its scheduled C/S independent review. This slice adds a disposable actual-source fixture, 15 wiring tests and a small owner patch. Shared files are read-only inputs. No cue asset/demo tests are counted in this result.

## Outcome and exact scope

PASS for the proposed source-to-cue connections in isolation. Current unmodified entry points demonstrably produce zero new cue starts. The proposed native/local readiness callbacks, actual page factory subscriber and accepted-send statement drive the existing cue adapter into a fake AudioContext sink. The real dashboard classification, incident ledger and first-seen update code drive an ordinary-release notification seam. No test starts a microphone, performs a network request or plays real audio.

15/15 wiring tests passed against current primary sources. The same suite passed from the isolated checkout. The two existing primary voice/local-recognition regression files passed 14/14 when run against temporary proposed modules. Three deliberately incorrect wiring mutations were detected. An independent read-only agent reran the final 15/15 against primary and found no core blocker.

This proves proposed wiring with disposable capture/transport/audio boundaries. It does not establish that the working page is connected. Static assets, a page-level cue instance, embedded-source rebuild, current shared-file reconciliation, notification playback ownership and real device acceptance remain integration gates.

## Reproduce the focused proof

From `.worktrees/codex-chat-sounds-1119`.

```powershell
node --test app/lib/chat-sound-hook-proof.test.mjs
```

To inspect current primary source instead of this checkout's baseline, set the variable only in the disposable test shell.

```powershell
$env:CHAT_SOUND_PROOF_SOURCE_ROOT = 'D:/project/vabes.app'
node --test app/lib/chat-sound-hook-proof.test.mjs
```

The fixture reads four source files and validates unique hook anchors. Controller/local-recognition modules are transformed in memory and imported as data URLs. The actual `getChatsVoiceController` page factory and full `submitProjectPlanningMessage` execute in `node:vm`. Notification classification and the actual full update flow execute with inert UI boundaries, an absent Cyber object and a fake sound sink. No character implementation or behavior is changed.

The tests drive recognition callbacks, deferred media and STT acknowledgements, deferred request completion and successive status snapshots. They do not call the cue adapter directly with fabricated readiness/acceptance/freshness flags as the test trigger. Those flags are supplied by the proposed actual-source hooks under test. The fake device sink counts `createBufferSource().start()` calls and records the selected cue.

| Actual trigger under test | Fake sink result |
| --- | --- |
| Unmodified voice/page/submit/dashboard paths | Zero new cue starts; ordinary dashboard release still reaches its old audio branch |
| Native launch publishes optimistic listening, actual `onstart` arrives later | Zero before actual start, one mic cue afterward |
| Duplicate start and recognizer auto rearm within one explicit session | One total mic cue |
| Different controller instance at the same generation | Distinct page-factory UUID namespace allows the new session cue |
| Permission denied, aborted start, stale callback | Zero starts |
| Local media acquired, graph running, STT acknowledgement still pending | Zero until accepted nonempty session ID |
| Local STT accepted after readiness conditions | One mic cue |
| Denied media, rejected STT, suspended graph, stop before media or ack | Zero starts; late media is released |
| Native fallback selected | Zero until its actual forwarded start callback; late callback after stop silent |
| Optimistic message saved, request unresolved or duplicate submit busy | Zero starts |
| Authoritative `{ok:true}` response | One send cue for `chatId:messageId` |
| Failed, rejected/timeout, null, ambiguous or local-passport-only result | Zero starts, even where the submit function returns true |
| Response arrives after dialog switch | One cue for the original accepted message before the early return |
| Same persisted message ID accepted again | One total send cue |
| Muted mic/send/notification then re-enable with repeated same event | Zero delayed replay |
| First status snapshot and identical repeated polls | Zero baseline cue, no repeated ordinary-release hook |
| New ordinary release | One notification cue after injected allowed policy decision |
| Cooldown-suppressed decision, muted policy or passive status | Zero new cue starts |
| Important alert | Existing important-notice branch retained; this ordinary-release seam remains silent |

The early-mic mutation invokes readiness immediately after `rec.start()` and fails the pending-start check. The optimistic-send mutation invokes the cue after local row insertion and fails the unresolved-request check. The repeated-poll mutation removes release-count freshness and fails the hook-call count. That final mutation counts callback invocations because policy cooldown and adapter deduplication would still suppress repeated audible starts.

## Smallest owner handoff

The [three-file proposal](CHAT-SOUNDS-1119-hook-handoff.patch) has 16 added lines in the page plus voice/local modules, with no deletions. `git apply --check --ignore-space-change` passed against this isolated checkout. Unique anchors and execution also passed against the inspected current primary. It is a proposed source patch, not a live-apply instruction.

| Proposed hunk | Current owner | Connection |
| --- | --- | --- |
| `app/lib/chats-voice-controller.mjs` | Lane-K `VOICE-1` | Optional `onMicrophoneReady({generation})` from actual `rec.onstart`, with generation/recognition/active/mute/visibility guards and teardown cleanup |
| `app/lib/chats-local-recognition.mjs` | Lane-K `VOICE-1` | Forward readiness after media, running graph and accepted session ID; forward native fallback's actual `onstart` |
| `app/index.html`, `getChatsVoiceController` | Shared page owner with `VOICE-1` / `ARCH-CHOICE-1B` | One `crypto.randomUUID()` namespace per actual controller instance plus generation, routed to the page's `VabesChatSounds` cue instance |
| `app/index.html`, `submitProjectPlanningMessage` | Shared page owner | Cue only for explicit `r.ok === true`, after response/catch and before changed-dialog return, keyed by `chatId:messageId` |

Before use, the owner must instantiate and prepare `globalThis.VabesChatSounds` through the existing sound settings and approved asset route, as described in the earlier handoff. The current response resolves with the architect reply, so this proposal confirms completion-time acceptance. Immediate server acceptance needs a separate authoritative acknowledgement from the request owner.

The page owner must rebuild/synchronize the shared Chats hub after applying module hunks. `index.html` contains embedded controller/local implementations. The patch alone leaves those embedded implementations old. `tools/build-chats-hub.mjs` is the existing build path and remains owned by its current writer. Run the owner's embed/parity checks after reconciliation. This manual slice does not claim or replace that build file.

## Notification seam and specific remaining blocker

There is deliberately no dashboard/character/Cyber patch in this handoff. The notification test replaces only this ordinary-release statement in a disposable copy of the actual update function.

```js
// Existing ordinary-release sound statement inside update.
if (!nativeAvailable()) void audio.play('success', { eventId });
// Tested replacement seam in the fixture only.
if (!nativeAvailable()) confirmNotification({ eventId, kind, data });
```

`notificationFixture` provides the callback and applies the real `applySoundEvent` policy once per fresh ordinary-release event, then passes its result to the cue adapter. Its fixed time and disabled quiet-hour schedule are test inputs for the positive path. A separate muted-policy case verifies refusal. They are not production settings.

Current dashboard runtime has no `applySoundEvent` call. The dashboard owner must supply an authorized policy source and select one playback owner for this ordinary event before integrating the seam. Running both the old success sound and this cue would duplicate audio. Native ownership, quiet hours and important alarms need reconciliation by that owner. The proposed test callback is not an installed production callback. This is the specific remaining notification integration blocker.

## Source and review record

Primary HEAD inspected: `de92a2728f4b33163519af6996c0cb6d666e3d21`. This is a dirty working checkout, so tests read its actual bytes and require unique source anchors. The owner patch was generated from those read-only source texts. The evidence worktree parent is `439baa73c8ac5e5c7e93152d94689de8bb6c054c`.

No shared runtime/HTML/dashboard file was written, and no cue asset was regenerated. This result is source-wiring proof with fake devices and transport. It does not supersede N07 review, runtime-owner claims or separate live acceptance.
