# OWNER-CMD-1 — review 1 (Lane-S, STRONG)

Head `fce9efd0ba711e6cfdf4a73c482894aaaeebb681` (`cursor/OWNER-CMD-1`), base `5f97c9c01271607285f67fd26a45d0251ef41116`. Reviewer worktree `.worktrees/_review-B`, `git rev-parse HEAD` checked. Task: `prompts/OWNER-CMD-1.en.md`.

## Scope table (ruling 18)

| Scope item | Where | Result |
|---|---|---|
| 1 Router, grammar | `app/lib/owner-command-router.mjs:15-131` | **Defect** — B1 |
| 2 Runs in `chat()` after explicit forward, current text only | `app/owl-brain.mjs:766-780` (`text` = `body.text`) | Code right; **no test** for "history/passport does nothing" — B2. The hook is not limited to planning chats (`ownerCommands` only); acceptable ("any route"), noted |
| 3 Answers (`source:'local'`, shape of `localAnswer`) | router `:142-197`, `:263-284` | OK; status fields `task`, `lastResult`, `logAgeMin`, `alerts`, `vendor` exist in `status().lanes` (`monitor.mjs:317-323`) |
| 4 Yes needed, 45 s, one pending per chat | router `:203-301` | OK in code (probe: ask → nothing run; yes → one call; no/expiry/other → no call). Tests incomplete — B3 |
| 5 Running by callback, exactly one cycle, journal with source | `monitor.mjs:1319-1320`, router `:226-228` | OK: `control({action, lane:n})` → `laneSet` → one lane; callback is a constructor option used only by the router. Journal line untested — B3 |
| 6 Off switch `owl.ownerCommands` | `owl-brain.mjs:82,438,766`; off test | OK |

## Tests at the head

- Whole app suite, `app\`, Node 24, machine slot: 1581 tests, 1577 pass, 0 fail, 4 skip → 0 net-new vs control (empty list).
- Focused `owner-command-router.test.mjs` + `owl-brain.test.mjs`: 32 pass.

## Mutations (reverted, worktree clean)

| Mutation | Result |
|---|---|
| M1 run at once, before the confirmation (`runCycleControl` in the `cycle-control` branch) | caught (3 fail) |
| M3 more than one cycle (`{action, project: key}` instead of `lane: n`) | caught (3 fail) |
| M2 parse the history instead of the current text (hook passes `body.history[-1].text`) | **survives (32 pass)** — a required must-fail mutation |

## Blockers

**B1. The grammar takes ordinary speech for commands (the task's stop condition).** Probe with cycles 6/8/17 (WebMoon, Vabes):
- `запусти три теста в vabes` → `cycle-control start #17`; `запусти сборку vabes`, `запусти проект Vabes`, `run the tests for vabes`, `start the migration for webmoon codex` → a start question for a cycle. Cause: `matchLanesByHint` (`:56-82`) matches a project/lane name anywhere in the remainder, with no `цикл|cycle` word required; with a number word as the first token (`запусти три …` → 3) it is worse: any `запусти <число-слово> …` addresses a cycle.
- `цикл 8 упал, разберись почему и перезапусти`, `что с циклом 8, он завис, перезапусти и посмотри логи`, `цикл 17 — это про что` → local `cycle-status`: `STATUS_RU` (`:22`) ends in `(.+)$` and `matchLanesByHint` reads only the leading number, so a longer instruction to the architect is answered by a one-line status and never reaches the architect. The task says a phrase that only mentions a cycle inside a longer instruction is not a command.
- `запусти цикл 8 и 17` / `8, 17` → question for cycle 8 only; 17 is dropped silently.
Nothing runs without «да», but the owner's instruction is swallowed and a confirmation is asked for something he never asked.
Fix: (a) cycle-control by number requires the word `цикл|cycle` immediately before the number (digit or number word); by name requires the form `<verb> [цикл] <vendor/label> <project>` and nothing else left after removing the matched name/vendor words and the polite words; (b) status/overview: the whole remainder must be consumed by the number or project name (anchored `$` after the number token, an optional «пожалуйста» allowed) — otherwise `null`; (c) a remainder holding a second number or «и» between numbers → `null` (or a refusal «один цикл за раз»); (d) add the table of negatives above as tests, each asserting `null`.

**B2. The required mutation "parse the history" is not caught.** No test gives `chat()` a body with `history`/passport text that contains a command, and asserts nothing runs and no question is asked. Add it in `owl-brain.test.mjs` (history holds «запусти цикл 8», current text is «привет» or «да» with nothing pending → no call, no `Скажи «да»`), and show it fails under M2.

**B3. Required tests missing.** (i) third phrase while pending: not called and passed on (`proceed`) — only the «что с циклами» branch is tested; (ii) a second command replaces the first (pending holds the second cycle, «да» runs only it); (iii) the board's HOLD/error result line is returned as the answer; (iv) the journal line is written with source `chat` and with `voice`; (v) the mid-sentence negatives of B1. Run each against the router with the fake callback.

## Remaining defects (all, for one rework)

1. B1 (grammar), 2. B2, 3. B3.
4. Pending key `project|thread|chatId` collapses to `||` when the page sends none of the three; two chats would share one pending command. Check what the page sends; if nothing, fall back to a per-caller marker or refuse to arm without a chat identity.
5. Noted, no change required: the hook runs for non-planning owl chat too; fine for "any route", mention in the READY line.

## VERDICT

VERDICT: NO-GO at `fce9efd0ba711e6cfdf4a73c482894aaaeebb681` — B1 ordinary speech taken for commands and architect instructions swallowed; B2 history mutation uncaught; B3 required tests missing.
