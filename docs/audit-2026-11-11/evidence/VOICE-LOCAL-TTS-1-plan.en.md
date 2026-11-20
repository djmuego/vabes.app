# VOICE-LOCAL-TTS-1 plan

Status: planning only. No product code or tests were changed or run.

Planning reference base: baseline/primary-20261118-2200, `5f97c9c01271607285f67fd26a45d0251ef41116`. This is the source-review base, not the implementation base. The first code slice must use the newest BASELINE available when the architect queues it, and that baseline must contain applied `rc-aud-5` and a GO for `VOICE-1`; local playback cancellation is part of the requested call interruption. Later slices stack on the preceding READY head, each with its own base. Do not begin from this older baseline if those prerequisites are absent.

## 1. Candidate selection on the owner's machine

Do not pick a model from published latency claims. First compare up to three candidates on the owner's GPU using the same short Russian passage, a longer answer with numbers and punctuation, and the same voice reference sample. Keep the reference outside the repository and do not upload it. The owner must confirm rights to use the recording and inspect the exact pinned code, weights, tokenizer, and runtime licenses before selecting a candidate.

| Candidate to screen | Primary-source evidence | What the evidence does and does not establish |
|---|---|---|
| Qwen3-TTS `Qwen3-TTS-12Hz-1.7B-Base` | [Qwen3-TTS repository](https://github.com/QwenLM/Qwen3-TTS); [pinned model family card](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base) | The upstream project lists Russian among its supported languages and documents cloning and streaming capabilities; the model card labels this checkpoint Apache-2.0. The owner still needs to verify the selected runtime and checkpoint revision and measure local streaming behavior. |
| Fun-CosyVoice3 `Fun-CosyVoice3-0.5B-2512` | [CosyVoice repository](https://github.com/QwenAudio/CosyVoice); [checkpoint card](https://huggingface.co/FunAudioLLM/Fun-CosyVoice3-0.5B-2512) | The upstream README lists Russian, zero-shot cross-lingual cloning, and text/audio bi-streaming; the checkpoint card labels the weights Apache-2.0. Its advertised latency is an upstream result, not a promise for this machine. |
| VoxCPM2 `openbmb/VoxCPM2` | [VoxCPM repository](https://github.com/OpenBMB/VoxCPM); [checkpoint card](https://huggingface.co/openbmb/VoxCPM2) | The upstream README lists Russian, cloning, streaming, and Apache-2.0 for code and weights. Its reported real-time factor is measured on named hardware and must not be projected to the owner's GPU. |

Fill this owner-only comparison before choosing a runtime. Pin exact revisions and record licenses for all dependencies; do not commit weights, recordings, or local paths.

| Candidate and revisions | Code / weights / runtime license check | Download size / peak VRAM | Cold start | Warm first audio | Warm real-time factor | Cancel-to-silence | Russian pronunciation and clone listening | Keep? |
|---|---|---:|---:|---:|---:|---:|---|---|
| Qwen3-TTS | owner fills | owner fills | owner fills | owner fills | owner fills | owner fills | owner fills | owner fills |
| Fun-CosyVoice3 | owner fills | owner fills | owner fills | owner fills | owner fills | owner fills | owner fills | owner fills |
| VoxCPM2 | owner fills | owner fills | owner fills | owner fills | owner fills | owner fills | owner fills | owner fills |

Measure at least five warm generations per candidate, report median first-audio time and real-time factor, and keep cold model-load time separate. Use the same sample and prompts for all candidates. Verify that the worker can run after manual installation with outbound network unavailable. If none meets the owner's listening, memory, and cancellation needs, stop at candidate selection and let the architect choose another model or change the target.

## 2. Current application path and constraints

| Scope | Evidence in the inspected source | Consequence for the plan |
|---|---|---|
| The Chats caller uses one voice integration and a TTS client; cancellation is exposed through the integration (`app/lib/chats-voice-integration.mjs:4-36, 41-68`). | The page caller should keep calling the existing `speak`/`cancel` surface. It should not branch on model names or local paths. |
| The client posts each text chunk to `/api/owl` (`app/lib/chats-tts-client.mjs:152-200`), buffers the whole MP3 response into a Blob before playback (`:168-199`), and starts audio only after that Blob is ready (`:203-243`). Provider routing currently accepts `auto`, `elevenlabs`, `browser`, and `off` (`:294-315`). | A streamed local provider needs stream consumption inside the existing client adapter. Choose a browser-supported audio container only after the model comparison; the high-level page call stays unchanged. |
| The same client already has an `AbortController`, response-reader cleanup, and playback cleanup (`app/lib/chats-tts-client.mjs:103-115, 152-199, 203-247, 321-341`). | Connect VOICE-1 barge-in to the existing cancel path and propagate cancellation through HTTP to the worker. A canceled generation must never play a late chunk. |
| Voice settings default to `auto` and store ElevenLabs voice/model controls (`app/owl-brain.mjs:64-69`); the save path validates the current provider set and voice fields (`:530-556`). The TTS route rejects browser/off, requires an ElevenLabs key, downloads the complete response into a Buffer, caches it, and counts paid characters (`:1053-1084`). | Add local configuration without changing existing defaults or paid usage accounting. Local audio must not enter the ElevenLabs cache or usage counters. Keep any fallback to ElevenLabs explicit; the safe default for a selected local profile is silence on failure, so a local error cannot create an unexpected paid request. |
| The monitor writes the complete returned audio buffer (`app/monitor.mjs:1352-1370`) and dispatches `/api/owl` there (`:1782-1784`). | Add a separate streamed response form and handle client disconnect/backpressure. Do not buffer an entire local answer in the monitor. |
| Local STT provides a private loopback API with token authorization, bounded requests, readiness, process error handling, and close cleanup (`app/lib/monitor-local-stt-api.mjs:24-43, 45-88, 91-123`; `app/monitor.mjs:1528-1529, 1594-1598, 1827-1834`). Its worker protocol is newline-delimited JSON and loads a model before reporting ready (`app/voice-local-stt/worker.py:19-45`). | Reuse these security and lifecycle patterns, but keep one resident TTS process with one model loaded once; STT currently starts a worker per active tab and is not the TTS lifecycle to copy. |
| The TTS client and voice integration are embedded through the existing generator (`tools/prepare-main-chats-tts-integration.mjs:13-19, 45-70`); parity/integration coverage is in `app/lib/chats-tts-index-integration.test.mjs` and `app/lib/chats-tts-review.test.mjs`. | If the embedded output changes, regenerate through the existing builder path and preserve both parity checks. Do not hand-edit a generated block. |

## 3. Provider and worker design

Keep the browser-facing Chats call unchanged. Extend the existing TTS adapter with a provider contract that accepts text, language, voice profile, and an abort signal and yields audio chunks with an explicit format and sample rate. It also exposes a health/readiness result and a cancellation operation. The selected model determines the transport format only after the owner measurement; confirm that the chosen format can start browser playback before the full answer arrives.

Run local inference in a dedicated worker process modeled after the local STT boundary. Start it lazily, load the selected model once, keep it warm, report bounded health/error codes, and shut it down with the monitor. Use a bounded request queue and one active generation unless the measured GPU supports more. Define how the selected model interrupts generation; if native cancellation is unavailable, discard output immediately, prevent a second generation from overlapping, and document the resulting limit. Do not download or install Python packages or model weights at runtime.

The monitor streams worker chunks to the authenticated loopback caller with backpressure. A closed client response cancels its generation. Worker input never accepts an arbitrary path from the browser: Python, model, and reference-sample paths come from validated owner settings. Store the sample outside the repository; never include sample bytes or absolute paths in API status, logs, cache keys, error text, or board records. Do not cache local audio by transcript.

Add local TTS configuration beside the existing voice settings: provider per Russian/English voice profile, Python executable, model directory, and reference sample path. Preserve legacy `voice.provider`, `voiceRu`, and `voiceEn` behavior when no per-profile value exists. Expose only whether local TTS is configured/ready, not its paths. A `local` profile may select `ElevenLabs` fallback only when the owner explicitly enables that fallback; otherwise it fails to silence with a truthful status. Keep current `auto` semantics unchanged.

## 4. Slices, order, bases, and review gates

Each code slice is a separate Lane-K row of at most one day. The owner model comparison is an owner-present prerequisite, not a code branch. Lane-C does not install models, run inference, or change product code.

| Slice | Scope and files | Depends on / base | STRONG review points |
|---|---|---|---|
| Owner model comparison | Fill the table in section 1 for up to three pinned candidates, on the owner's machine with the owner's sample. | Before a model-specific worker row is queued. No branch. | No sample leaves the machine; exact code, weight, tokenizer, and runtime licenses checked; candidate's Russian audio, first-audio time, RTF, VRAM, and cancellation measured; no run-time network dependency. |
| `VOICE-LOCAL-TTS-WORKER-1` | Add the local worker, process manager, authenticated local API, monitor startup/shutdown wiring, and focused fake-worker tests. Candidate implementation files: `app/voice-local-tts/worker.py`, `app/lib/chats-local-tts.mjs`, `app/lib/monitor-local-tts-api.mjs`, `app/monitor.mjs`. | Owner selects a candidate. Start from the newest BASELINE containing applied `rc-aud-5` and GO `VOICE-1`. | Loads one model once; readiness and errors are bounded; malformed input, queue saturation, timeouts, worker exit, and shutdown are covered; cancel cannot leak late audio; no download, external route, transcript logging, or sample-path exposure. |
| `VOICE-LOCAL-TTS-STREAM-1` | Add the provider adapter and streamed playback/cancellation in `app/owl-brain.mjs`, `app/monitor.mjs`, `app/lib/chats-tts-client.mjs`, `app/lib/chats-voice-integration.mjs`, plus the generated Chats bundle through `tools/prepare-main-chats-tts-integration.mjs` and its tests. | Stack on the worker slice READY head. | Local playback starts before generation ends; backpressure and disconnect stop work; VOICE-1 interruption stops audio and discards late chunks; cached ElevenLabs behavior and usage counts remain unchanged; explicit local fallback cannot call ElevenLabs by default; both generated-block parity tests pass. |
| `VOICE-LOCAL-TTS-SETTINGS-1` | Add per-language provider/profile settings, validated Python/model/sample paths, ready/error status, localized settings controls, and migration tests in `app/owl-brain.mjs`, `app/lib/owl-voice-status-wire.mjs`, `app/lib/owl-voice-settings-wire.mjs`, `app/index.html` through its owning generator, and focused tests. | Stack on the stream slice READY head. | Legacy settings preserve their behavior; RU/EN profiles can select independently; missing paths fail closed; sample and model paths never appear in status/logs; local errors are clear; the default profile and paid provider are unchanged. |

For each READY, run the full app suite under Node 24, compare failing names against the baseline control list, and check both Chats parity tests and the gate under the lane rules. No real model is needed in automated tests: use fake workers and bounded fixtures. The owner performs actual inference and listening only after the candidate is applied.

## Owner-present acceptance after apply

1. In Sounds settings, select the chosen local model for the Russian voice profile and confirm the status changes from unconfigured to ready without exposing local paths.
2. Start a Russian call, speak a short prompt, and confirm the reply starts playing before the worker finishes the full utterance; fill the first-audio/RTF row in section 1.
3. Interrupt during generation and during playback. In both cases, sound stops immediately, no late chunk plays, and the next turn is not blocked by an abandoned job.
4. Repeat with the English profile, then set the provider to off and confirm silence. Confirm the existing `auto` profile still follows its previous route.
5. With fallback left at its safe default, simulate or observe a local-worker failure and confirm a clear silent failure without a paid provider request. Test ElevenLabs fallback only if the owner explicitly chooses it in settings.
6. Close or restart the board through the owner's normal flow and confirm the local worker shuts down cleanly and loads the model once on the next use.
