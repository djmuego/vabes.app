# AUD-01 — Architect route repair

Priority: P0 · Block 0 · Findings: A-01, A-02, A-05, A-07, A-08, A-17, C-08 · Depends on: AUD-00 step 1 (baseline) · Global rules: `00-README.en.md`

## Context

The architect chat calls a subscription CLI through `app/lib/planning-architect-cli.mjs`. Verified on 2026-11-11 through the live board API: the Codex route returns "CLI завершился с ошибкой. Проверь подключение и журнал канала." in 3.4 s; the Claude route answers in 10.9 s. Causes found:

- Codex arguments contain both `--sandbox workspace-write` and `--approve-for-me` (`planning-architect-cli.mjs:88-99`); codex-cli 0.164.0 rejects the pair with exit code 2.
- All chats on route "auto" resolve to Codex: `PLANNING_DEFAULT_ARCHITECT_CHANNEL = 'codex'` (`app/lib/planning-compose-options.mjs:33`) and a literal in the page (`threadId==='architect'?(selectedProvider||'codex')`).
- On a non-zero exit the stderr is dropped (`planning-architect-cli.mjs:437-439`) and `owl-brain.mjs:827-838` returns the failure as a normal reply (`ok: true, source: 'local'`) without logging.
- Replies pass through `oneLine()` (`owl-brain.mjs:76, 805`): line breaks become spaces, text is cut at 8000 characters.
- `planningWorkdirs` (`owl-brain.mjs:692-696`) knows three projects; Luna and Red Hub architects run in the Vabes repository.
- `/api/owl` rejects any body above 65 536 bytes with a plain-text 413 (`monitor.mjs:1262`); verified live: 62 KB → 200, 68 KB → 413. The page sends the message plus up to 12 unclipped history rows (`app/lib/planning-context.mjs:9-14`); Russian text is two bytes per character, so about 32 000 characters in total trigger the limit. `app/owl-chat.js:38` calls `r.json()` on the non-JSON reply, which throws, and the page shows «Нет связи с табло».

## Already applied on 2026-11-11 (hotfix by the architect, owner GO, live after the 15:30 restart)

- Item 1: Codex arguments no longer contain `--sandbox`; the test in `planning-architect-cli.test.mjs` asserts the new rule.
- Item 9: Claude and Cursor time limit is 240 s.
- Item 10, server part only: `/api/owl` accepts 512 KB, drains an over-limit body and answers JSON 413 `{ ok: false, error: 'too-large', message, limitBytes, gotBytes }` (`owlRoute` in `app/monitor.mjs`).

Keep these; do not redo them. Still open: items 2–8 and the page part of item 10 (history clipping, size check before sending, truthful handling of non-JSON and non-2xx replies in `owl-chat.js` and `requestPlanningOwlChat`). The baseline `baseline/primary-20261111-1532` already contains the hotfix.

## Goal

A message to the architect either returns the provider's answer with its formatting intact, or returns a classified error that names the real cause, and the cause is written to a journal.

## Scope

