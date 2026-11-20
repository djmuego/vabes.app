# AUD-09A review 1 — Lane-S (STRONG)

Head `5dc9ab5413d7d7098c971e4aa965b1d7f70250bd`, base `9656e3b0d1d6b4a1076dff0792d9c5568ed99b30`. Reviewed 2026-11-18 in `.worktrees\_review-B` (HEAD checked with `rev-parse`).

**VERDICT: NO-GO** — the command builder lets a folder name inject PowerShell commands, and the single-writer release half (chat free again when the terminal ends) and the route's token check are not held by any test.

## Scope table

| Scope item / test line | State | Where |
|---|---|---|
| 1 Builder: pure module, env vars, `--resume`, `--strict-mcp-config`, plan mode in advice, no forbidden flag, UUID check, absolute+existing paths | partial: **quote doubling covers ASCII `'` only (BLOCKER 1)** | `app/lib/chat-external-session.mjs:8-10,29-60` |
| 2 Lookup: legacy file, conversation bindings first, corrupt | done in code; conversation-meta and corrupt-file cases untested | `app/lib/claude-chat-session.mjs` (`lookup`, `lookupLegacy`); test only covers none/ok |
| 3 Route: token + Host + origin + owner header; server resolves folder; `copy` starts nothing; `terminal` via terminal module | done in code; auth cases mostly untested (BLOCKER 2) | `app/lib/monitor-chat-external-open-api.mjs:48-157`, wired `app/monitor.mjs:1579` |
| 4 Single writer: refuse Vabes turn while outside; 409 while a Vabes turn runs; release when terminal ends | guard both ways in code; **release not held by tests (BLOCKER 2)** | `claude-chat-session.mjs run`, route L117, `chats-terminal.mjs` close/onExit, `monitor.mjs:1524` |
| 5 Header menu, banner, reclaim, ru/en, hub through generator | done | `chats-hub.mjs`, `tools/build-chats-hub.mjs`, `app/index.html:25291-25340`; parity tests green |
| 6 Journal, no command text, no session id | done (written before the terminal is created, see FIX 3) | route L131 |
| Tests: builder table, quote in value, invalid id, no forbidden flag | invalid id/spaces/flags done; **quote in value missing** | `chat-external-session.test.mjs` |
| Tests: route no token 403, foreign Host 403, no header 403, unknown chat 404, no binding 409, running turn 409, copy creates nothing | header 403, busy 409, copy done; **no token, foreign Host, unknown chat, no binding missing** | `monitor-chat-external-open-api.test.mjs` |
| Tests: single writer with fake terminal, mutation fails | refuse/accept via registry only; terminal-end path missing | `chat-external-session.test.mjs:72` |

## Tests run (own worktree, head verified)

- Whole app suite on Node 24 in the machine slot: 1593 tests, 1589 pass, 0 fail, 4 skip; 0 net-new vs control `1e7ab83` (no failure). Output `.tmp\audit\suite-09a.tap` in the review worktree.
- Focused (builder, route, bridge, terminal): 21/21.

## Mutations (reverted with `git checkout --`; `git status` clean afterwards)

| Mutation | Result |
|---|---|
| `bridge.run` external-open guard off | caught |
| owner-action header check off | caught |
| route busy 409 off | caught |
| advice plan mode dropped | caught |
| **token check off** (`chatRequestAuthorized`) | **survives** — the only 403 test lacks the owner header, so it never reaches the token |
| **`chats-terminal.close` no longer calls `onSessionClose`** | **survives** |
| **shell exit no longer calls `onSessionClose`** | **survives** |
| **`monitor.mjs` onSessionClose no longer releases the registry** | **survives** |

Builder check with a folder named `a’; calc; ’b` (U+2019): output contains `'…\a’; calc; ’b'` unchanged. PowerShell treats U+2018/2019/201A/201B as single-quote characters, so the string ends at the first one and `calc` runs as a command in the terminal the route spawns.

## BLOCKER

1. **PowerShell injection through typographic quotes.** `psSingleQuoted` doubles only ASCII `'`. Any value that holds `‘ ’ ‚ ‛` (folder, exe, config path; the folder comes from the registry) closes the quoted string. Fix: in `chat-external-session.mjs` double each of `'‘’‚‛` (or refuse the value with a coded error); add builder tests with a folder holding each of the four characters and an ASCII `'`, asserting that every one of them is doubled in the output, and one that a value with a newline is refused. Acceptance: a mutation that reverts the character class fails the test.
2. **The single-writer release and the token check are unguarded.** Spec item 4 and Tests: "a mutation that removes either guard fails a test". Fix: (a) a `chats-terminal` test with the fake spawn: `createShellSession` with `externalOpenKey`, then `closeShellSession` / the `close` action / a pty exit each call `onSessionClose` once; (b) a route test that registers through the route and then releases through that callback, after which `bridge.run` is accepted again; (c) route tests: no token 403, foreign Host 403, bad origin 403, unknown project 404, no binding 409, corrupt binding 409, and `lookup` with `serviceV2` and a conversation binding. Acceptance: the four surviving mutations above fail a test.

## FIX

1. `resolveWorkFolder` returns `repoRoot` for every `architect` thread, also of a project other than `vabes`, while `createShellSession` opens the terminal in `dirname(dispatchDir)` of the project. Confirm both equal the working folder of the headless turn (`planning-architect-cli.mjs`) and make the env value and the terminal folder one value; spec item 3 says the terminal opens "in that folder". Add a test.
2. Race: `isOpen` is checked, then `await resolveCli()`, then `register`; two clicks pass the check and open two terminals, the first one stays unregistered. Check `isOpen` again after the await (or register a placeholder before it).
3. The journal line is written (`ok: true`) before the terminal is created; write it after success, or with `ok: false` on failure.
4. `closeShellSession` in `chats-terminal.mjs` has no caller (the page closes through the existing `close` action): remove it or use it.

No other blocker: no real `claude` call in tests, no forbidden flag in any output, the page sends no path and no command text, `index.html` hunks belong to the task, no coordination file in the diff.

VERDICT: NO-GO
