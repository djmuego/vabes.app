# Exact event-sound patch for release preflight

20 November 2026, Asia/Singapore. Task `CHAT-EVENT-SOUND-RELEASE-WIRE-1120`, isolated `codex/chat-sounds-1119` on `a610867d10660bca78514707c09ab5dd4ab0553a`. Owns only the new generator, patch, manifest, explicit probe, this report and its disposable `.tmp` output. Shared HTML, other authors' sources, runtime settings, providers and cycles remain unchanged.

## Deliverable

One `owner.patch`, targeting **only `app/index.html`**, on the UI owner's published immutable common preimage. No asset deltas. Applying a different base is refused before output writes. All nine resulting classic scripts parse. Actual `git apply --check`, scratch application and byte-for-byte result verification passed. Repeated generation is deterministic.

| Artifact | SHA-256 |
| --- | --- |
| Common preimage: UI owner `release-preflight/preimage.html` | `8a5b413b8d8c5d2620e367e9caf81e76eb129f744d2cb8fa18f4b0c6959d13b6` |
| Owner asset manifest: `release-preflight/assets.json` | `e3773f5511a588b9a48cc39ff60cebca922ff0901ec9f68d1f6ae6a488081e5a` |
| Exact `owner.patch` (33,154 bytes) | `02745c16079dee4b99ab4f890cd0bce4f70be8816c80323af2881194f3e396f0` |
| Expected resulting HTML | `d48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad` |

The preimage already contains independent-GO navigation R2 `134ba890` and accepted voice integration. Do not reapply earlier voice or navigation patches on top of it. Owner note `COMMON PREIMAGE VABES-PROJECT-RELEASE-PREFLIGHT-1120` at 19:06:20 +08 defines the preceding assembly order.

The generator verifies the exact preimage, the owner manifest and every listed asset byte hash. It reads the approved sound module closure from Git `a610867d`, checks those bytes against the owner's manifest, and bundles them in a private classic-script IIFE. Only known import/export wrappers and the single default `import.meta.url` base expression are transformed for classic-script parsing. The runtime mounts synchronously after both speech caches are declared and before startup `tick()`, avoiding a deferred module-load race with the initial snapshot. Approved WAVs use the owner's manifest URLs; no new asset or server implementation is added.

## Behavior wired

- One Document-scoped approved adapter, outside route/report rendering, with live dashboard master settings and draft-aware volume.
- Aggregate CURRENT `CHAT_MESSAGE_AUDIO.playback` and `CHATS_TTS_BRIDGE.playback`; both actual callbacks reach the adapter while preserving the existing conversation UI/error callback. An old idle callback cannot override current playing speech.
- Send cue only after explicit `r.ok === true` and a persistent message ID, before the changed-dialog return. Optimistic saving, busy retry, failure and ambiguous acknowledgement do not sound. This is completion-time acknowledgement, not a new immediate-receipt protocol.
- Native microphone readiness only at guarded actual `rec.onstart`. Local readiness only after capture graph runs and local STT accepts a nonempty session ID. Callback teardown and a controller UUID plus generation prevent stale/rearmed sessions sounding twice.
- Publish every valid snapshot before sound gates. Eligibility preserves `kind === 'event' && presentation.owner !== 'home'`. Delegate the previous ordinary success playback once; important/native audio ownership is retained.
- Synchronous ordinary policy is inside the existing dashboard closure and reuses `owlPresenceInputs()` and `VabesOwlAudio.composeNotificationSound`, ordinary importance 3 and the old success bank's **10,000 ms** gap. It introduces no new quiet schedule, project attribution/filter or 30-second policy. Missing/error/malformed/async policy is quiet; rejected thenables are drained. No master or presence preference is written.

The inherited policy caller passes `recording:false` and `automatedValidation:false`, matching the existing dashboard caller. This is not a new global microphone-recording detector or automated-validation detector. Explicit mic/send cues use the approved adapter's own master/hidden/speech gates; the presence schedule governs the ordinary status cue.

## Verification

Main and independent final reruns: **21/21 PASS each**, exit 0, comprising 13 self-contained adapter tests and eight release tests. The eight release tests include one deterministic build/refusal check, two full-page positive browser cases (navigation off/on), four explicit negative controls, and one policy-refusal browser case. Seven separate browser contexts run at 820 px in headless Edge `157.0.4341.60`, with zero page errors. The independent rerun verified the preimage, patch, resulting HTML and asset manifest hashes above.