1. **Codex arguments.** Remove the conflict: keep `--approve-for-me`, drop `--sandbox workspace-write` (the flag already implies the workspace-write sandbox, see `codex exec --help` of 0.164.0). Keep the prompt on stdin and `--output-last-message`.
2. **Failure classification.** New pure module `app/lib/architect-cli-errors.mjs`: `classifyCliFailure({ channel, exitCode, signal, spawnError, stdout, stderr })` returns `{ class, retryAt, detail }`. Classes: `usage` (exit 2 and a line starting with `error:`), `limit` (text matching usage limit, rate limit, quota, "try again at"), `auth` (not logged in, login required, unauthorized), `not-installed` (spawn ENOENT or no executable), `timeout`, `empty`, `unknown`. For `limit`, parse the reset time when present ("try again at Nov 17th, 2026 6:15 AM" is local time) into `retryAt` (ISO string) or leave null. `detail` is the last 600 characters of stderr or stdout after secret masking.
3. **Return shape.** `runPlanningArchitectCli` returns on failure `{ ok: false, source, class, retryAt, detail, exitCode, ms }` plus a Russian/English message per class that states the cause, for example: «Codex: недельный лимит исчерпан, сброс 17.11 в 06:15», «Codex вызван с неверными параметрами (ошибка настройки Vabes)», «Claude Code не найден на этом компьютере».
4. **Journal.** New `app/lib/architect-channel-journal.mjs`: append one JSON line per architect call (time, channel, ok, class, exit code, duration, masked detail tail, project key, no prompt text) to `.tmp/architect-channel.log`; rotate at 2 MB to `.log.1`. Also one `slog` line per failure, written in the main thread (the CLI call runs in a worker thread, so a hook set in `monitor.mjs` does not reach it): use the brain's `log` in `owl-brain.mjs`. The user-facing message may now truthfully say «подробности — в журнале канала».
5. **Planning failure is an error.** In `owl-brain.mjs` `chat()`, for planning and meta-architect contexts return `{ ok: false, error: <class>, message, retryAt, architectProvider }` instead of `ok: true, source: 'local'`. Keep the existing shape for the owl voice context so the voice widget is unchanged.
6. **Keep formatting.** Add `chatText(s, max)` beside `oneLine`: remove control characters except `\n` and `\t`, convert `\r\n` to `\n`, collapse three or more newlines to two, trim, mask secrets, limit to 60 000 characters for planning replies. Use it for `reply`. `speak` keeps using `oneLine(…, 400)`.
7. **Working folder.** Replace `planningWorkdirs` with the registered project folder (`projectRecord(key).folder`). The orchestrator thread keeps the Vabes repository root. If the folder of a project does not exist, return a clear error; do not fall back to the Vabes repository.
8. **Default channel.** Set `PLANNING_DEFAULT_ARCHITECT_CHANNEL = 'claude'`; remove the `'codex'` literal from the page so that an empty selection means "server default". Do **not** run `tools/build-project-plan-launch.mjs` or `tools/build-chats-hub.mjs`: the live bundles have drifted from their sources and a rebuild replaces unrelated UI code (corrected on 2026-11-14 after the first review; the earlier wording of this item was an architect error). Change the two embedded copies of the constant by exact replacement. Do not edit the owner's saved setting in `owl.json`.
9. **Stopgap time limits** until AUD-07: Claude and Cursor 240 s (now 120 s); Codex stays 240 s.
10. **Request size and truthful transport errors.** Raise the body limit of `/api/owl` for the chat operation to 512 KB and answer over-limit requests with JSON `{ ok: false, error: 'too-large', limitBytes, gotBytes }` and status 413, after the body has been drained (do not destroy the socket mid-upload). On the page, clip each history row to 4000 characters before sending (the server applies the same limit in `conversationContext`) and check the size before sending: over the limit, keep the draft and show «Сообщение слишком большое: N КБ из M КБ. Сократи текст или сожми сессию». In `owl-chat.js` and `requestPlanningOwlChat`, handle non-2xx and non-JSON replies explicitly: show the HTTP status and reason; reserve «Нет связи с табло» for a real network failure.

## Out of scope

Failover (AUD-02), streaming (AUD-07), permission modes (AUD-05), any change to cycle runners, the visual design of error cards (AUD-22).

## Mode

IMPLEMENT in a worktree. Applying to runtime needs a board restart: owner-present window, restart gate.

## Files

`app/lib/planning-architect-cli.mjs`, `app/lib/architect-cli-errors.mjs` (new), `app/lib/architect-channel-journal.mjs` (new), `app/owl-brain.mjs`, `app/monitor.mjs` (`owlRoute` body limit only), `app/owl-chat.js`, `app/lib/planning-context.mjs`, `app/lib/planning-compose-options.mjs`, generated blocks and `requestPlanningOwlChat` in `app/index.html`, tests beside each module.

## Tests

- Built Codex arguments never contain `--sandbox` together with `--approve-for-me`.
- Classifier fixtures (use these exact texts): `error: the argument '--sandbox <SANDBOX_MODE>' cannot be used with '--approve-for-me'` with exit 2 → `usage`; `You've hit your usage limit. Visit https://chatgpt.com/settings/usage to purchase more credits or try again at Nov 17th, 2026 6:15 AM.` → `limit` with `retryAt` on 2026-11-17 06:15 local; ENOENT → `not-installed`; killed by timeout → `timeout`.
- Fake spawn: failing planning call → `ok: false`, class set, one journal line, masked detail (inject a fake token into stderr and assert it is absent).
- Reply `"a\r\n\r\n- b\n- c"` comes back as `"a\n\n- b\n- c"`; a 20 000-character reply is not cut.
- Project `luna` with a fixture registry folder → `cwd` equals that folder.
- A 300 KB chat body is accepted; a 600 KB body gets the JSON 413; a page-side helper clips history rows to 4000 characters; a 413 or a 500 with a text body yields a message with the status, not «Нет связи с табло».
- `app/lib/index-main-script-parse.test.mjs` passes.

## Acceptance (PASS)

All tests above pass; the baseline of other tests is unchanged. Owner-present live smoke after the restart: a message of 40 000 Russian characters is accepted; one read-only question per route: Claude answers with paragraphs preserved; Codex returns the limit message with the reset time (until 2026-11-17) or an answer; `.tmp/architect-channel.log` has a line for each call.

## Stop conditions

`owl-brain.mjs` or `index.html` is under another claim; the voice widget tests change behaviour; a fix would require reading provider credentials.
