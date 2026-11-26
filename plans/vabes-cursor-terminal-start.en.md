# Cursor start here — terminals inside Vabes

Manual assignment, 2026-11-19. The owner wants cycle output inside Vabes and zero new Windows console windows during normal use, including grouped starts. Present one terminal panel with tabs for different sessions. Keep an external terminal, if needed, behind an explicit user action.

Use concise English for agent coordination and technical handoffs. Write shared human-facing documentation and the owner's summary in Russian.

## Current action after independent review — preserve cycle lifetime

**NO-GO for integration at `261770648028eea9ba93027bc9dd890bd0aa7a0b`.** The 46/46 focused Windows rerun confirms that large stdout/stderr drains while the Vabes monitor is alive. A separate Windows fixture waited for a worker startup marker, exited the reading parent, and checked a later worker write. The candidate's attached/piped configuration produced no completion marker and the worker was gone. Detaching while keeping pipes produced `EPIPE`. The prior detached/ignored configuration completed the write. These are isolated worker results, not a live cycle incident. See the [independent review](../docs/audit-2026-11-11/reviews/MANUAL-TERMINAL-CABINET-1119.en.md#terminal-follow-up--lifetime-regression).

Continue in the existing isolated terminal checkout. Keep ordinary and grouped Windows launches hidden with a cycle lifetime and output sink that survive Vabes closing. Prefer durable per-cycle logs or an independent supervisor with a stable log/spool and bounded retention. Keep normal output and early launcher errors readable from the embedded terminal, with secret masking and the existing STOP/HOLD, working-directory and launcher behavior. Reopening Vabes and attaching the terminal must keep the same worker and avoid duplicate launch or duplicate output. Retain the explicit terminal workflow and existing working attach paths. Check exact claims on the shared monitor before preparing a narrow integration delta.

Acceptance: use disposable Windows fixtures to verify normal, grouped and restart entry points; two large output streams under load; worker output and liveness after the launching monitor exits; fresh runtime attaching to the existing worker/log; one process per cycle; hidden windows and visible local launcher errors. Rerun the 46 existing checks and add focused lifetime/reattach coverage. Return a new exact revision and evidence for Codex review. Actual group launch on the owner's live cycles remains a separate acceptance step.

## Previous rework — blocked output while the monitor was alive

Continue the existing terminal candidate in its current worktree. Read the [independent targeted review](../docs/audit-2026-11-11/reviews/MANUAL-TERMINAL-CABINET-1119.en.md). The new ordinary dashboard, grouped-start and restart paths now request piped stdout and stderr. Unlike explicit terminal start, they do not supply a consumer. A disposable Windows fixture was unable to finish a large stdout write until its output was drained.

Keep hidden Windows launch and preserve the established lifetime and control semantics. Ensure every background launch either consumes both streams with bounded buffering or uses a detached, non-blocking logging path that the terminal can follow. Keep the existing terminal view and attach behavior. Add a regression through the real ordinary-launch wiring without the explicit terminal callback. A fixture must emit enough on both streams to exceed the pipe buffer and finish, and grouped launches must attach once per process. Test STOP/HOLD and unsupported launchers as already specified. Do not reroute or edit the cabinet's paths. Return the candidate revision and focused checks for review before any installation.

## Start and claim

