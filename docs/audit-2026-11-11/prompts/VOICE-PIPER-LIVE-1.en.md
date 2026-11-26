# VOICE-PIPER-LIVE-1 — «Слушать» speaks with the local voice on the live board: the server half that was never delivered (wish W209)

Priority: P0 (the owner, 2026-11-26: "локальная озвучка до сих пор не работает") · Part A: strong reviewer required (a route that starts a process) · Global rules: `00-README.en.md`, `..\lanes\LANES-RUN.en.md`

## What the owner sees

Since 21.11 a chat has the line «Озвучка сообщений» under its header, with «Локально (CPU)» chosen. He presses «Слушать» on a message: nothing is spoken, and a toast says «Локальная озвучка недоступна. Проверьте установку и запуск пилота.» After every reload the choice is «Локально (CPU)» again.

## Cause (the live folder, checked on 2026-11-26)

1. **The page asks for the local voice.** `app/index.html` (SHA-256 `ccd1cb9ff3cc2416b8e2aeb56bd7e958254bb7afddc627b8a3a5ab85c07cfbca`) loads `/voice-cpu-pilot/message-playback.mjs` (`<script type="module" data-message-playback="1119">`) and plays a message through `createMessagePlayback` (search `VOICE-MESSAGE-INTEGRATION-1119` in the main script). Its provider starts as `local`, and `createLocalTransport` of `app/voice-cpu-pilot/client.mjs` posts the text to `/api/tts`.
2. **The server has no such route.** `app/monitor.mjs` (SHA-256 `1fac89d05a86cd5f3574edb613095d52886d1ba30380b2ff7e5f777f9fe2570e`) answers `/api/tts` with its final 404 (`:1769`).
3. **Why.** The cutover of 21.11 (`.tmp\owner-horizontal-cutover-1121\install.ps1`) installed nine paths — the page, `app/lib/dashboard-browser-modules.mjs`, the two client modules of `app/voice-cpu-pilot/`, three sounds, `app/mascot-delivery.mjs`, one drawing — and required the server to stay as it was. The server half was built and tested only inside the staged package `83794f3cb1a2775dd527c7bc991ed31265a3b44a7aadae0289f630a79eb686bd` (`.worktrees\codex-project-interior-1119\.tmp\project-composition-1120\release-packaging\package\`, 7 package tests passed): `payload/app/monitor.mjs` — made from the older monitor `f0446ea3…`, so it cannot be copied over today's —, `payload/app/lib/project-release-message-tts.mjs`, and `engine.mjs`, `server.mjs`, `worker.py`, `requirements.lock.txt`, `upstream-lock.json` of the voice revision `99fb478ce1bd9f91cf484a13dd931e05c3e7c9c5`.
4. **Nothing tells the server where Piper is.** The route of the package reads `VABES_PILOT_PYTHON` and `VABES_PILOT_MODEL`; no launcher sets them. Local recognition has the same weakness: its two paths are exported only by `launch\start-monitor.ps1:63-80` (from `.tmp\voice-local-stt.json`), and `launch\restart-server.ps1` starts the server without them.
5. Piper itself is installed on this machine, outside the repository (BOARD, 21.11 02:10: model and config verified under `D:\local-models\vabes-cpu-pilot`). Engine: Piper 1.8.0, voice `ru_RU-denis-medium`, CPU only, no cloning; a warm piece of text takes about 0.6 s (BOARD, `READY FOR REVIEW VOICE-CPU-PLAYBACK-1`, 19.11 04:39; GO of row N08).

## Goal

«Слушать» with «Локально (CPU)» speaks on the live board, with no paid call. The server finds the local voice however it was started. A board without the local voice says so and does not offer it as the default.

## Part A — server (start when the BASELINE of queue row B2 is on BOARD)

1. **Engine files** in `app/voice-cpu-pilot/`, each byte-identical to the blob of revision `99fb478ce1bd9f91cf484a13dd931e05c3e7c9c5` (`git show 99fb478ce1bd9f91cf484a13dd931e05c3e7c9c5:tools/voice-cpu-pilot/<name>`). SHA-256 of the blobs:
   - `engine.mjs` — `caef5030fa8b2713c0e8fa19f65f19bf927534b3bddbbbcee74bc4f5db5d8aed`
   - `server.mjs` — `e167ae58a375f6e9a6952c49f43014f7dfda4fab98de779acf102b6adab783f5`
   - `worker.py` — `ea5dd5f0bfeffa8c111014f374e66a2da8fca0a595a9f18fdc48d26ad0ec4f99`
   - `requirements.lock.txt` — `2dd97f2a834f1bd0630bfeabab1f8954a4acd3ac32e5d81febd3e3b319bfb4e7`
   - `upstream-lock.json` — `16d473cb4e7a9644dbb487a2b2539b990363b5c527266de7037a498c2b8c1424`

   `client.mjs` and `message-playback.mjs` are already in that folder of the base; do not change them.
2. **`app/lib/project-release-message-tts.mjs`** with the content the package has (SHA-256 `a88cd7408bb241e8b3adef6a78c05d9b9282b46db79e21644ae0bd4452b58789`; the text is the constant `ttsModule` of `tools/prepare-project-release-packaging-1120.mjs` in the worktree `.worktrees\codex-project-interior-1119`, 387 bytes): `createDashboardMessageTts({ token, getPort, python, model, engine })` → `{ handle, close }`.
3. **`app/monitor.mjs`: the four insertions of the package** — the ones the function `stageMonitor` of that tool makes: the import beside the import of `serveDashboardBrowserModule`; the object `dashboardMessageTts` after `const TOKEN = …`; the route `if (pathname === '/api/tts')` right after the line `if (serveDashboardBrowserModule(req, res, here)) return;`; `void dashboardMessageTts.close();` as the first statement of `server.on('close', …)`. Each anchor stands exactly once in the live monitor of today (lines 45, 641, 1627, 1806). The python and the model come from item 4, not from `process.env` in the monitor. Besides these four, the monitor changes only by what items 4 and 5 name: one import and one call of `readLocalVoiceConfig`, the arguments of `createLocalSttApi`, and one field in `buildStatus()`.
4. **Where the voice is** — new pure module `app/lib/voice-local-config.mjs`: `readLocalVoiceConfig({ tmpDir, env, fileExists, readFile })` → `{ tts: { python, model } | null, stt: { python, modelRu, modelEn } | null }`.
   - `tts`: when `VABES_PILOT_PYTHON` and `VABES_PILOT_MODEL` are both set, they are used. Otherwise `<tmpDir>\voice-local-tts.json` with the keys `python` and `model`. The result is valid only when the python file, the model file and `<model>.json` exist; otherwise `null`.
   - `stt`: when `VABES_STT_PYTHON` and `VABES_STT_MODEL_RU` are both set, they are used (with `VABES_STT_MODEL_EN` when it is set). Otherwise `<tmpDir>\voice-local-stt.json` with the keys `python`, `modelRu` and the optional `modelEn`, checked as `launch\start-monitor.ps1:67-70` checks them (`python` is a file; `<modelRu>\am\final.mdl` is a file).
   - A missing or broken file gives `null` and one line in the server log that names the file and nothing of its content. No path leaves the server: not in a reply, not in a status, not in an error text.

   The monitor calls it once at start with `TMP` and passes `tts` to `createDashboardMessageTts` and `stt` to `createLocalSttApi` (`pythonPath`, `modelPaths`). `launch\start-monitor.ps1` stays as it is.
5. **Status.** `buildStatus()` of the monitor adds `voiceLocal: { tts: 'ready' | 'unconfigured', stt: 'ready' | 'unconfigured' }` — two words, no paths. `ready` means the configured files exist; the engine itself starts with the first request.

## Part B — page (after part A holds a GO; stacked on its head)

All of it is in the main script of `app/index.html`, outside both generated blocks: exact replacement only.

1. **The choice is kept.** `syncChatMessageProviderControl` and `selectChatMessageSpeechProvider` (search `VOICE-MESSAGE-CONTROL-1120`): the chosen provider is stored per browser in `localStorage`, key `chat.message.voiceProvider` (`local`, `elevenlabs`, `off`), and restored when the control is first drawn.
2. **An honest list.** When the last status has `voiceLocal.tts` other than `ready`, the first option reads «Локально (CPU) — не установлено» and is disabled, and a stored `local` is shown as «Выключено» until the status says `ready` (the stored value is kept). With nothing stored the default is `local` when it is ready and `off` when it is not. ElevenLabs is never chosen by the page itself: no paid call the owner did not choose.
3. **Message audio goes on when the tab is hidden** — the change of GROK-PIPER-DEFAULT-1120 (GO of row N20 at `5344695208859c25370023c3f153fc807bd8d795`, patch `72d95dbe…`), transplanted: the line `document.addEventListener('visibilitychange',()=>{if(document.hidden)stopChatMessageSpeech();});` is replaced by the comment line of that patch; `pagehide`, «Стоп», a new «Слушать» and navigation still stop the audio.

## Out of scope

The voice of a call (`app/lib/chats-tts-client.mjs` and its generated block) — the next step, ruling 86. Voice cloning, other voices, English. Installing Piper or downloading anything. `tools/voice-cpu-pilot` in the live `tools\`. The ACP pilot page (`tools/acp-page-1121`) and its server. Shipping Piper inside an installer: its licence is GPL-3.0-or-later, and the owner decides that before any distribution.

## Base, branch, mode

IMPLEMENT, Lane-K. **Part A:** branch `cursor/VOICE-PIPER-LIVE-1A`; base — the BASELINE written under queue row B2 (a BASELINE line of 2026-11-26 or later); claimable when that line is on BOARD. **Part B:** branch `cursor/VOICE-PIPER-LIVE-1B`, **stack** on the head of part A that holds the GO.

## Tests

No real Piper and no real Python in any test: the engine is a fake, as in `tools/project-release-packaging-1120.test.mjs` of `codex/project-interior-1119` (port its cases for the staged monitor).

- Part A, `voice-local-config`: the variables win; the file; no file; broken JSON; a path that does not exist gives `null`; the `stt` keys; no path in the log line or in any returned public shape.
- Part A, the route through the real wiring of the monitor: POST with the page token, the board's Origin and Host → `audio/wav` from the fake engine; no token → 403; a foreign Origin → 403; not configured → 503 `{"error":"local-unavailable"}` and no request to any other route or host; a body over 8 KB → 413; a text over 420 characters → 400; a second request while one runs → 409; a client that goes away reaches the engine's abort signal; closing the server calls `close()` of the engine.
- Part A: the five engine files equal their hashes; `voiceLocal` in the status has the two words and nothing else; `createLocalSttApi` receives the paths of the file when the variables are absent.
- Part A, mutations that must fail a test: removing the token check of the route; answering a local failure through ElevenLabs; a path in the status.
- Part B: the stored choice survives a reload; `unconfigured` disables the option and shows «Выключено» without losing the stored value; the default with nothing stored in both states; the page never selects `elevenlabs` by itself; hiding the tab does not stop message audio and `pagehide` does. `app/lib/index-main-script-parse.test.mjs` and both parity tests stay green.
- Both parts: the whole suite inside `app\`, 0 net-new against the control list of the B2 baseline.

## Acceptance (PASS), owner-present after apply

Before the first check the integrator writes `.tmp\voice-local-tts.json` with the two paths of the install under `D:\local-models\vabes-cpu-pilot` (python of its `venv`, the model `ru_RU-denis-medium.onnx`) and restarts the board.

1. In a chat, «Слушать» on a Russian message with «Локально (CPU)»: the voice starts within about two seconds the first time and faster afterwards; «Слушать» again stops it at once.
2. The ElevenLabs character counter in the sound settings is the same before and after.
3. Restart the board with its own restart: «Слушать» still speaks, and a call still recognises speech locally.
4. Part B: reload the page — the choice is the one he left. With `.tmp\voice-local-tts.json` renamed and the board restarted, the first option reads «не установлено», the choice shows «Выключено», and no error toast appears until he presses «Слушать» with a provider chosen.

## Stop conditions

An anchor of item 3 is not found exactly once in the monitor of the base: report the lines you found and stop. A need to change `app/voice-cpu-pilot/client.mjs` or `message-playback.mjs`: report and stop. A blob of item 1 does not have its hash: report and stop.
