# VIBES-PATH-ACTIVE-DOCS (P1)

Status: READY FOR BUILD as a documentation-only task. Implementer: Cursor K. Reviewer: C.

## Goal

Remove incorrect current-workspace instructions from active Vabes documentation. The only canonical workspace is `D:\project\vabes.app`. The retired `D:\project\vibes.app` directory must not be opened, read, written, deleted, launched, or treated as a workspace. This task changes documentation only; it does not inspect that directory or alter runtime behavior.

## Evidence

- Current read-only audit: `D:\project\vabes.app\Obsidian\40 Работа\Отчёт VIBES-PATH-AUDIT 2026-11-06.md` (scan snapshot 2026-11-06 10:13 +07; 198 file/line/token rows, 218 exact occurrences across 63 files; no current `review-queue.json` matches).
- Direct current-root reads confirmed active contradictory statements at `CLAUDE.md:8`, `app/README.md:2`, `BRAND.md:22`, `brand/QA.md:3`, and the 2026-11-01 update header at line 1 of `docs/ARCHITECTURE.md`, `docs/ROADMAP-product.md`, `docs/SPEC-functional.md`, and `docs/SPEC-interface.md`.
- The owner registry row W01 in `Obsidian/40 Работа/Реестр пожеланий владельца — Vabes.md` still says the old physical path is retained. Preserve that row as history and append a dated superseding note; do not rewrite it.
- `Obsidian/00 Главное/00 Карта исполнения vNext.md:370` already names the canonical root and retired path correctly. Do not change it for this task.
- The audit found no production launch/runtime source that requires a path correction. `app/lib/legacy-path-launch.test.mjs` contains an intentional negative fixture and must remain unchanged.

## Exact file scope

After checking current file claims and confirming no active writer, edit only:

1. `CLAUDE.md`: keep the canonical root and replace contradictory wording so the rule is to avoid accessing the retired directory; mentioning its path in an explicit warning is allowed. Do not claim that merely seeing or documenting the string opens the directory.
2. `app/README.md`: change only the workspace and log-root references that point to the retired directory. Preserve the existing launcher command, server description, and all other instructions; do not run them.
3. `BRAND.md` and `brand/QA.md`: correct only statements that say the retired directory is the physical/current path. Preserve the no-global-rename rule.
4. The first-line dated update note in the four `docs/*.md` files listed above: correct the active path statement while leaving the historical body intact.
5. `Obsidian/40 Работа/Реестр пожеланий владельца — Vabes.md`: append one short Russian dated supersession for W01 with the canonical root and a link to the audit. Preserve the existing row and all prior history.

Do not edit any other file. In particular, preserve `.business/**`, `BOARD.md` history, `.dispatch` review evidence, audit reports, `Obsidian/90 Источники/**`, `plans/galaxy-refactor/**` authoring history, `brand/portfolio-webmoon/**` (another project), `site/.qa/before/**`, and the negative path test. Do not perform a global replacement.

## Workspace-state guard

At spec creation, the canonical checkout was on `cursor/W89-LIVE-LIFECYCLE-r3` at `cb13f11e65e66aa91d551de7ed1d977d7ab0ac1d`. `git status --short` showed current-root edits in `CLAUDE.md`, `docs/SPEC-interface.md`, the execution map, and the owner registry. Treat those exact files as protected input; the dirty state is not permission to overwrite them. Before implementation, re-check named file claims and current branch heads. Work only in a dedicated task worktree. Use the current root files as read-only references and make line-local changes; never copy a whole older worktree file over newer root content. If a current-root change cannot be preserved in the task branch without taking over an active writer's work, stop that file and record `BLOCKER STATE-GIT VIBES-PATH-ACTIVE-DOCS`; continue only with disjoint files if acceptance remains meaningful.

## Acceptance scenarios

- Each in-scope current instruction identifies `D:\project\vabes.app` as the active workspace and does not describe `D:\project\vibes.app` as preserved, compatible, or usable.
- The `CLAUDE.md` rule clearly prohibits opening, reading, writing, deleting, launching, or restoring the retired directory, while allowing a warning string that identifies it.
- `app/README.md` no longer directs operators to logs under the retired directory. The existing launcher path is preserved and is not invoked.
- The registry addendum supersedes W01 without changing the original row or implying new owner consent beyond the current owner instruction and canonical `START-HERE`.
- A targeted read-only search of the exact in-scope files shows no stale current-workspace claim. Any remaining old-path mention is an explicit deny/warning only. The intentional negative test and historical files remain unchanged.
- No source, launcher, config, runtime state, server, cycle, process, user data, or external project is changed or inspected.

## Dependencies and stop conditions

- Queue after the current P0 work order: `STATE-GUARD`, `OWNER-QUEUE-HYGIENE`, `BOARD-INCIDENT-SLA`, W89, then G07. Do not divert K from an active higher-priority claim.
- Before editing, verify each exact file claim and current branch/worktree. Stop if any listed file has an active writer; preserve that file and route the task only after release.
- Never access `D:\project\vibes.app`, even to test whether it exists. No launch, restart, provider call, deletion, migration, or permission change.

## Validation and delivery

Use a dedicated Cursor worktree. Inspect only the exact in-scope files and the audit report already in the canonical root. Review the focused diff, then run `rg` only against the exact allowlist above; do not scan the retired directory or Git history. No tests are needed for this documentation-only change. Submit a clean READY with the full verified SHA and list preserved files/exclusions. Runtime status remains unchanged and unverified by this task. If acceptance fails, revert only this task's own edits in its worktree; never restore the primary checkout wholesale.
