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

## SOUND-RELEASE-CONTRACT-1120 follow-up

The UI owner accepted composer `665f860e214fbfb646fa4467dd0e5f1dec0ed04d`, combined HTML `d48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad`, with the same `e3773f55` asset manifest. This follow-up validates the sound package contract on that accepted artifact. It does not repeat the separately owned browser or voice release reviews.

**11/11 focused tests and independent 11/11 PASS**, exit 0. The fixture reads the accepted page and asset manifest directly, verifies their hashes, and reconstructs the embedded four-module closure exactly: 21,828 UTF-8 bytes, SHA-256 `7f9af1428baa90b816344fed33569f67ac9234533022f64c498416936a2eefd7`. It stages the page and three cue assets only in `.tmp/sound-release-contract-1120/package` and calls the real isolated static dispatcher candidate, SHA-256 `35b7749f320c7eb026cb3496737ce34863840457f1f08f708d27f4e0c00effc5`, using fake request/response objects. No browser or HTTP server is started.

All three exact cue URLs return 200, `audio/wav`, `cache-control: no-store`, the correct byte count and checksum. Header validation confirms RIFF/WAVE PCM, mono, 16-bit, 48 kHz and nonzero samples. Query strings retain the exact resource, POST returns 405, case-mismatched/unlisted/traversal-shaped names are not handled, a missing allowlisted file returns 404, and corrupt input is refused before a cue is written into the package. The handler does not explicitly set Content-Length; the fixture checks the returned body length.

The VM executes the accepted page's bundle, mount, complete submit function, microphone factory and embedded native/local-recognition source without injecting additional sound hooks. Audio, media, storage, requests and render boundaries are fake. Pending/busy sends are silent; explicit accepted send sounds once; the same persisted ID and failed/null/ambiguous acknowledgements stay silent. A response after a dialog switch retains its original chat ID. Microphone launch remains silent until actual native start or local capture plus accepted STT ID; duplicate starts, automatic rearm and stale stopped callbacks do not repeat. Muted send/mic IDs are consumed and never replay on unmute. Preparation remains gesture-gated; preparing the fake device later does not replay an earlier ID. No speech arbitration is re-reviewed in this task.

### Installer directory contract

All three sources come from approved sound revision `a610867d10660bca78514707c09ab5dd4ab0553a`. The common **source** prefix is `brand/agents/chat-sounds-1119/`; the common **URL** prefix is `/brand/agents/chat-sounds-1119/`; the proposed package destination is **`<installation>/app/brand/agents/chat-sounds-1119/`**. The handler receives `<installation>/app` as `appDir`. Copying these files only to the repository/package root `brand/` does not satisfy that contract. Paths and filenames must preserve the exact case.

| Filename | Bytes | SHA-256 |
| --- | ---: | --- |
| `mic-ready-soft.wav` | 12,716 | `b9816e5f619b6168459c5158920df827680c292369820f03c65a431a638bf5e4` |
| `message-sent-soft.wav` | 9,260 | `a5573cb22392fdecb8f5aaa6943e8c02c279a2dd99fb164e32247503be149668` |
| `notification-soft.wav` | 21,548 | `97bf9354c54093fd71e64d04a2679040ea52e1bd0727b5c60057851d0632789d` |

The exact stage locations, Git blobs, source revisions, target paths, hashes, WAV properties and source/build inventory are in `../sound-release-contract-1120/inventory.json`. Sound modules are inline in the accepted page; its cues do not fetch those four modules through `/lib`. The modules and generator still belong in the release source/build contract for reproducible future compositions.

### Source rebuild parity and remaining dependency

The canonical `app/lib/chats-voice-controller.mjs` and `app/lib/chats-local-recognition.mjs` still lack the accepted readiness/teardown hooks. Their normalized source hashes are `c9a8a0ca…` / `7b94db87…`; accepted embedded hashes are `ef1389e8…` / `eb239711…`. Reconcile them before `tools/build-chats-hub.mjs` rewrites its embedded block.

Canonical `app/owl-dashboard.js` lacks the accepted publisher, ordinary policy and single-owner delegation. It also differs beyond sound: current source has `pendingWalk`/idle-walk behavior, while the accepted page includes `pendingDesktopHero`. Reconcile minimal sound hunks on the dashboard baseline chosen by its owner before `app/sync-owl-assets.ps1`; copying the entire accepted dashboard block would change unrelated behavior. The separate sound runtime marker lies outside the Hub block and survives its replacement, while unreconciled generated source hooks would be overwritten.

The three new sound modules and release generator are absent from canonical source at this snapshot. Approved generator `tools/prepare-chat-event-sound-release-wire-1120.mjs` at `8be8dbe` has SHA-256 `7a5ecd837802b6a7abc0d71cbb69e8fd62ae23b97d074673681ff7850b14b13c`; it targets the historical exact `8a5b413b` common preimage. Preserve/promote the reviewed source/tooling under the installer's release contract; a future changed base needs a newly reviewed composition.

The remaining installer dependency is **authoritative package target + reviewed dispatcher promotion + exact app-relative file inclusion + source/build parity**. Prior independently owned installed-route probes recorded 404; this task does not repeat or supersede their live observations. The companion-only `widget/package-widget.ps1` is not evidence that the main application assets are included. Installed acceptance, voice module/CPU worker delivery, background playback proposals, Materials and readiness remain with their owners. No deployment or restart is performed.

Reproduce from the sound worktree:

```powershell
node --test docs/audit-2026-11-11/evidence/sound-release-contract-1120/contract.test.mjs
```

Stable evidence: `../sound-release-contract-1120/{contract.mjs,contract.test.mjs,inventory.json,results.json}`. Independent final `inventory.json` SHA-256 `9fbb56b2f7d658bfb3948b16c7150554a1c885b8f0efa276d63da04237949011`; `results.json` SHA-256 `48dc13a42cab3a70c0eb908c08b1a252998c64f84c6396e28811ff9ef3bf3866`. Canonical sources, accepted HTML/manifest, adapter and external dispatcher were unchanged across review. Only this task's fixture/evidence files and scratch packages changed. Cursor K's running cycle, queue and other claims were untouched.
