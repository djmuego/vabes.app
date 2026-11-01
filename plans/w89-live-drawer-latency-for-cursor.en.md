# W89 — connect Luna live conversation, right drawer and latency

Status: NEEDS BUILD / existing W89 and chat requirements, not implemented by this document. Latest direct owner: after hearing Sofa speak in chat, replying still requires another microphone click; no Luna-style interruption, drawer is not docked as requested, and there is noticeable delay. Owner is going to sleep. C resolves routine technical questions and reviews; K/verified Composer implements. Finish or safely release current claim before starting. Keep the current weekend scope/quota policy in CLAUDE.md; no new worker or unlimited retry loop.

## Source evidence and why a rename is insufficient

Current root app/owl-chat.js: submit() awaits op:chat before speak(), then speak() awaits op:tts as a full blob before playback. toggleMic() uses SpeechRecognition continuous=false, submits on recognition end and does not establish a live turn-taking session. The .vow-panel is a fixed floating400px panel, not the requested content-reserving drawer. These source observations explain missing behavior; actual delay magnitude is unmeasured.

app/voice-live-luna/README.md explicitly says the copied transport/audio library is not wired into the running Vabes conversation. Reuse transport.mjs, events.mjs, audio/micStream.mjs, micInput.mjs, capture-worklet.js, playback.mjs, frame.mjs and rms.mjs. Compare current source in D:/project/AI-Assistant-Luna/luna read-only; do not copy its secrets, customer data or the Current tasks pane. Prior W89 notes have historical model, pricing, token and timing examples: verify the actual supported contract/model before implementation rather than hardcoding them. Renaming the wake phrase alone cannot add session lifecycle, authorization and interruption.

Owner-supplied W91 evidence: .worktrees/cursor-W91-WIRE-FLIGHT at b471716a787f0c631c2941c3128b1587ce3ae8b1, including flight/audio build and sync paths. That is a separate bounded flight-audio review, not proof of W89 live conversation, drawer integration or running-app acceptance. Resolve its paths relative to its worktree; do not ask the sleeping owner where files are or copy old embedded HTML over current shell changes.

## Three bounded dependent slices

### W89-LIVE — one live conversation controller

Reuse Luna's existing implementation with a narrow Vabes adapter to the selected supported provider. One explicit Start conversation gesture grants mic access/starts the authorized session; owner can answer successive turns without clicking the microphone each time. States: off, connecting, listening, thinking, speaking, reconnecting, error. Make mic/live state visibly controllable. No background mic or paid connection on import, page load, saving a key or wake-name editing. Stop/permission revocation/unload releases mic tracks, worklets, playback, handlers and network session. Changing routes/drawer presentation never creates a second controller.

Barge-in must cancel queued and currently playing old audio and ignore late old-turn chunks. Use cancellation/turn IDs and Luna interrupted semantics; don't use a UI-only mute that lets stale speech restart. Prevent Sofa's own audio from becoming a new user turn/confirmation. Echo management must not disable all listening during speaking, as that defeats interruption. Serialize/reconcile turn transcripts into the existing single chat history; no duplicated owner commands. Existing server-side architect command route stays authoritative, and 'recorded in plan' is shown only after an actual confirmed reply with path.

Reuse configurable owner-chosen mascot/wake name (default Sofa/Софа), not a new global name replacement. Wake standby and live conversation are separate exclusive microphone owners. Existing native realtime voice and ElevenLabs TTS are separate modes: use one selected output path, clearly identify it, do not mix/double-speak or claim the chosen ElevenLabs voice automatically applies to the live provider. Preserve explicit provider/billing selection. Check actual supported model/config and permissions; no silent paid API/provider substitution. If a capability is unavailable, keep text/mic-button mode and show the precise reason; continue another approved task instead of blocking the whole queue.

### W89-DRAWER — same controller/history in right dock

Convert existing quick chat to a right-edge drawer, normally360–400px on a sufficiently wide desktop with content space reserved; narrow screens use an accessible overlay/full-width panel without horizontal clipping. Existing full Chat page, compact Home transcript and drawer share conversation/store/draft/project selection and the same live session. Close/Escape and mic/live stop are distinct and clearly labelled: collapse must not silently destroy or duplicate a live session; explicit Stop conversation releases it. Persistent visible mic indicator/stop remains available when dock collapses. Preserve focus/keyboard behavior, reduced motion and latest sidebar dock changes in root index.html; integrate only after obtaining single-writer release. No arbitrary draggable popup needed to 'magnetize' it.

### W89-LATENCY — measure and remove avoidable serialization

Record local monotonic timestamps without raw audio or secret payload: speech end/VAD decision, final transcript when relevant, provider dispatch, first model response/chunk, first audio received, first audible playback and interrupt request/playback stop. Separate cold connect, warmed turn, text-chat-plus-TTS and native live mode. No invented provider timing: report unknown if unsupported. Evaluate a small finite sample (e.g.10 turns), report individual timings and median/tail with sample size; no p95 certainty from a tiny sample.

Prefer the reusable genuine streaming path; do not wait for a whole answer and a whole synthesized blob where the selected provider supports streaming. Avoid arbitrary debounces/reconnect loops, duplicate handshakes and competing speech/event sounds. Target a natural warmed response (about1s from actual end of speech to first audible answer under stated test conditions) and interruption within300ms, but report observed results instead of promising these are achieved. Long answers shouldn't postpone the first sound unnecessarily. UI accurately shows connecting/listening/thinking/voice generation/provider error rather than an unexplained silence. No fabricated progress.

## Acceptance / scope

- Offline fake session tests: multiple turns after one start, turn IDs, interruption stops current+queued audio, stale chunks suppressed, own-TTS echo does not submit, one mic/player across Home/drawer/full page, stop/reconnect cancellation and bounded retries.
- Browser layout fixtures at390px and1366px: right dock, keyboard/focus/Escape, preserved draft/history/project; collapsed live indicator and explicit stop; no second capture after navigation.
- Delayed fake model/tts fixtures verify measured stages and state labels rather than timing sleeps that mirror implementation. Known ElevenLabs missing text_to_speech remains an actionable scope message and never automatic paid validation on save.
- A finite real-owner voice acceptance run is separate, only through explicit opted-in conversation in the configured service. No automatic paid voice/model calls to run CI or force a pass. Successful static/offline tests are not live voice acceptance.
- Keep shared source ownership, no force/yolo, no source change by C, no server restart/deployment/main push from this spec. C may review/merge loops-main only within the separately authorized current canon. No task can claim applied-to-runtime before the current app actually serves it; use latest sync procedure after source release, preserve concurrent shell/mascot changes.

## Offline owner communication

Routine file discovery, source references, fixture review and in-scope architecture are C's responsibility. 'Where to look' with paths/SHA is evidence, not a question for the owner. Label informational reports as no-answer-needed; genuine owner-only MONEY/ACCESS/PROD/DATA questions go to the existing deferred inbox. A blocked unit releases its claim or records its dependency, then the executor selects another independent approved item. Preserve hard quota/security stops; no claim of error-free or infinite operation.


## Owner reconfirms right-edge docking

Owner explicitly requires edge-attached slide-out/slide-in chat, not a freely floating popup positioned near the edge. Keep adaptive desktop content reservation and narrow-screen overlay from W89-DRAWER. Preserve one draft/history/live controller. Latest first UI task is four current owls on Home perches; coordinate shared Home/chat writers, then implement dock without duplicating voice sessions.
