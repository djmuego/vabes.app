# ARCH-CHOICE-1 — the owner chooses the engine and the model of an architect chat; reserve Claude → Codex → Cursor (wish W208)

Priority: P1 (the owner, 2026-11-19: "пусть я буду сам выбирать, с кем мне болтать") · Part A: strong reviewer required (a value chosen on the page reaches the arguments of a CLI) · Global rules: `00-README.en.md`, `..\lanes\LANES-RUN.en.md`

## What the owner sees

In the chat settings («Настройки чата», the sliders in the chat header) there is «Архитектор (маршрут)» with four entries. He found it only by chance. He wants to choose there, before he starts to talk, the engine — Claude, Codex or Cursor — and the model of that engine, per chat; and when the chosen engine is at its limit, the next one answers: Claude first, then Codex, then Cursor.

## What exists (code of the live folder, checked on 2026-11-19)

1. The route select: `planningArchitectRouteForUi` and `renderPlanningRouteSelectHTML` (sources of the block `VABES_PROJECT_PLAN_LAUNCH`; `planning-compose-options.mjs` is also bundled into `VABES_CHATS_HUB`). Entries `auto`, `cursor`, `codex`, `claude`; «Ещё…» adds the MCP and API channels. The choice is kept **per project** in `localStorage` (`project.planning.channel.<key>`) and sent as `architectProvider`.
2. The label of `auto` is «Авто (Codex CLI)». It is wrong: without an explicit provider the first of the reserve order answers (`app/owl-brain.mjs:762-770`).
3. The reserve works: `runArchitectWithFailover` (`app/lib/vabes-connector-executor.mjs:142-254`), health store with a block until the reset time (`app/lib/architect-provider-health.mjs`). Default order: `['claude', 'cursor', 'codex']` (`:6`).
4. No model can be chosen. Claude and Codex run with the default model of the installed CLI; Cursor always gets `composer-2.5` (`app/lib/architect-cli-mode.mjs:61`, `app/lib/planning-architect-cli.mjs:353-361, 575-578`). The page sends `executorPower`; the server only echoes it (`owl-brain.mjs:904`).
5. Claude's limit text is not recognised: `LIMIT_RX` is `/usage limit|rate limit|quota|try again at/i` (`app/lib/architect-cli-errors.mjs:29`), and Claude Code says `You've hit your session limit · resets 7:10pm (Asia/Singapore)` (the exact output is in `tools\claude-sonnet-loop\logs\2026-11-18\iteration-181822-003.log`, with the separator damaged by the console encoding). The failure gets the class `unknown`: the reserve answers, but Claude is not blocked until its reset and is tried first on every turn, and the note under the answer says «Claude: unknown».

## Goal

Per chat the owner picks the engine and its model; the chat says who answered and with which model; «Авто» follows the order Claude → Codex → Cursor; an engine at its limit is skipped until its reset time, and the chat says until when.

## Part A — server (start now)

1. **Model per request.** `/api/owl` accepts `architectModel` for the CLI routes. It is used only when it matches `^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$` **and** stands in the model list of that provider (item 2); otherwise the turn fails with a clear message and no CLI is started. It becomes one separate argument pair — `--model <id>` for Claude and Cursor, `-m <id>` for Codex — never a part of a shell string. Empty means the default of the CLI, as today. A model the CLI refuses gives the class `usage` and the message «<Провайдер> не принял модель <id>».
2. **Model lists** in `planning.providerProfiles`: per provider `models: [{ id, label }]` and `default`. Seed when the setting is empty: Claude — `sonnet`, `opus`, `haiku`; Codex — the `model` and `strongModel` of `tools\codex-loop\config.json`; Cursor — `composer-2.5`, `auto`. The settings route validates ids by the pattern of item 1, at most twelve per provider. The public projection of the settings carries the lists and the reserve order, and nothing secret.
3. **Who answered.** The reply of a turn carries `answeredBy` and `model` (the id, or `default`); the journal line of the architect channel too.
4. **Reserve order.** `DEFAULT_FAILOVER_ORDER` becomes `['claude', 'codex', 'cursor']`. A saved order stays as saved. When the owner chose an engine explicitly, that engine is tried first and the reserve follows the order, as today.
5. **Limits.** `LIMIT_RX` also matches `hit your … limit` and `limit reached`; `parseArchitectLimitRetryAt` also reads `resets <time>` with an optional IANA zone in brackets — `7:10pm`, `7pm`, `19:10`, and a date before the time (`Nov 21, 9am`): the next such moment in that zone, as an ISO string with offset. A form it cannot read gives `null`, and the present 30-minute block applies. The damaged separator of the log must not matter.

## Part B — page (after `rc-aud-5` is READY)

1. In «Настройки чата», under «Архитектор (маршрут)»: a second select «Модель» with the list of the chosen engine and «по умолчанию». Both values are kept **per chat** (project, thread, chat id); a chat with no value of its own shows the project's value. They are sent as `architectProvider` and `architectModel`.
2. The label of `auto` names the truth: «Авто: Claude → Codex → Cursor» in the saved order.
3. One status line under the selects, from the provider health in the settings projection: «Claude: лимит до 19:10 · Codex: готов · Cursor: готов».
4. The foot of an assistant message names the engine and the model («Claude · sonnet»), and the reserve note when another engine answered.
5. The context menu of a chat in the chat list gets «Движок и модель…», which opens this popover for that chat.
6. Settings → connections: the reserve order as three rows with up and down, and the model lists as editable rows (id and label).
7. Both generated blocks through their generators, parity tests green; everything else by exact replacement.

## Out of scope

Tools and role for the Codex and Cursor engines (`ARCH-EQUAL-1`). The reasoning effort. The API channels. The models of the loops. Any change of advice and work mode.

## Base, branch, mode

IMPLEMENT, Lane-K. **Part A:** branch `cursor/ARCH-CHOICE-1A`, **stack** on the head of `cursor/ARCH-SCOPE-1` that holds a GO (both change `app/lib/planning-architect-cli.mjs`); claimable when that GO is on BOARD. **Part B:** branch `cursor/ARCH-CHOICE-1B`, base — the READY head of `release/rc-aud-5-cand` (it holds the newest state of both generated blocks); claimable when that READY line is on BOARD. Part B works against a server without part A: with no model lists it shows «по умолчанию» only. No real CLI call in any test.

## Tests

- Part A: the argument tables of the three engines with and without a model; a model outside the list and a model with a forbidden character start no CLI; no shell string contains the model; the seed lists; the order default and a saved order; `answeredBy` and `model` in the reply; the limit parser on the exact log text, on the forms of item 5 and on an unreadable form; a limit failure blocks the engine until the parsed time and the reserve answers. Mutations that must fail a test: skipping the list check; putting the model into a shell string.
- Part B: per-chat storage with fallback to the project's value; the label of `auto` from the saved order; the status line for ready, limit and not installed; the message foot; the context menu item. Both parity tests, `app/lib/index-main-script-parse.test.mjs`.
- The whole suite inside `app\`, 0 net-new.

## Acceptance (PASS), owner-present after apply

1. In the architect chat open «Настройки чата», choose Claude and the model `opus`, send a message: the foot of the answer says «Claude · opus».
2. Choose Codex and its strong model in another chat: that chat answers by Codex; the first chat still says Claude.
3. «Авто» is labelled «Авто: Claude → Codex → Cursor».
4. When Claude is at its limit, the answer comes from Codex with the note «Ответил Codex · Claude: лимит до …», and the status line shows the same time.

## Stop conditions

The installed CLI of an engine has no model argument in the mode Vabes uses: report its help text for that mode and leave that engine with «по умолчанию» only.
