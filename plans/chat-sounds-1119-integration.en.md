# CHAT-SOUNDS-1119 integration handoff

Status: isolated candidate, revision 1. No live apply. Base `baseline/primary-20261118-2200` (`5f97c9c01271607285f67fd26a45d0251ef41116`). New module, tests, WAVs, static demo and reproducible generator only. Existing `sound-events.mjs` and the original two samples were read-only inputs.

## Ownership and assets

`VOICE-1` holds shared call/recognition/controller/build files. `VOICE-CPU-PLAYBACK-1` holds CPU TTS pilot files. Shared HTML, dashboard, widget sounds and character work are excluded from this candidate. The current sound engine accepts five fixed mascot roles and cannot load these new URLs through `VabesSounds.play`.

The page owner should import `createChatInteractionSounds` into its existing client build and serve the three new WAV files through its existing static asset routing. The source default URL points to `brand/agents/chat-sounds-1119/` and works with the standalone static demo. Production routes must supply the correct `assetBase` URL, including a trailing slash. No production route or HTML embed was added here.

Create one adapter per page, outside chat rendering. Preserve the existing settings authority and event policy.

```js
const chatSounds = createChatInteractionSounds({
  getSettings: () => globalThis.VabesDashboard?.status,
  assetBase: new URL('/OWNER_DEFINED_AUDIO_ROUTE/', location.origin),
});
const unlockChatSounds = event => { void chatSounds.unlockFromGesture(event); };
document.addEventListener('pointerdown', unlockChatSounds);
document.addEventListener('keydown', unlockChatSounds);
document.addEventListener('vabes-audio-setting', chatSounds.syncSettings);
document.addEventListener('visibilitychange', chatSounds.syncSettings);
function disposeChatSounds() {
  document.removeEventListener('pointerdown', unlockChatSounds);
  document.removeEventListener('keydown', unlockChatSounds);
  document.removeEventListener('vabes-audio-setting', chatSounds.syncSettings);
  document.removeEventListener('visibilitychange', chatSounds.syncSettings);
  chatSounds.dispose();
}
window.addEventListener('pagehide', disposeChatSounds, { once: true });
```

No new stored setting is needed. The adapter reads the dashboard's effective `enabled` and `volume`, including slider drafts, on each event. Signals use `master * 0.5`. The dashboard defaults to sound off, with a saved volume fallback of 0.5. A trusted pointer/key gesture is required to resume and prepare Web Audio. Event hooks cannot resume it. No pending sound is replayed later if decoding, autoplay, mute, visibility or overlap prevented it. Keep the existing custom sound configuration intact.

## Microphone hook for the VOICE-1 owner

Current primary `app/lib/chats-voice-controller.mjs` publishes `listening` immediately after `rec.start()` around line 186. This is optimistic. `app/lib/chats-local-recognition.mjs` currently does not forward `onstart`. Do not attach the cue to the UI state label.

Add a narrow readiness callback owned by the voice implementation. Native recognition must call it from actual `recognition.onstart`. Local recording must call it only after `getUserMedia`, a running audio graph, and the successful local `op:start` acknowledgement/session ID. Verify the active controller generation and cancellation state before invoking the hook. Use a stable recording-session ID, unchanged across interim results and repeated state notifications, and distinct for each new explicit recording session. Do not emit it for permission denial, an aborted start, or automatic interim recognizer rearming within the same recording session.

```js
chatSounds.microphoneReady({ sessionId: confirmedRecordingSessionId, ready: true });
```

If assets are still preparing, the cue is intentionally dropped. Record the UI readiness independently of sound playback.

## Accepted-send hook for the chat owner

Current primary `app/index.html` around lines 25412–25418 saves an optimistic row and assigns `messageId`. `saved = true` and a true return value do not prove a successful send. The request around line 25445 currently resolves with the architect reply. Invoke only after the normalized response indicates success, using that message ID, before the changed-dialog early return around line 25447.

```js
chatSounds.messageAccepted({ messageId: confirmedMessageId, accepted: true });
```

The existing combined request means the sound will occur with the reply. Immediate accepted-send feedback needs the request owner to expose a separate accepted acknowledgement. Deduplicate server retries with the same stable message ID. Failed, cancelled, optimistic, draft-only and local-passport-only paths must not call this hook.

## New notification hook for the dashboard owner

Current primary `app/owl-dashboard.js` around lines 318–333 already establishes an initial baseline and computes genuinely fresh alerts/decisions/releases. Use its canonical event ID only after freshness is established and the existing sound policy returns a non-null `play`. The broad `vabes-home-notice` event also carries passive changes and is not a direct hook.

```js
// decision is the result of the existing applySoundEvent path, evaluated once.
chatSounds.notification({ eventId: canonicalEventId, isNew: true, decision });
```

Do not call both the existing native/browser notification sound and this cue for the same event. Select a single playback owner at this branch. Leave existing alarm and important-alert routing intact. A notification suppressed by existing quiet hours, selected projects, master mute, merge or cooldown stays suppressed. The adapter consumes the decision and never reclassifies or updates its policy state. Historical/baseline IDs may be seeded with `isNew: false`; later reappearance stays silent. The adapter remembers IDs for its page lifetime and clears them at dispose. It has no polling, timers, filesystem access, provider calls or cycle actions.

## Validation and acceptance

Run the generator and focused tests from the README. Use the static demo with actual pointer and keyboard input. Confirm no initial playback, one cue per click, mute/zero volume stop a currently playing sample, hidden-page events do not queue, and no console errors on missing/blocked audio. Measure subjective audibility on the owner's speakers/headphones before choosing a different gain. Browser decoding/rendering is testable offline. Owner hearing preference and production wiring are separate acceptance stages.

Validation completed on 19.11.2026. Focused adapter plus existing sound-events tests passed 21/21. An independent read-only reviewer ran adapter tests 10/10 and found no blocker. Headless Edge with host output muted and user-gesture autoplay policy decoded all three WAVs, produced zero initial source starts and four requested previews, accepted keyboard activation, disabled preview at master mute/zero volume, and had no page errors. Desktop 1000px and mobile 360px screenshots were inspected. No horizontal overflow at 360px. Local non-delivery evidence is in this worktree's ignored `.tmp/chat-sounds-browser.mjs`, `.tmp/chat-sounds-demo-desktop.png` and `.tmp/chat-sounds-demo-mobile.png`. This test did not exercise live Vabes, actual microphone readiness, provider delivery or native widget audio.

Review consideration: deduplication IDs are retained for the lifetime of this single page adapter so old events cannot sound again. This intentionally trades bounded memory for exact page-lifetime suppression. If the future host requires long-lived unbounded event ingestion, define a source watermark/retention contract before replacing this with an expiring cache. Clear the instance on actual teardown. For a host that uses back-forward cache, recreate the instance and listeners on persisted `pageshow` through the owner's lifecycle management.
