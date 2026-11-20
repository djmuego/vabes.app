# Plans of 2026-11-19 — a fast voice, equal architects, a free local voice (wishes W207, W208, W209)

Three plan rows for Lane-C. Each row gives one file in `..\evidence\`; no code, no branch. A plan names files and lines for every claim, proposes slices of at most one day each with their order and bases, and lists what only the owner can check. The architect reads the plan and writes the implementation rows; nobody implements from a plan before that.

For these rows only, Lane-C may run the help of the installed CLIs — `claude --help`, `codex --help`, `codex exec --help`, `codex mcp --help`, `agent --help`, `agent mcp --help` — and nothing else of them: no prompt, no login, no session.

## 1. VOICE-FAST-1 — where the seconds of a spoken turn go, and how to cut them

The owner, 2026-11-19: he talks to the architect through the call in Vabes; it works, "но она с задержкой". On the Cursor route it is the slowest.

Known: a spoken phrase is an ordinary chat turn (`onTranscript` → `submitProjectPlanningMessage` → `/api/owl` → one CLI process per turn → the whole answer → `chats-tts-client.mjs`, which already splits the text into pieces of 420 characters). The board logs every turn as `architect-channel <engine> <class> exit=… ms=…` in `.tmp\loops-monitor-server.log`. At every start the owner's Claude Code runs plug-in hooks that fail with `node: command not found` (four at session start, one at the end — see `tools\claude-sonnet-loop\logs\2026-11-18\iteration-181822-003.log`).

Write `..\evidence\VOICE-FAST-1-plan.en.md`:

1. A table of one spoken turn per engine — end of speech → recognised text → request → CLI started → first output → whole answer → first sound — with the seconds taken from the real `ms` values of the last fifty turns in the server log and from the code for the steps the log does not show. Say which steps are not measured today and add a slice that logs them.
2. For each of these changes: what it saves, what it costs, which files, which base, what it depends on:
   - speech from the stream — the first sentence is spoken while the rest is written (the adapters of AUD-07 and the conversation service behind `chat.serviceV2`; what is missing between a stream event and `chats-tts-client.mjs`);
   - a call profile — in a call the prompt asks for at most three short spoken sentences with the details left in the chat, and the call may use its own model (the field `architectModel` of `ARCH-CHOICE-1`);
   - one warm process per conversation instead of a process per turn — what each installed CLI offers for it (help texts), and what it means for the single-writer rule of AUD-09A;
   - a spoken filler after 1.5 seconds of silence in `thinking`;
   - the failing plug-in hooks: what the call can do so that they do not run for the board's own turns (a flag or setting of the CLI, by its help), without touching the owner's settings;
   - a local voice front: a small local model answers small talk and questions about the board at once, and hands real work to the architect in the background, which reports when it is done. A sketch only: the interface, what it may and may not do, what it needs installed.
3. A recommended order with the expected first-sound time after each step.

## 2. ARCH-EQUAL-1 — the Codex and Cursor architects get the same eyes and the same role as Claude

Known: only the Claude route gets the Vabes MCP server (`app/lib/planning-architect-cli.mjs`, `mcpConfigPath` only for `claude`; report `..\evidence\ARCH-MCP-ALLOW-1.en.md`). On Codex and Cursor the architect cannot read the board. No engine in a chat follows the architect's role file; the role is typed by the owner into a terminal session (`..\lanes\ARCHITECT.en.md`). In advice mode Codex and Cursor are read-only, and by the comment in `tools\codex-loop\config.json` Codex on this Windows writes files only with full access — so after a switch of engine the architect cannot file a task.

Write `..\evidence\ARCH-EQUAL-1-plan.en.md`:

1. For Codex and for Cursor: the exact arguments that give one call the Vabes MCP server and nothing else of the owner's MCP servers, with the scope variables of the Claude route, and what allows its read tools in the read-only mode — each verified against the help text, which you quote.
2. The role: a project setting «файл роли архитектора» (empty by default; for Vabes `docs\audit-2026-11-11\lanes\ARCHITECT.en.md`) that adds one line to the prompt of the architect chat on every engine; where it is stored and edited; how it meets the mode line of advice mode.
3. Filing a task without write access of the engine: a board-side tool with which the architect of the current chat writes a task file, a queue row, a ruling line and a log line of its project — bounded, append-only where the file is append-only, never overwriting a task file, journaled, refused outside the architect's files. Name the tool(s), the inputs, the limits, the files of the Vabes project it would cover today, and what a project without such files gets. Say what stays impossible for the engine by design: product files, cycle control, apply.
4. Slices, order, bases, and the STRONG review points of each.

## 3. VOICE-LOCAL-TTS-1 — a local voice beside ElevenLabs

The owner, 2026-11-19: later he wants to leave the paid voice services and use a free model that clones a voice.

Known: speech goes through `app/lib/chats-tts-client.mjs` and the voice route of the owl (`app/lib/owl-voice-route.mjs`, ElevenLabs behind the board; settings `voice.*` in `app/owl-brain.mjs`). Local recognition already runs as a separate process started by the board (`app/voice-local-stt/worker.py`, `app/lib/monitor-local-stt-api.mjs`, paths in environment variables). The architect's reading of November 2026, from secondary sources, to be confirmed from the licence files by the owner: with Russian, cloning and a licence that allows commercial use — Qwen3-TTS (Apache-2.0; about 4–8 GB of video memory), Fun-CosyVoice 3 (Apache-2.0), VoxCPM2 and MOSS-TTS (Apache-2.0), Chatterbox Multilingual (MIT); without a video card and without cloning — Piper, Silero.

Write `..\evidence\VOICE-LOCAL-TTS-1-plan.en.md`:

1. The provider interface: where a second voice provider plugs in so that the page code does not change — request, streamed audio pieces, cancel (barge-in of `VOICE-1` must stop it at once), errors, the fallback to ElevenLabs and to silence.
2. The worker: a process of its own after the pattern of the recognition worker — start, health, one model loaded once, the reference sample of a voice kept outside the repository, limits, shutdown with the board. Nothing downloads at run time.
3. Settings: provider per voice (ElevenLabs or local), the path of the worker's Python and of the model, the sample.
4. The owner-present measurement on his machine for two or three candidates: time to first sound and real-time factor on his video card, and a listening test with his own sample — the form of the table he fills in.
5. Slices, order, bases.
