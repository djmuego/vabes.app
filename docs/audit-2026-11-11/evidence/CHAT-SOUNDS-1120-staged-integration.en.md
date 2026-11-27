# CHAT-SOUNDS-1120 staged listener and source proof

20 November 2026, Asia/Singapore. Follow-up to sound candidate `828b673fabd54538f5cff287a99c70d0405c4772`. This slice owns two integration-fixture files and this evidence only. Existing sound implementation, shared runtime/HTML, staged navigation and speech-owner files stay unchanged.

## Exact inputs

| Input | Pin |
| --- | --- |
| Project navigation candidate | `980d439a0749b6a5ae2d672b42440e50ead28a7f` |
| Staged HTML with N11 reports | `.worktrees/codex-project-interior-1119/.tmp/project-nav-1120/verified/combined.html` |
| Staged HTML SHA-256 | `45efa97110b7e59bd84216abf621d51d8bf4c58db0de412883e22b16769a1b09` |
| Speech candidate | `e5cd78972930be46c07aaec8d75b1fe79ba6d70c` |
| Real speech code | `message-playback.mjs`, `client.mjs`, `prepare-message-playback.mjs` in the speech owner's isolated checkout |

The fixture checks the staged HTML hash before execution and verifies those three speech files against their pinned Git blobs. The speech control owner revised `message-control-handoff.mjs` during this work. Its historical `e5cd789` text is therefore imported directly from Git, with a pinned dependency, for the historical composition counterexample. That counterexample is not a verdict on the owner's newer candidate.

## Result and reproducibility

```powershell
# Run from .worktrees/codex-chat-sounds-1119
node --test docs/audit-2026-11-11/evidence/CHAT-SOUNDS-1120-staged-integration.probe.mjs
```

Result: **10/10 checks**, independently rerun 10/10 by a read-only agent. Six positive integration traces and four explicit defect/contract reproductions are included. Passing the reproduction tests does not mean the unchanged staged page is wired. These checks are distinct from the earlier asset/demo and 26 route/wiring checks. The probe is explicit-only because it depends on the pinned sibling checkout snapshots, and is excluded from normal app test discovery.

The fixture executes the pinned staged `notify`, actual dashboard update/classification, route helpers, `parseRouteHash`, canonical `setSec` and hashchange listener. It also executes the actual speech page factory glue and real message/local playback client. DOM rendering, transport, audio devices and history storage are synthetic boundaries. The proposed source/listener/speech links are injected only into disposable copies.

| Check | Observed result |
| --- | --- |
| Unchanged staged page with proposed listener installed | Zero snapshot events, zero new cue starts, one legacy release call. The required source-contract assertion fails and is captured by the reproduction test |
| Add snapshot publisher but retain legacy ordinary sound | One new cue start plus one old success-sound call. Single-playback assertion fails and is captured |
| Publisher plus exclusive ordinary delegation | Baseline `5`, lower `4`, restored `5` stay silent. New `6` cues once, repeated `6` stays silent, policy evaluated once |
| Actual staged project/hash navigation and simulated Back | Canonical section transition cancels speech, hash returns to Chats, one snapshot listener remains |
| Repeated installation and teardown/refresh | Installer returns the same singleton. Snapshot listener count stays one. `pagehide` runs on Window, removes itself and the Document listeners. A new VM/page gets a silent current-count baseline |
| Existing `vabes-audio-setting` input | Mute consumes the release, re-enable does not replay it, and mute stops an active cue |
| Unbridged speech factory | Actual local playback reports playing while the cue remains active. Two fake pipelines reproduce the missing coordination |
| Proposed `onPlayback` bridge | Preparing stops an active cue. New releases during preparing/playing are consumed silently. Actual staged navigation cancels speech, idle permits future events, and consumed events do not replay |
| Speech failure / native audio ownership | Local error releases future cue eligibility. Native-owned source events stay consumed across browser handover |
| Historical `e5cd789` control transform on staged HTML | Refuses the changed navigation signature. The speech owner already has newer work, which is outside this historical check |

Back and refresh here use synthetic history, real EventTarget dispatch and a new VM lifecycle. They do not prove actual browser history, BFCache restore or physical audio behavior. Exclusivity counts a fake Audio element plus fake Web Audio sources. No real CPU model, paid provider, microphone or audio output is invoked. The only transport function is an in-memory `/api/tts` fixture and refuses any other route.

## Missing source and narrow owner contract

The pinned stage has `notify()` at line 27491 calling `VabesDashboard.update(D, LANG)` directly. It has no `VabesChatSounds`, ordinary-release observer mount or dedicated snapshot event. `vabes-home-notice` is a partial Home-only stream containing passive notices and is unsuitable for the all-page source. A listener alone therefore receives nothing.

The fixture's proposed event name, `vabes-status-snapshot`, is a contract name, not an existing runtime publisher. The narrow tested publisher belongs inside the actual update flow after its `kind/eventId` freshness calculation and before ordinary playback. It emits every valid snapshot, including a baseline or ineligible ordinary release, so the source observer consumes state before ownership/mute/policy decisions.

```js
document.dispatchEvent(new CustomEvent('vabes-status-snapshot', {
  detail: {
    snapshot: data,
    ordinaryReleaseEligible: kind === 'event',
    audioOwner: nativeAvailable() ? 'native' : 'browser',
  },
}));
```

The owner must choose this publisher contract or an equivalent single direct observer hook, then replace the old ordinary success-sound call when the new cue owns that event. Important alerts and their established audio route stay with their current owner. Current runtime has no `applySoundEvent` call; production quiet-hour/project/cooldown configuration remains an explicit integration point. The fixture uses the real pure policy with controlled positive-path settings only.

The exact fixture listener is `installProposedSoundListener` in `app/lib/fixtures/chat-sound-staged-integration.mjs`. It registers one Document snapshot handler, one Document settings handler, Document visibility handling and Window pagehide cleanup. A stable page key makes repeated installs idempotent. It retains one source observer and cue adapter per page, applies observation before owner/eligibility checks and evaluates policy once for a permitted new event. The owner must retain that lifetime outside route rendering and explicitly handle persisted pageshow if using BFCache restoration.

## Local speech coexistence contract

The pinned speech client's `onPlayback` callback and `.playback` getter already supply `preparing`, `playing`, `idle` and `error`. `getChatMessageAudio` in the pinned `prepare-message-playback.mjs` does not pass that callback to its cached client and does not publish a playback event. The unchanged clients can therefore overlap.

The proposed bridge is one callback on the cached page client.

```js
onPlayback: event => soundListener.onSpeech(event)
```

Preparing/playing suppress the cue's effective enabled setting and call `syncSettings` immediately, stopping an already active cue. Idle/error/cancel restore eligibility for future events. The cue getter combines the owner's saved master state with this transient speech state. It must not write a new persisted master mute value. The fixture models that computed setting with a disposable settings object.

No production speech method or navigation source is replaced here. The publisher, exclusive ordinary delegation, one-page mount and speech callback are explicit remaining owner connections. The tested listener implementation is fixture-only. The project's navigation and speech owners retain composition, build/embed, browser and hearing acceptance. BOARD records this evidence with the resulting revision.
