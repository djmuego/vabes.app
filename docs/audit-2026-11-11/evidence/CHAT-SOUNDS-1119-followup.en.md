# CHAT-SOUNDS-1119 manual follow-up and integration checklist

Date: 19 November 2026, Asia/Singapore. Assignment: `plans/vabes-next-pass-1119.en.md`, checkpoint 2. Scheduled queue row N07 retains the formal C/S review. This manual pass is review/evidence only.

Candidate under review is exactly `f3834c3cbf0146ceff97352f63c1ebefdd8784f9`, branch `codex/chat-sounds-1119`, isolated checkout `.worktrees/codex-chat-sounds-1119`. All 11 candidate files were compared byte-for-byte with that commit before the rerun. No implementation file changed in this follow-up.

## Concrete outcome

PASS for the isolated cue demo and adapter contract. Focused tests passed 21/21. Real Web Audio in headless Edge decoded the three original files, respected inactive gesture preparation, played three pointer previews and one keyboard preview, followed the volume slider during playback, stopped on zero/mute and suppressed duplicate event IDs. The demo remains review-ready.

HOLD for runtime integration. Actual mic readiness, authoritative send acknowledgement, notification-policy selection and static asset routing remain work for the owning runtime chats. This report does not demonstrate production wiring, actual microphone permission handling, a real accepted provider request, native-widget coexistence or the owner's subjective listening acceptance.

Important correction to `plans/chat-sounds-1119-integration.en.md` at `f3834c3`: that handoff refers to an existing `applySoundEvent` path for notifications. Current primary dashboard does **not** import or invoke that pure policy module. The candidate's `decision` argument is a required integration seam. The page owner must deliberately connect the pure policy or an equivalent authorized decision. Production quiet-hour/project-filter enforcement for this cue is therefore unverified. This correction supersedes the earlier runtime-path assumption without changing the scheduled owner's implementation.

## Reproducible evidence

Run from the existing isolated checkout with local Playwright available. The probe serves only checkout assets on an ephemeral loopback port and denies external page requests. Host audio is muted.

```powershell
node docs/audit-2026-11-11/evidence/CHAT-SOUNDS-1119-demo-probe.mjs
```

`CHAT_SOUNDS_BROWSER` may select an installed Chromium executable. The default is the installed Windows Edge. The probe verifies the 11 candidate files, runs the existing focused tests and writes [machine-readable results](CHAT-SOUNDS-1119-followup.json). Screenshots are local ignored evidence at `.tmp/chat-sounds-followup/desktop.png` and `.tmp/chat-sounds-followup/mobile.png`. Both were inspected. The original [listenable demo instructions](../../../brand/agents/chat-sounds-1119/README.md) remain applicable.

| Case | Observed result | Evidence boundary |
| --- | --- | --- |
| Exact candidate | All 11 files equal `f3834c3`; SHA-256 values recorded | Checked against committed bytes, including WAVs |
| Focused tests | 21 pass, 0 fail, 0 skipped | Adapter plus unchanged `sound-events` tests |
| Initial demo | 0 audio source starts, all previews disabled | Exact committed demo |
| Pointer / keyboard | 3 pointer previews, 1 Enter preview | Real trusted browser events |
| No user activation | Preparation returns false, no audio source | CDP `userGesture: false`; playback never resumes context |
| Volume while playing | Gain 0.25 at master 50%, 0.10 at master 20% | Actual browser AudioParam after rendering |
| Zero / mute while playing | Source stopped once, all preview buttons disabled | Exact demo controls |
| Permission denied / failed / optimistic send | 0 starts | Synthetic adapter flags, not a real microphone or provider request |
| Confirmed mic / send | One source each, repeated same ID returns duplicate | Synthetic confirmation with real decoded audio |
| Notification | Baseline and suppressed decision silent; new event once; repeated ID silent | Existing pure policy in isolated fixture, not live wiring |
| Responsive demo | No horizontal overflow at 360px | Desktop and mobile screenshots inspected |
| Browser/network | 0 page errors, 0 failed requests, 0 external requests | Local-only fixture |

Probe methodology was corrected before the passing run. Scheduled AudioParam values are read after a 20ms audio-render interval. The inactive-user test uses CDP without a user-gesture grant, because ordinary Playwright `evaluate` supplies transient activation. These are evidence-harness corrections. Candidate source stayed unchanged.

| Cue | Decoded duration | Decoded peak | Decoded RMS | Default playback peak |
| --- | --- | --- | --- | --- |
| Microphone ready | 132ms | -22.00dBFS | -33.52dBFS | about -34.04dBFS |
| Message accepted | 96ms | -23.00dBFS | -34.39dBFS | about -35.04dBFS |
| New notification | 224ms | -24.00dBFS | -36.51dBFS | about -36.04dBFS |

Default playback uses existing master volume 0.5 multiplied by cue level 0.5. The owner's device volume and hearing preference remain an acceptance step.

## Read-only integration checklist

Locations below refer to inspected current primary source, HEAD `de92a2728f4b33163519af6996c0cb6d666e3d21`, with file hashes listed below. They are proposed hook points, not installed hooks. BOARD ownership takes precedence over a stale line number.

