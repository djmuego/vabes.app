# GROK-1126 — inventory of the manual track, and reserve cards for the loops

For: Grok (the owner's bot, working in `D:\project\vabes.app`). From: the Vabes architect (Claude, desktop app), 2026-11-26, by the owner's word "Grok на подхвате, дай ему промпт". Read first: `docs\audit-2026-11-11\night-1115\RULINGS.en.md`, rulings 84–95; `docs\audit-2026-11-11\lanes\LANES-RUN.en.md`; `docs\audit-2026-11-11\lanes\QUEUE.en.md`; `docs\audit-2026-11-11\10-state-1126.ru.md`.

## Why

Nothing has been applied to the live board through the queue since 16.11. A large part of the work of 19–21.11 exists as branches, patches and "READY FOR COMPOSITION / HANDOFF / CYCLE-READY-CARD" lines on BOARD that wait for a "release owner" or a "page owner" who is no lane and no row. The Codex chats that wrote them are out until 21.12 (usage limit). The plan of the next candidate (`rc-aud-6`, queue row PL6, Lane-S) covers the heads that hold a GO in the queue; the rest is unknown to it. You wrote most of the reconciliation notes of that track, so you are the one who can list it.

## Hard limits

Read-only for everything except the files named below. No product code, no test code, no branch, no commit, no push. No `apply-branch.mjs`, no restart, no install script, no `/api/control`, no start or stop of a cycle. Git in `D:\project\vabes.app`: read-only commands with `--no-optional-locks`. No secret is read or printed: not `%LOCALAPPDATA%\Vabes\secrets`, no `.env`, no token file. BOARD: append-only, one atomic append per line, the time from the clock in the same command.

## Part 1 — inventory (do this first)

Write `docs\audit-2026-11-11\evidence\MANUAL-TRACK-INVENTORY-1126.en.md`: one table row for every piece of work of 2026-11-19…21 that produced a branch, a commit, a patch file or a staged package and has **no row in `QUEUE.en.md`**. Columns:

1. id (as on BOARD) and one line of what the owner would see;
2. where it is: branch and full head SHA (checked with `git rev-parse`), or the path and SHA-256 of the patch or package;
3. its base: a commit, or "patch against a pinned file `<sha>`";
4. files it changes (count and the shared ones: `app/index.html`, `app/monitor.mjs`, `app/owl-brain.mjs`, `app/lib/project-plan-launch.mjs`, `app/lib/chats-hub.mjs`);
5. verdicts: who reviewed, the BOARD line number, GO / scoped GO / NO-GO / none;
6. **live or not**: compare with the live folder by hash — `live`, `partly live (which files)`, `not live`;
7. what blocks it, in five words.

Group the rows: (a) already live through the cutover of 21.11 and other installs; (b) reviewed and not live; (c) not reviewed; (d) superseded. Under the table: the list of files in the live folder that are newer than the BASELINE `5f97c9c01271607285f67fd26a45d0251ef41116` and that **no** BOARD line explains.

Known example of what to look for, already found by the architect: the page half of local message playback is live since 21.11 (`app/voice-cpu-pilot/client.mjs`, `message-playback.mjs`, the selector in `app/index.html`), its server half (`/api/tts`, `engine.mjs`, `server.mjs`, `worker.py` of package `83794f3c…`) is not. Find the other half-deliveries of this kind and mark them in column 6.

When the file is written: one BOARD line `DONE GROK-INVENTORY-1126 <path> rows=<n> half-live=<n> unexplained-live-files=<n>`.

## Part 2 — reserve cards

The loops stood idle for five days because the queue was empty. Prepare **ten cards** for the implementer loop (Cursor), in the form of your three cards of 26.11, each as one BOARD line `CARD <id> STATUS: PLAN READY …` and all ten also in `docs\audit-2026-11-11\evidence\GROK-CARDS-1126.en.md`. Take them in this order of sources, and only what is still open (check BOARD and the code before you write a card):

1. reliability of the loops and of the board: `docs\audit-2026-11-11\01-findings.ru.md` and `08-plan.ru.md`, findings about the board freezing, status cost, restart, watchdog, logs — small server-side or test-only pieces;
2. security: `05-security.ru.md`, the S items that need no owner decision;
3. tests for behaviour that today is pinned only by a regex over source text.

Every card: test-only, docs-only, or a server-side change of at most 150 lines that touches **none** of `app/index.html`, `app/monitor.mjs`, `app/owl-brain.mjs`; base `5f97c9c01271607285f67fd26a45d0251ef41116`; the exact files; what PASS is; one breakage probe; what it must not touch. No card about voice, the chat page, the hub map or the loop scripts — those have tasks.

By ruling 94 you may put a card into the queue yourself when it is **test-only or docs-only**: append a row to `QUEUE.en.md` in a section signed by you (keep the line endings of the end of the file; never change an existing line), at most five open `K` rows of yours at a time. A card that changes server code stays a card: an architect session makes it a row.

## Report to the owner

Five lines in Russian, in your chat with him: how many rows the inventory has, how many are half-live, the three that matter most to him, how many cards you wrote, how many you queued.
