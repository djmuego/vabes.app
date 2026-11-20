# GROK-PIPER-DEFAULT-1120: local Piper default and background message playback

Owner task (t94u, plans/vabes-architect-delivery-day-1119.en.md, "Grok: local and background message playback").
Branch `grok/piper-default-1120` in `.worktrees/grok-piper-default-1120`, based on `codex/voice-cpu-playback-1` at `91f9a95` (voice GO `99fb478` lineage).
Pinned composed preimage: `.worktrees/codex-project-interior-1119/.tmp/project-composition-1120/release-preflight/preimage.html`, SHA256 `8a5b413b8d8c5d2620e367e9caf81e76eb129f744d2cb8fa18f4b0c6959d13b6` (the common release preimage; it already carries voice `99fb478`).

## What was already in place (verified, unchanged)
- Message playback defaults to **local Piper CPU** (`createMessagePlayback` starts with `selected='local'`; the provider control renders `select.value=CHAT_MESSAGE_AUDIO?.provider||'local'`; nothing persists a paid choice).
- ElevenLabs is reachable only after an explicit `selectChatMessageSpeechProvider('elevenlabs')`. A local failure shows a toast and never falls back to paid or browser speech.
- Each text is split into sentence chunks. Each chunk is synthesized, then played, and the next one starts from the Audio element's `ended` promise. There is no rAF or visibility-gated timer in that chain.

## The defect and the patch
The page itself stopped message audio when the document became hidden:
`document.addEventListener('visibilitychange',()=>{if(document.hidden)stopChatMessageSpeech();});`
The patch replaces exactly that one line on the pinned preimage. `pagehide`, Stop, another message, provider change and project or chat switch still cancel playback.
- Transform: `tools/voice-cpu-pilot/message-background-handoff.mjs` (pure, idempotent, CRLF-safe). It refuses a page without the reviewed voice overlay or with a partial or duplicate handoff. It also verifies that the four live mic/call/dictation teardown anchors are byte-identical before and after.
- Exact page patch: `docs/audit-2026-11-11/evidence/GROK-PIPER-DEFAULT-1120.index-html.patch`, SHA256 `72d95dbe56c1606ffd1409096503d03a279bd7b4e11c151bfaa2a9ac13ae59b0`, changing 1 line. Expected `app/index.html` SHA256 after the patch: `6411b49db8c1cbe3396c9cbdc66db3b4cea854b7c57bf3f67bc9a70d7dbb33ec`.
- No monitor, server, engine or client change. Live call teardown (`attachOwlChatVoiceLiveDocumentLifecycle`, browser-call `onHidden`, planning dictation) is untouched.

## Tests
1. `node --test tools/voice-cpu-pilot/message-background.test.mjs` gives **8/8 PASS**. It runs the page's own glue on the pinned page in vm with fake Audio and fetch and covers:
   - the transform;
   - default local (only `/api/tts`, no reserve client);
   - hidden while playing, where the next chunks are synthesized and played while hidden;
   - switching away while synthesis is pending;
   - manual Stop (pause, src cleared, URL revoked, no next chunk, late WAV ignored);
   - supersede, pagehide and the navigation hook;
   - the explicit ElevenLabs backup with a mocked reserve (local 503 never falls back);
   - live call teardown: hidden still releases the live session while message audio continues, and Stop never touches `CHATS_VOICE` or `CHATS_TTS_BRIDGE`.
   
   **Mutation check:** the same file against the unpatched page gives 3 pass and 5 fail (transform, hidden-playing, pending, Stop-after-hide, live separation). The tests therefore detect the defect.
2. The full focused voice suite, with the real Piper and Edge tests enabled (`VABES_PILOT_REAL=1 VABES_PILOT_BROWSER_CHANNEL=msedge VABES_MESSAGE_BROWSER=1`), runs `node --test message-background.test.mjs pilot.test.mjs message-playback.test.mjs message-control-handoff.test.mjs message-project-nav.test.mjs` and gives **50/50 PASS, 0 skip**. Without the real flags, the pre-change baseline on 91f9a95 was 42 tests: 39 pass, 3 skip.
3. Real Edge 157 plus the real Piper Denis CPU worker: `tools/voice-cpu-pilot/message-background-browser.mjs`.
   - **Emulated-hidden mode** (`VABES_BG_MODE=emulated`, headless Edge, `document.hidden`/`visibilityState` overridden with `visibilitychange`/`blur` dispatched, real trusted clicks, real Audio, real WAVs) gives **5/5 PASS**:
     - control on the unpatched page: audio paused and button reset on hide, so the defect is reproduced;
     - patched tab switch: 3.67 s of `currentTime` advanced in 3.67 s wall while hidden, and chunks 2 and 3 were synthesized, started and ended while hidden;
     - switch-away while synthesis was pending: the first chunk started while hidden and all 3 chunks completed;
     - manual Stop: paused in 7 ms, 0 new `/api/tts` requests, call and bridge untouched;
     - supersede and page close: 0 new synthesis after close.
     
     Raw results: `.tmp/grok-piper-default-1120/browser-emulated.json` and `.log`.
   - **Real desktop mode** (headed, muted Edge window, Win32 topmost, real tab switch, Win32 minimize, real second window): partial.
     - In an earlier run of the same harness revision line (about 19:44 +08:00, console capture), real OS minimize made the page report `hidden` for 10/10 samples. Audio advanced 3.65 s in 3.67 s wall, and chunks 2 and 3 were synthesized and played while minimized. A second Edge window covering Vabes made it `hidden`, focus was lost, and playback progressed and completed. Manual Stop took 6–9 ms. That run's JSON was overwritten by later runs.
     - Later desktop runs (20:0x) were inconclusive. Windows reported every new Edge window hidden from launch, and trusted clicks did not land, likely because the display was off or the window was occluded while Alex was away. Raw output: `.tmp/grok-piper-default-1120/browser-desktop.log`.
     - On this PC, Edge did not hide tabs created through CDP `Target.createTarget`, so those runs prove nothing about tab switching.

## Offline evidence
- The Piper worker keeps its Python audit hook, which denies sockets and subprocesses for the whole inference lifetime. It uses CPUExecutionProvider only, with 2 threads, and the model hash is checked.
- In the browser runs, the fixture runs under a self-only CSP and the only server is loopback. The paths hit were `/fixture`, `/api/tts`, `/voice-cpu-pilot/message-playback.mjs`, `/voice-cpu-pilot/client.mjs` and `/blank`. There were 0 `/api/owl` (paid settings) requests, 0 unexpected paths, 0 page errors and 0 `speechSynthesis` calls.
- ElevenLabs synthesis was never run; the reserve is mocked in the node tests. The Windows network adapter was not disabled, because the remote session needs it.

## Not verified
- Real human listening on the owner's speakers; all runs used `--mute-audio`.
- A real tab switch in the owner's normal Edge or the Vabes desktop shell. Browser-native tab-switch hiding was only emulated, and real hiding was proven through minimize and occlusion.
- Edge "sleeping tabs" with long gaps between chunks; in practice the gaps are short (a few hundred ms).
- The full app suite was not rerun, because no app source changed.
- Integration into the live `app/index.html` and the monitor is left to the integrator or shared release owner, after independent review.