| Slice | Owning runtime hook | Required condition | Remaining acceptance |
| --- | --- | --- | --- |
| Confirmed send | Shared page/scheduled owner, reconciled with Lane-K `VOICE-1` and `ARCH-CHOICE-1B`. `app/index.html:25418` captures `messageId`; request resolves at `:25445`, catch normalizes at `:25446`, changed-dialog return begins `:25447` | Invoke `messageAccepted({messageId, accepted:true})` only after an authoritative success, before the changed-dialog return. Optimistic insertion at `:25412`, `saved=true` at `:25417` and a true function return are insufficient | Exactly one cue on accepted message/retry ID. Failure, timeout, cancellation, draft and local-passport-only paths silent. Current combined request resolves with the reply; prompt send acceptance requires the owner to expose a separate acknowledgement |
| Native mic | Lane-K `VOICE-1`. `app/lib/chats-voice-controller.mjs:187` starts recognition, `:188` publishes listening immediately. Teardown is at `:94` | Add an actual recognition `onstart` callback, guarded by active state, controller generation and recognition identity. Clear it during teardown. Use one stable ID for an explicit recording session | Permission denial, aborted/stale start and automatic recognizer rearm silent. Exactly one cue on actual start; repeated interim/state callbacks silent |
| Local mic / fallback | Lane-K `VOICE-1`. `app/lib/chats-local-recognition.mjs:84` gets media, `:88` resumes graph, `:103` connects it, `:105` starts STT, `:107` stores accepted session ID. Fallback forwards result/error/end at `:142` | Expose/forward actual readiness only after successful media, running graph and accepted STT session, with cancellation guards. Native fallback must forward actual `onstart` | Denied media, rejected STT start and cancel-during-start silent. Stable ID survives internal automatic rearm. Do not emit a new cue for each chunk |
| Fresh notification | Shared page/dashboard owner. No active exact dashboard claim was found, so reconcile ownership before implementation. `app/owl-dashboard.js:322` computes freshness, `:324` event ID, `:333` sets baseline. Audio already exists in `showImportantNotice` at `:306` and release branch `:330` | Call `notification({eventId,isNew:true,decision})` after explicit freshness and an allowed policy decision. Wire that decision source explicitly. Select a single native/browser playback owner for that event | Initial snapshot, same event ID across polls/re-renders, policy-suppressed and historical rows silent. Quiet hours, project filter and cooldown preserved. One cue total with native widget connected or disconnected. Keep important alarms on their existing route |
| Master mute / zero | Shared dashboard/settings owner. `app/owl-dashboard.js:46` broadcasts `vabes-audio-setting`; `:189` applies saved settings; `:337` exposes effective `VabesDashboard.status` | Adapter getter reads `.status.enabled` and `.status.volume` on every event. Bind `syncSettings` to `vabes-audio-setting` and `visibilitychange`, dispose on actual teardown | Toggling mute or zero during playback stops immediately. Events consumed while muted/hidden never replay after re-enable. Initial missing settings remain silent |
| Volume drafts | Shared dashboard/settings owner. `app/owl-dashboard.js:131` previews volume; `:337` returns draft or saved value | Gain uses current draft/saved master multiplied by 0.5. Do not add an independent persisted master control | Slider while playing follows requested value. Saving/rollback follows the existing settings authority. Cue limits remain at or below the existing master |
| Asset and page lifecycle | Shared page/build/static-route owner; reconcile `app/index.html` and build claims first | Serve or embed the module plus all three WAVs. Supply a correct trailing-slash `assetBase`. Mount once per page outside chat rendering; remove listeners and dispose at teardown | Missing asset/autoplay failure silent, no delayed queue. Re-render/project switch keeps one instance. Recreate deliberately for persisted back-forward-cache restoration |

Checklist status for the owning runtime chats, all pending integration acceptance.

- [ ] Establish shared page/build/voice ownership and approved asset route.
- [ ] Connect actual native and local mic start, including fallback and cancellation.
- [ ] Connect authoritative accepted-send acknowledgement and stable message ID.
- [ ] Connect notification policy decision and choose exactly one playback owner.
- [ ] Bind effective mute/volume plus visibility and teardown lifecycle.
- [ ] Run the runtime cases above on the owner's authorized test setup, then collect listening acceptance.

The adapter retains seen IDs for its page lifetime. A future unbounded event stream needs a source watermark/retention contract before introducing eviction. This manual pass leaves that implementation decision with the scheduled owner.

## Inspected primary file fingerprints

These fingerprints describe source inspection only. Live server state was not queried.

```text
app/index.html
6ba5ccdfc443eb3a645c8548defc2b153fd93914f3059efe0205dee11b246523
app/lib/chats-voice-controller.mjs
f5ae459fdfc1871e770e31894df9a1561997e37721f107b8d5684fe6df72cedc
app/lib/chats-local-recognition.mjs
ac3c5a6ad152e0bdd93f1808154eddf6e042e4a3604a6ae02383f6ce149f7304
app/owl-dashboard.js
d42a2eec7bc287fbda3d1cf288e75cc1ea375bc1bfe3f6808e95a1c2319677c2
app/lib/sound-events.mjs
91c38145f260c433eac489e793b16838c5750264ee4f7c03465726e589467dbb
```
