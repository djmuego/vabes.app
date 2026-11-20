# CHAT-SOUNDS-1120 route, background and retry handoff

20 November 2026, Asia/Singapore. Follow-up on `b94a21a`. N07 independently approved the original `f3834c3` cue adapter on 19 November. This candidate adds one isolated ordinary-release source observer and extends only owned fixtures/tests. Shared page/runtime, project interior, voice playback, Cyber and character implementation remain read-only.

## Verified outcome

Combined actual-source wiring and route tests passed 26/26 against current primary source. This comprises the earlier 15 wiring tests and 11 new route/source cases. An independent read-only agent reran the 26/26 set against primary and found no blocker in the observer. One of those new cases deliberately records a defect in the unguarded source. It is a reproduction, not production acceptance. Guarded-source cases then demonstrate that the isolated observer prevents it. Cue assets, demo rendering and provider requests were outside this run.

The guarantee is **at most one permitted cue per confirmed event**, within one page-scoped cue instance and ordinary-release observer. Mute, hidden page, busy audio, policy denial and unavailable audio intentionally consume or suppress events. A new explicit send with a new saved message ID is a new action, even if the text is identical.

| Actual source path / input | Result |
| --- | --- |
| Pending send on Codex, switch route to Cursor and another dialog, old reply completes | One send cue keyed to the captured original `chatId:messageId` |
| Sender rerender/retry delivers same persisted acknowledgement | No second cue on the shared page sink |
| Different chat, same local message ID | Distinct confirmed action, one additional cue |
| Same text saved as a new message | Distinct confirmed action, one additional cue |
| Muted, zero-volume or hidden background completion, then visible retry | No delayed replay of that persisted acknowledgement |
| Failed background request followed by accepted retry | Failure silent; first successful acknowledgement may cue once |
| Same release snapshot across Home/header route boundaries | No repeated ordinary-release cue |
| Offline/reconnect and route-local notification wrapper remount | Silent reconnect snapshot; shared cue instance suppresses previously seen release ID |
| Native-owned ordinary release, then browser handover | No immediate browser replay |
| Release seen while muted, hidden or native-owned, followed by counter rewind/replay | Shared release observer consumes it before audio ownership and policy; no replay |
| Day rollover, stale packet or invalid counter/time | First snapshot for each observed day stays silent; older packets and invalid inputs are refused |

The sink is a disposable fake AudioContext. Actual source copies of the page factory, submit function and notification classification/update flow execute in memory/VM. Storage, request completion, visibility, route ownership and sound backend are synthetic boundaries. These route/channel changes are fixture state changes, not actual browser navigation. A visible page showing another chat can emit one cue for an accepted background message; switching back does not create another cue.

## Notification source defect and isolated correction

Current `app/owl-dashboard.js` computes an ordinary release from `releasesToday > lastReleases` and overwrites `lastReleases` on every snapshot. Reproduction through its actual update code is deterministic.

```text
First snapshot, count 5   -> silent baseline
Stale/lower snapshot, 4   -> lastReleases becomes 4
Restored snapshot, 5      -> source publishes a false new release
```

The baseline release ID was never delivered to the cue adapter, so ID deduplication alone cannot prevent this false positive. A repeated ID that was already heard is suppressed, but the silent-baseline case is distinct. Route-local policy recreation can also let repeated source callbacks consume cooldown state before adapter deduplication.

`app/lib/chat-release-sound-source.mjs` adds a pure page-lifetime observer. It validates the server snapshot timestamp and integer count, ignores timestamps older than its latest observation, seeds the first snapshot of each local calendar day silently, and remembers the highest count for each observed day. Only a higher same-day count produces `isNew: true`. Its `release:<day>:<count>` ID matches the current dashboard's ordinary-release identity and stays independent of route/project selection.

Every status snapshot must be observed before mute, hidden, native ownership, rendering or sound-policy branches. Observation consumes the source event. An eligible event can then proceed through the existing sound policy and cue adapter once. Nothing is queued or retried after a refusal. The observer does not fetch, persist settings, emit DOM events or play audio.

A decreasing same-day aggregate remains suppressed until it exceeds the observed high-water mark. This is a deliberate source rule for the current cumulative release counter. A future legitimate same-day counter reset requires an explicit source epoch/event ID contract from the publisher. A backward server clock is treated as stale until timestamps catch up. These are integration assumptions, not evidence of immutable per-release server events.

## Exact verified integration seam for the page owner

Create and retain both objects once per page, outside route rendering.

```js
const releaseSounds = createOrdinaryReleaseSoundSource();
// VabesChatSounds is the existing candidate adapter, mounted once for the page.
```

At the existing dashboard's `update(data, nextLang)` entry, after handling absent data, observe every valid snapshot. Preserve the observer when `update(null)` resets the dashboard's UI baseline.

```js
const releaseSoundEvent = releaseSounds.observe(data);
```

At the existing ordinary-release branch, before evaluating its sound policy, require matching source identity. Use this branch as the single playback owner for the event.

```js
if (releaseSoundEvent.isNew && releaseSoundEvent.eventId === eventId && !nativeAvailable()) {
  const decision = decideOrdinaryReleaseOnce(data, eventId);
  VabesChatSounds.notification({ eventId, isNew: true, decision });
}
```

`decideOrdinaryReleaseOnce` is an explicit owner integration point. Current primary still has no `applySoundEvent` runtime call. The fixture supplies the real pure policy with controlled test settings. The production owner must supply authorized quiet hours/project/cooldown policy. Replace the ordinary success sound at this branch when choosing the new cue, so the old browser sound does not also play. Important alerts remain on their existing path.

The fixture observes snapshots unconditionally and applies the new-source identity check before policy evaluation. Its guarded cases prove the seam against the real update flow, including muted/hidden/native ownership transitions. No dashboard delta is applied here.

The original confirmed-send hunk remains unchanged in `CHAT-SOUNDS-1119-hook-handoff.patch`. It runs after explicit `r.ok === true`, before the changed-dialog early return, using captured `chatId:messageId`. Do not rekey acknowledgements with the current route or create a fresh cue adapter on each render. Native mic readiness and embedded-hub rebuild remain with `VOICE-1`/the shared-page owner. This source observer does not alter microphone or message playback behavior.

## Checks and review boundary

Run from `.worktrees/codex-chat-sounds-1119`.

```powershell
$env:CHAT_SOUND_PROOF_SOURCE_ROOT = 'D:/project/vabes.app'
node --test app/lib/chat-sound-hook-proof.test.mjs app/lib/chat-sound-route-proof.test.mjs
```

Observed result is 26 pass, 0 fail, 0 skip. The unguarded-source reproduction asserts the known false-positive output, while the guard tests assert silence and correct later event delivery. Existing cue assets, `f3834c3` adapter and the 16-line owner hook proposal remain unchanged. The new source observer needs independent source review and owner wiring before runtime acceptance. Primary HTML/dashboard and the concurrency/project-interior/voice-playback candidates were inspected read-only or left with their owners.
