# ENGINE-INTEGRATION v2 — get the engine slices live without stopping the loops (chief architect, 2026-11-03 04:20 +07)

v2 replaces v1 (03:30). Changes: config/coordination files are never copied; restart preconditions and rollback triggers; guardSeen reset; who does what. Reviewers judge integration work against v2.

## Why
Since 00:27 lane K produced 25+ READY slices (STATE-GUARD, OWNER-QUEUE-HYGIENE QH-1..5, BOARD-LIVENESS-IDENTITY, LOOP-STRONG-BLOCK-ROUTING A1-x, LOOP-PROVIDER-LIMIT-WAIT A3-x, GUARD-TEXT A4, LANE-MEMORY A6, BOARD-INCIDENT-SLA, LUNA-FIRST-MEMORY, RUNNER-DISTRIBUTION). None is in the primary checkout. Until they are live the owner sees no effect.

## Roles
- Integrator: lane C (Codex). Never K (K authored every slice).
- Reviewer of the integration: the Vabes architect (BOARD `ARCHITECT REVIEW`).
- The chief architect watches the restart window and may order a rollback.

## Rules
1. Only slices with `VERDICT: GO` (or `ARCHITECT REVIEW GO`) at the exact READY SHA. NO-GO, BLOCKED and PLACEHOLDER SHAs are excluded.
2. Merge into `loops-main` inside `.worktrees\root-integ` (HARD RULES: no git operations in the primary). One merge commit per task family; `npm test` green after each merge.
3. **Never copy these from a branch or worktree into the primary:** `BOARD.md`, `.dispatch/*`, `Obsidian/*`, `tools/*/config.json`, `app/lanes.json`, `status*.json`, the project registry. They hold live state (caps, capSince, answers). A slice that needs a new config key (for example `planQueueFile`) gets it **added in place**, one key per edit, after a backup, with a BOARD line `CONFIG <lane> +<key>`.
4. Only source files are copied (app/*.mjs, app/lib/*, tools/*/cursor-loop.ps1 and their helper .mjs), file by file, after writing `.tmp\engine-integ-<stamp>\` with a backup of every replaced file and a manifest (path, sha256 before/after).
5. **Monitor restart preconditions** (all must hold): no `pendingRestart` and no queued control batch in `/api/status`; no Luna release in progress (`machine.release` empty, no `.stand-lock`, no heavy lock); no lane inside RELEASE; between 04:00–07:00 +07 or with the owner awake. The restart happens **before** any runner canary.
6. **After boot:** reset `guardSeen` to "now" for all lanes so old BLOCKED lines cannot trigger a new AUTO-STOP; verify `/api/status` answers within 60 s, lane count unchanged, `pendingRestart` empty.
7. **Rollback triggers:** `/api/status` silent > 60 s; lane count changed; any coordination file smaller than before; a lane goes working→stopped within 10 min without an owner STOP. Rollback = restore the backups from the manifest, restart once, append `ENGINE-INTEG ROLLBACK <reason>`.
8. **Runner canaries** (runner scripts take effect when a lane restarts): Vabes 1001 (Sonnet) → Vabes 1000 (C restarts itself by writing RESTART at the end of its own iteration) → Vabes 1002 (K). PASS = the next iteration is classified correctly (a RESULT line, or a limit sleep with fails=0). One lane at a time.
9. Append to BOARD: `ENGINE-INTEG <family> merged <sha> live <manifest> canary <lane> PASS|ROLLBACK`.

## Acceptance
- `/api/status` shows 0 owner-pending review verdicts (QH live).
- A MODEL_STRONG block produces a PLAN-NEEDED line and the lane takes the next task (A1 live) — evidence: lane log + BOARD.
- A provider weekly-limit refusal shows "limit until HH:MM" and the lane resumes by itself (A3 live).
- No STATE-REVERT; HEAD of the primary unchanged; no coordination file shrank.

## DAILY MODE (owner GO 2026-11-04, recorded by the chief architect)

- First window: manual, with the owner present on 2026-11-04, only after the chief architect appends `OWNER WINDOW OPEN` to BOARD.
- From then on: one automatic window every day at 06:30 local (after the 06:00 Telegram report). Same v2 steps: merge only GO-at-exact-SHA slices in `.worktrees\root-integ`, copy only source files with backup + manifest, one monitor restart, canaries 1001 → 1000 → 1002, smoke of `/api/status` and the page.
- Skip and retry at 07:30 if a Luna release holds the heavy lock, RAM < 4 GB or a lane is mid-release; skip the day after two failed attempts and raise one incident.
- Any failed smoke → automatic rollback from the backup within the same window, lanes resume, one line on BOARD and in the Telegram report: what was attempted and why it was rolled back.
- After every window the board shows «Новое сегодня» (what got connected) so the owner sees progress without reading BOARD.

## PRIMARY-DRIFT GUARD (chief architect, 2026-11-04 02:25)

The owner's Codex chats edit some UI files directly in the primary. Tonight at 02:03: `app/flow-home.js`, `app/index.html`, `app/mascot/**`, `tools/bundle-main-mascot.mjs`. The window must never overwrite such edits silently — that is how «the old interface came back».

1. Before copying, compute sha256 of every target file in the primary and compare it with the same file at the root-integ merge base. If the primary differs from the base, do NOT copy it. List it as `DRIFT <path>` in the manifest and on BOARD; it is merged by hand with the owner in the window, or the slice waits.
2. UI files are never touched by the automatic 06:30 window: `app/index.html`, `app/*.js` bundles, `app/mascot/**`, `site-v2/**`, `galaxy-preview/**`. Only the window with the owner present may touch them, and only after step 1.
3. The backup in `.tmp\engine-integ-<stamp>\` also holds the current primary copy of every DRIFT file.
4. The first window (with the owner) includes BOARD-GALAXY-ROUTE when it has a GO at the exact SHA: `/galaxy/` live, `/` unchanged.
