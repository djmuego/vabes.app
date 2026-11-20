# OWNER-CMD-1 — the board itself answers the owner about cycles and runs his cycle commands, in the chat and in a call (wish W207)

Priority: P0 (the owner, 2026-11-19) · Strong reviewer required: it starts and stops processes on a spoken or typed word · Global rules: `00-README.en.md`, `..\lanes\LANES-RUN.en.md`

## What the owner sees

In a call with the architect he asks about a cycle or says «запусти цикл». Every phrase goes to the architect's CLI: the answer comes after 10–20 seconds, and for a start the architect answers that it has no tool for it («Запустить циклы по-прежнему не могу: инструмента запуска нет»). He wants to ask about the cycles and to give such commands by voice, and have them done while he talks.

## Cause (code of the live folder, checked on 2026-11-19)

1. A spoken phrase is sent as an ordinary chat message: `onTranscript` → `submitProjectPlanningMessage` (inline script after `VABES_CHATS_HUB_END`) → `/api/owl` → the CLI of the route.
2. `app/owl-brain.mjs` already answers status questions without a model — `localAnswer` (`:205`), patterns `STATUS_Q`, `DECISION_Q`, `ALERT_Q`, `RELEASE_Q` — but in a planning chat this path is not used: it runs only when `!planning` (`:771-776`).
3. Starting and stopping a cycle is `control()` in `app/monitor.mjs` (`:733-749`), behind the route `POST /api/control` (`:1753`), which the buttons of the board use. No agent may reach it, and that stays so: the canon gives cycle control to the owner only.

## Goal

A message of the owner that is a question about cycles, or a command to start, stop or restart one cycle, is handled by the board at once — typed or spoken, on any route, with no model call. A command runs only after his spoken or typed «да». Everything else goes to the architect as today.

## Scope

1. **Router** — new pure module `app/lib/owner-command-router.mjs`: `parseOwnerCommand(text, { lang, cycles, projects })` → `null` or `{ kind, action?, cycle?, candidates? }`. Russian and English, matched at the start of the phrase after an optional call-sign and «пожалуйста»:
   - `cycle-status`: «что делает цикл 8», «статус цикла 8», «что с циклом восемь», "status of cycle 8";
   - `cycles-overview`: «что с циклами», «какие циклы работают», «что стоит», optionally «… проекта WebMoon»;
   - `cycle-control`: «запусти | включи | подними цикл N», «останови | выключи цикл N», «перезапусти цикл N», and by name — «запусти Codex WebMoon» (project name or key plus the cycle's label or vendor); several matches give `candidates` (at most five) and no action;
   - `confirm` («да», «подтверждаю», «запускай», «давай», "yes") and `cancel` («нет», «отмена», "no").
   Numbers: digits, and the Russian and English number words from one to twenty. A command for a whole project or for all cycles («запусти все циклы», «останови всё») is recognised and refused with the answer that this is done by the button on the board.
2. **Where it runs.** In `chat()` of `app/owl-brain.mjs`, for planning chats, before the route is chosen and after the explicit forward («Передай архитектору: …», which keeps its meaning). Only the text of the current request is parsed — never the history, the passport, a file, a tool result or an agent's answer.
3. **Answers.** `cycle-status`: one or two speakable sentences from the board status of that cycle — project and label, state, the task in work, the last result with its age, the first alert if there is one. `cycles-overview`: per project, how many work, stand, are stopped by the guard or on hold, and the numbers of those that need attention; at most six sentences. An unknown number names the numbers that exist for the nearest project. The reply has the shape of `localAnswer` (`reply`, `speak`, `mood`) with `source: 'local'`.
4. **Commands need a yes.** `cycle-control` never runs at once. The board answers «Запустить цикл 8 — WebMoon · Codex? Скажи «да» или «нет».» and keeps one pending command for this chat (project, thread, chat id) for 45 seconds. The next owner message: `confirm` runs it; `cancel` drops it; anything else drops it and is handled as an ordinary message. A `confirm` with nothing pending goes to the architect as an ordinary message.
5. **Running.** Through a callback the board passes into `createOwlBrain` — it calls `control({ action, lane: n })` for exactly one cycle, so HOLD, the guard and the start queue behave as for the button, and the board's own result line is the answer. One line in the owner's journal, as for a button, with the source `chat` or `voice`. The callback is given only to this router; no MCP tool, owl action or agent tool reaches it.
6. **Off switch.** Setting `owl.ownerCommands` (on by default); off restores today's behaviour exactly.

## Out of scope

Any tool with which an agent starts or stops cycles. Commands for a project or for all cycles. Apply, restart of the board, deleting, limits. Changes of the page: the question and the answer are ordinary messages, and in a call they are spoken by the existing path. Faster answers of the architect itself (`VOICE-FAST-1`).

## Base, branch, mode

IMPLEMENT, Lane-K. Branch `cursor/OWNER-CMD-1`; base by section 7 of `LANES-RUN.en.md`. Files expected: `app/lib/owner-command-router.mjs` and its test, `app/owl-brain.mjs`, `app/owl-brain.test.mjs`, `app/monitor.mjs` (the callback, one place). No `app/index.html`.

## Tests

No real process is started: the callback is a fake.

- Grammar table, Russian and English: every form of item 1, number words, a name with one match and with several, a whole-project phrase (refused), a phrase that only mentions a cycle inside a longer instruction to the architect (not a command).
- Flow with a fake clock: command → question, nothing run; «да» → the callback is called once with the right action and number; «нет» → not called; a third phrase → not called and passed on; expiry after 45 seconds; a second command replaces the first; «да» with nothing pending → passed to the architect.
- A command text that sits only in the history or in the passport does nothing.
- The board's refusal for a cycle on HOLD is returned as the answer; the journal line is written with the source.
- With the setting off, every existing test of `owl-brain` passes unchanged.
- Mutations that must fail a test: running without the confirmation; parsing the history; running for more than one cycle.
- The whole suite inside `app\`, 0 net-new.

## Acceptance (PASS), owner-present after apply

1. In a call: «Что делает цикл восемь?» — the answer starts within two seconds.
2. «Запусти цикл семнадцать» — the question; «да» — cycle 17 starts on the board, and the journal shows the line.
3. «Останови цикл семнадцать» — the question; «нет» — nothing happens.
4. «Запусти все циклы WebMoon» — the refusal with the hint.
5. Typed in the chat on the Codex route: «статус цикла 6» — the same instant answer.

## Stop conditions

The owl cannot get the callback without widening what `/api/owl` may do for a caller other than the page: report and stop. A phrase of the owner's ordinary speech would be taken for a command by the grammar you had to write: narrow the grammar and say which forms were left out.