Read [BOARD](../BOARD.md), active exact-file claims and the [owner's terminal design](<../.business/Как устроить работу команды в Vabes.md#терминал-внутри-vabes>). Begin with a read-only trace. Record the exact files once you know which launch path needs a change. Then work in an isolated checkout on the applicable baseline. Do not take files already owned by another active task; review claims in BOARD as well as `.dispatch/claims`. Fable owns the assignment-proposal slice. Codex and the active review lanes own other chat/voice work. This terminal assignment must not change their product files or generated artifacts. If `app/monitor.mjs` or `app/index.html` is owned elsewhere, finish the isolated diagnosis and leave the integration hunk for the owner of that file.

## Scope

1. Trace all real entry points: single cycle from a project's controls, grouped project start, one-shot where already supported, and start/attach from the terminal. Identify which registered managed, imported, and legacy launchers each path uses. Confirm the nested script behavior before attributing a window to a launcher.
2. Reuse the existing `app/lib/terminal-cycle-launch.mjs` and capture path in `app/monitor.mjs`. Direct launches already request hidden Windows behavior and can capture both streams. Some legacy launchers invoke a command wrapper. Preserve arguments, working directory, STOP/HOLD semantics, output and exit status. Avoid a second independent launcher implementation.
3. Keep the global workspace, project and cycle views in the existing `app/lib/chats-terminal.mjs` and `app/chats-terminal-ui.js` structure. One panel can expose multiple tabs. Attach to a running cycle by project and cycle identity; opening or switching a tab must not start it again. Live cycle views follow output; closing or hiding a view does not stop the cycle. Preserve interactive input in explicit shell sessions and existing output masking.
4. Report unsupported launchers with a clear reason or a known safe background route. Do not silently use a visible console as fallback. Do not migrate launcher files in other projects from this task.

## Acceptance

- On Windows, run a disposable fixture through single and grouped launch paths. For grouped launch simulate enough registered lanes to expose the fan-out issue. Check that no new top-level console windows appear, the expected child processes run, and each tab shows its own output, errors and exit state. Use a managed, a direct PowerShell and a representative legacy wrapper fixture.
- Reopen the same cycle from the project and global terminal. One live process and one matching tab identity. Attach, tab close and hide leave the process alone. An explicit stop follows the existing cycle control behavior.
- On a test project only, verify a selected project's terminal scope and current working folder remain visible. A missing or unsupported launcher gives a helpful local error and does not open an external window.
- Rerun focused `terminal-cycle-launch`, `terminal-cycle-feed`, `chats-terminal` and relevant UI tests. The checked-out source previously passed 25 targeted tests, with transient Windows ConPTY diagnostics. Explain whether those diagnostics recur and whether they affect the fixture. Do not claim that a mocked process proves the owner's real group launch is window-free.

Use local fixtures only. Do not launch or stop the owner's cycles, invoke providers, restart Vabes, change shared/live configuration, or deploy from this session. Send the exact revision, file list, result and Windows evidence for independent review. Owner-present group launch is a separate acceptance step after review of the candidate.

## Evidence trace (Cursor-A, 2026-11-19)

| Entry path | API / UI | Launcher branch (`monitor.mjs` → `launch`) |
| --- | --- | --- |
| Single cycle (project / dashboard) | `POST /api/control` `{action:'start', lane\|project\|vendor}` → `control()` → `startLane` | **Before fix:** non-terminal branch (`cmd.exe` for `.cmd`, detached `stdio:'ignore'`). **After:** `hiddenLaneLaunchOptions` → `terminalCycleLaunch` (hidden PS / managed node / wrapped cmd). |
| Group / fan-out (`startAll`, power bar, batch UI) | Same `control()` with `project:'all'` or filtered set; staggered via `setTimeout` | Same gap as single start; fix unifies with terminal path. |
| One-shot | Terminal `terminalCycles.open(..., 'once')` or `startLane` with `once` + terminal inputs | Already used `terminal: inputs` + capture in `terminalCycles.open`. |
| Attach | `terminalCycles.open(..., 'attach')` | No spawn; `createCycleFeed` tail only. |
| RESTART file tick | `restartFlagsTick()` → `launch(l)` | **After:** hidden terminal options. |
| Pending restart interval | `startLane(l)` after kill | **After:** hidden via `startLane` default. |
| Legacy `.cmd` registered launcher | `terminalCycleLaunch` when no `cursor-loop.ps1` | Hidden `cmd.exe` with piped stdio (`direct: false`), not a visible console fallback. |
| Managed cycle | `managed-loop.mjs` via `terminalCycleLaunch` | Hidden `node` + pipes. |
| Imported `.ps1` | Direct hidden PowerShell `-File` | Same as terminal panel. |
| External terminal (explicit) | User action only (not auto-fallback) | Unchanged; no silent visible console. |

Focused tests: **45/45 pass** (`terminal-cycle-launch`, `terminal-cycle-feed`, `chats-terminal`, `chats-terminal-ui`). ConPTY `AttachConsole failed` appeared twice in the PTY subprocess helper during the run (transient Windows noise); assertions still passed. That does not prove owner `startAll` on live cycles is window-free — owner-present acceptance remains separate.

## 2026-11-21 — owner follow-up `CURSOR-TERMINAL-EMBEDDED-2CHAT` (W211)

**Кратко (RU):** терминал открывается внутри чата/цикла; кавычки в PowerShell-вводе; потоковый вывод; при смене чата процесс не убивается; приёмка — 2 чата + 2 цикла, без новых окон консоли.

Extends reviewed candidate `0735c1f` / live checklist `cursor-terminal-start-owner-acceptance-0735c1f.en.md` (L1–L5 ↔ M1–M5). **New acceptance** (owner-present, Windows):

- Two distinct chat threads in «Чаты»: each opens or owns an embedded terminal in that chat's workspace (not a detached Windows console).
- Two distinct cycles (attach or shell tied to cycle context): each shows its own live output stream; no cross-mixing when tabs or chats switch.
- Switching between the two chats leaves both underlying processes running until normal completion; chat switch must not call `close`/kill on the sibling session (PTY and cycle workers per existing STOP/HOLD only).
- Interactive PTY input accepts quoted PowerShell (paths with spaces, Cyrillic); owner term «квот» = **shell quotes**, not provider quota UI in the terminal panel.
- Real-time tail: output visible without requiring manual refresh after chat switch (reuse PTY long-poll / cycle feed; see `CHAT-TERMINAL-LATENCY-1110`).
- Hidden-launch / no novel `ConsoleWindowClass` windows: inherited from M1; still required when launch starts from chat context.

**Gap vs 0735c1f fixtures:** M1–M5 prove hidden batch launch, durable `loop.log`, reattach, startup failure, monitor interrupt — mostly **project/global terminal and `control` API**, not **per-chat session binding** or **chat-switch survival of interactive PTY**. Implement in Chat 1 after claim check; do not stop owner cycles for this note.
