# STATE-GUARD (P0) - the board heals append-only files and warns when git touches the live root

Owner of the spec: chief architect. Implementer: K. Reviewer: C. Written 2026-11-02 23:3x +07. Priority 0.

## Why
On 2026-11-02 23:19:57 +07 lane K ran `git stash push -m k-dispatch` (stash e74919aff9cd224c299d4ae3af8f77db692035bb) in the PRIMARY checkout and switched the branch (reflog: cursor/W103-DISPLAY-WING-PROD-ROOT-INTEG -> cursor/W89-LIVE-LIFECYCLE-r3). Tracked coordination files were reverted to the branch version: BOARD.md (-25552 B, 106 lines from 05:16 to 23:16), .dispatch/OWNER-ANSWERS.md (-4405 B), QUESTIONS.md (-3821 B), review-queue.json, status.json, three Obsidian docs, and tools/{codex,cursor}-loop/config.json (C args flipped back to full-access, K capSince reset). The board then re-asked 36 already answered decisions and the owl called again. Six K stashes exist since 05:21 and none was ever popped. The architect restored the files byte-exact from the stash, but nothing prevents a repeat. This task is the automatic guard.

## Behaviour
Watched append-only files (config list in the board config, default): `BOARD.md`, `.dispatch/OWNER-ANSWERS.md`, `.dispatch/QUESTIONS.md`, `Obsidian/40 Работа/Реестр пожеланий владельца — Vabes.md`, `Obsidian/40 Работа/Контроль циклов до утра — 02.11.md`.
1. Snapshot store `.tmp/state-guard/` (gitignored): `<name>.last` (last good bytes), rotated hourly copies (keep 24).
2. Every 60 s (existing `guardTick`): read the file. If `current` starts with `last`: update `last`. Otherwise compute `common = longest common prefix(last, current)`. If `common >= 50%` of `last.length`: heal = `last + current.slice(common)` (this keeps lines appended after the revert); write temp file + atomic rename ONLY if the file mtime is unchanged since the read; otherwise retry on the next tick. If `common < 50%`: do not heal, raise a red alert.
3. Every heal writes one BOARD line `STATE-GUARD restored <file> +<bytes> B (cause: revert/truncate detected)` and one amber board alert in plain Russian ("git переключил или откатил файлы в основной папке - состояние восстановлено"). It must not call the owner: first receiver is the architect via the SLA ladder.
4. Git sentinel: read `.git/HEAD`; if the primary is not on `loops-main` (or the configured runtime branch) or `.git/refs/stash` mtime changed, raise the same alert with the branch name. Read-only; never run git.
5. JSON state (`status.json`, `review-queue.json`, `runtime-task-index.json`, lane `config.json`): not append-only, so no auto-heal. Keep a rolling snapshot every 10 min and alert when size drops by more than 20% or a lane config differs from the last snapshot without a board action.

## Acceptance tests (node:test, injected fs and clock)
(1) revert to base; (2) revert plus lines appended afterwards (the real incident: last 236977 B, current 212182 B, base 211425 B); (3) legitimate append; (4) concurrent write (mtime changed) -> skipped; (5) CRLF and BOM; (6) first run without snapshot; (7) divergence below 50% -> alert only; (8) heal is idempotent.
Runtime check by C after the restart gate: simulate by copying an older BOARD.md into a temp copy of the state folder, never in the live root.

## Constraints
Additive edit of `app/monitor.mjs` (shared file: re-read before write, BOARD claim and record). New logic in `app/lib/state-guard.mjs` plus tests. No git commands, no writes outside `.tmp/state-guard/` and the watched files. Restart only through the restart gate (R5).