The browser loads the entire scratch-applied HTML, including the actual inserted runtime, actual page factories, embedded controller/local STT, existing presence policy and real message/conversation client code. There is no fixture-only injection of missing source hooks. A trusted browser pointer event prepares the adapter; WAV responses are the pinned bytes and the device decoder is fake. The microphone capture graph, STT response, message audio and browser synthesis are stubs. Every browser request is intercepted; foreign origins are aborted before connection. Only exact manifest assets and defined mock endpoints are fulfilled. No running Vabes server or provider is contacted.

Each positive case checks:

1. Pending request is silent; busy submit is refused; confirmed send starts exactly one cue; replay of the same captured persisted ID stays silent; rejected request stays silent.
2. Actual cached microphone factory runs the actual local-recognition class: zero before STT acknowledgement, one cue afterward, duplicate ID remains silent.
3. Baseline and repeated status are silent; fresh release sounds once; no legacy success request survives; the existing 10-second gap is retained.
4. Master mute consumes send/status events and enabling it cannot replay those IDs.
5. Existing presence `off` suppresses ordinary status; switching back to `on` cannot replay that count.
6. Actual message and conversation speech each suppress accepted send/status events; stale idle callbacks do not unmute them; cancel only permits a future action.
7. Project changes do not replay an old count.

Negative controls execute the unchanged preimage (no adapter), remove the publisher (no fresh status cue), reduce the getter to message-only (a cue overlaps actual call playback), and restore the previous ordinary success call (one new cue plus one legacy owner request). A separate actual-page check makes the policy absent, throwing, malformed and asynchronously rejected: all stay quiet with no page errors, and only a future eligible release plays after restoration.

The 13 module checks retain singleton/listener cleanup, hidden/native/ineligible suppression, preparing/playing cancellation, BFCache/reload history, master volume, asynchronous-policy refusal and stale current-owner regressions. They complement the full-page checks; browser native Back/Forward and acoustic acceptance remain separate release-reviewer responsibilities.

## Reproduce and handoff

From `.worktrees/codex-chat-sounds-1119`, with the UI owner's exact preimage and asset set present:

```powershell
node tools/prepare-chat-event-sound-release-wire-1120.mjs
node --test app/lib/chat-event-sound-adapter.test.mjs docs/audit-2026-11-11/evidence/chat-event-sound-release-wire-1120/probe.mjs
```

On this Windows environment the hidden browser launch needs execution outside the command sandbox; the sandbox launch terminated at a named pipe before tests could start. The successful run uses the same script with network interception and fake devices. No package installation is needed; it uses the existing repository Playwright and installed Edge.

Generator output: `.tmp/chat-event-sound-release-wire-1120/{before,after,applied}/app/index.html`. The `applied` file is the actual Git-patched artifact tested by the browser. Raw results: `.tmp/chat-event-sound-release-wire-1120/browser-results.json`. Stable handoff: adjacent `owner.patch` and `manifest.json`. All generated writes stay within this task's claimed paths.

Staged whitespace checks pass for authored generator/probe/manifest/report files. Git flags the patch artifact's one blank context-line prefix as trailing whitespace; that required diff context is preserved rather than altering the reviewed patch bytes. Actual target patch application passes its separate Git check and expected-result hash.

UI owner sequence: use the published preimage; apply this one patch in owned staging; require the resulting hash above; serve the exact existing `assets.json` URL map for review; request independent browser/voice arbitration on that exact combined artifact. Do not layer the earlier disposable sound-hook proposals on top of this patch.

## Remaining gates

**Exact patch/source staging is ready; live delivery is not established.** The browser fulfills the manifest URLs offline. Current read-only monitor source does not establish `/brand/` or `/voice-cpu-pilot/` delivery; those routes/package files remain the UI/release owner's runtime gate. This task neither edits nor restarts that server.

This index-only patch intentionally respects the requested staging boundary. Before any future generated HTML rebuild, source owners must reconcile the corresponding dashboard publisher/policy/delegation and controller/local-recognition hooks into `app/owl-dashboard.js`, `app/lib/chats-voice-controller.mjs` and `app/lib/chats-local-recognition.mjs`, then run their embed/parity checks. Their source files were not edited here. Readiness and Materials remain separate release gates.

No live settings, real microphone/audio, synthesis/provider, cycle action, deployment, merge or unrelated author-file change occurred.
