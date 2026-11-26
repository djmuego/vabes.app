# AUD-17D — «Очистить мусор»: one button on the project page (slice of AUD-17, wish W200)

Priority: P0 (disk) · Block 4 · Parent: `AUD-17-supervisor-disk-cleanup-escalation.en.md`, section B · Finding: O-01 · Owner's wish of 2026-11-15: the rubbish of a project must be removable from the interface with one button · Depends on: a baseline that contains AUD-05 (the request checks guard the delete route) and AUD-17A (classifier and disk module, already live) · Strong reviewer required: this task deletes folders · Global rules: `00-README.en.md`

## Context

- Drive D: is about 97 % full. On 2026-11-14 the project had 217 linked worktrees holding 23.6 GB; each new task adds about 0.6 GB.
- Removal exists only as an owner script, `tools\disk-cleanup.ps1` (dry run, then `-Apply`): it runs `git worktree remove` without `--force` for clean agent worktrees not used for 24 hours, in three hard-coded repositories. The owner has to leave the board and use a console.
- Live modules to reuse: `app/lib/cleanup-inventory-classify.mjs` (AUD-17A), `app/lib/disk-guard.mjs` (`readDiskFree`), `app/lib/local-request-auth.mjs` (AUD-05).
- Project rule: nothing is deleted without the owner's explicit word. Here the owner's click on a list he has just seen is that word. No agent, lane or tool may trigger the removal.

## Goal

On the page of a project the owner presses «Очистить мусор», sees what will be removed and what will stay, confirms once, and gets the disk space back. Nothing that cannot be restored is ever removed.

## What counts as rubbish in this slice

Only agent worktrees of that project that can go without any loss. A worktree is **safe** when all of this holds:

1. it is a linked worktree of a repository of the project (never a primary checkout), its folder lies inside the project's root, and one of its parent folders is named `.worktrees` or `worktrees`. A project with several repositories (the roots of its cycles) is scanned once per repository (`git rev-parse --git-common-dir` tells them apart);
2. `git status --porcelain` is empty: no modified and no untracked file;
3. its ignored files are reproducible: every ignored entry lies under `node_modules`, `vendor`, `dist`, `build`, `.next`, `coverage`, `.tmp`, or is a `*.log` file. Anything else that is ignored (a local database, an `.env` file) makes the worktree **kept**, reason "ignored data", with the first five paths;
4. it is not locked, and it is not on the keep list: the working copies named in the lane configurations of the project, the control worktree `_aud-probe`, and the names listed today in `tools\disk-cleanup.ps1`; a project may add names through an optional array `cleanupKeep` in its registry record (read only here, no editor);
5. it was not used for 24 hours: the newest time among the folder and the files `index`, `HEAD`, `logs\HEAD`, `FETCH_HEAD`, `ORIG_HEAD` of its git directory (the method of `tools\disk-cleanup.ps1`);
6. no BOARD line of the project dated within the last five days names its branch or its folder.

Everything else is **kept**, each with one reason: changed files (with the count), ignored data, used recently, named on BOARD recently, locked, keep list, outside the project folder, state unknown. A project whose registry record says `cleanup: "off"` gets a disabled button with the hint «Уборка для этого проекта выключена».

Removal is lossless by construction: the branch and its commits stay in the repository; a detached tip that no branch or tag reaches gets a ref `refs/rescue/<worktree name>` before the folder goes.

## Scope

1. **Plan (server, new `app/lib/project-cleanup.mjs`).** `scanProject(project)` builds the plan with the rules above. Every process call is asynchronous (`execFile`), at most four at a time; nothing synchronous on the main thread. Sizes are counted only for safe items, by an asynchronous walk that never enters a junction or a symbolic link; a size that is not ready yet is `null`, the plan does not wait for it. Reuse the classifier of AUD-17A for the changed-files check and the BOARD mention; do not copy its code. Its class `review` for "tip not pushed or merged" does not apply here: the branch stays in the repository, so an unpushed tip is not a reason to keep a clean worktree. The decision table of this task is the list above.
2. **Apply (same module).** `applyPlan(jobId)` works through the safe items one by one. For each: check rules 2–5 again; remove junctions and symbolic links inside the worktree (depth two at most) by unlinking them, never by recursion; create the rescue ref when needed; then `git -C <repository> worktree remove <path>` — without `--force`, with a five-minute limit. A refusal or a failure makes that item `skipped` or `failed` with the first 200 characters of git's message, and the run goes on. At the end `git -C <repository> worktree prune`. The code of this task never deletes a directory tree itself: only git does.
3. **Routes (new `app/lib/monitor-project-cleanup-api.mjs`, one hook in `app/monitor.mjs`).** All three go through `authorizeLocalRequest` with the token:
   - `POST /api/project-cleanup/scan` `{ project }` → `{ jobId }`;
   - `GET /api/project-cleanup/job?id=…` → state (`scanning`, `ready`, `applying`, `done`, `failed`), progress, the plan (safe and kept items with reasons, totals), the result;
   - `POST /api/project-cleanup/apply` `{ jobId, confirmCount }` → starts the removal. It is refused when the plan is older than ten minutes, when `confirmCount` differs from the number of safe items, when the job was applied before, or when the header `x-vabes-owner-action: project-cleanup` is missing.
   One job per project at a time, kept in memory. No MCP tool, no owl action and no architect tool reaches these routes.
4. **Journal.** One JSON line per run in `.tmp\project-cleanup.jsonl` of the board (time, project, removed, skipped and failed with reasons, free space of the drive before and after from `readDiskFree`) and one line in the server log.
5. **Page.** A button «Очистить мусор» in the header of the project page (`#s-project`, the `.sh` row, after the subtitle; the Library header shows the pattern). A click opens a dialog in the page's existing dialog style:
   - while scanning: «Смотрю, что можно убрать… 57 из 213»;
   - ready: «Можно убрать: 187 рабочих копий агентов, около 15,4 ГБ. Ветки и коммиты остаются, удаляются только папки.» with a folded list (name, branch, last use, size); while some sizes are still being counted the sum shows what is known with «считаю…», and the delete button is already active; below it «Не трогаю: 26» with the counts per reason and a folded list; buttons «Удалить 187 копий» and «Отмена». No safe item → «Мусора нет», no delete button;
   - while applying: «Удалено 40 из 187»; closing the dialog does not stop the run, reopening shows the progress;
   - done: «Освобождено 15,1 ГБ» (from the drive, not from the estimate) and the list of skipped and failed items with reasons.
   The script is a new classic file `app/project-cleanup-ui.js`, served and loaded the way `app/chats-terminal-ui.js` is. In `app/index.html` only the header button and the loading line change, by exact replacement; no bundle is rebuilt. The current project is read from the state the project page already uses (name the variable in the report); texts in Russian and English through the existing pair helpers.

## Out of scope

Worktrees with changed files ("save and remove" is a later slice); `.tmp`, logs and session journals; npm, pnpm and `%TEMP%` caches (they belong to the computer, not to a project); `git gc`; deleting branches, tags or stashes; the folder `D:\project\vibes.app`; a background scan or a size badge on the button; the disk indicator of AUD-17B; changing `tools\disk-cleanup.ps1`.

## Mode

IMPLEMENT in a worktree from the newest baseline. Tests use fixture repositories in a temporary folder; no test touches a real worktree of the project.

## Files

`app/lib/project-cleanup.mjs`, `app/lib/monitor-project-cleanup-api.mjs`, `app/project-cleanup-ui.js` (all new) with tests beside them; `app/monitor.mjs` (the route hook and the static entry); `app/index.html` (two exact replacements).

## Tests

- Fixture repository: a clean old worktree is removed and its branch still exists; changed file → kept; untracked file → kept; ignored `data.sqlite` → kept with "ignored data"; ignored `node_modules` only → safe; locked → kept; used an hour ago (injected clock) → kept; named on BOARD three days ago → kept; a folder outside the project root → kept.
- A detached tip that no ref reaches: the rescue ref exists after the removal and the commit is still reachable.
- Windows: a junction inside the worktree that points to an outside folder with a marker file — after the removal the marker file is still there.
- An item that becomes dirty between scan and apply is skipped, the others are removed.
- Apply is refused: plan older than ten minutes; wrong `confirmCount`; second apply of the same job; missing header.
- Routes: no token → 403; foreign Host → 403; a GET never removes anything.
- A failed `git worktree remove` (injected) is reported as failed, and the run continues.
- No synchronous process call in the new modules.

## Acceptance (PASS), owner-present after apply

1. Open the project Vabes, press «Очистить мусор»: within a minute the dialog shows how many copies can go, about how many gigabytes, and what stays with the reasons.
2. Press «Удалить …»: the counter runs; at the end «Освобождено … ГБ» is close to the estimate, and the free space of drive D: has grown by that amount.
3. The number of local branches is the same as before (`git branch --list | Measure-Object`), the stashes are untouched, the board and the running chats keep working.
4. A second press shows «Мусора нет» or only kept items.
5. `.tmp\project-cleanup.jsonl` has the line of the run.

## Evidence

Test output; the plan of a dry scan on the live project as JSON (no apply by the implementer); the name of the state variable for the current project; how the dialog and the script loading were matched to existing patterns.

## Stop conditions

Any step would need `--force` or a recursive delete in our own code; the marker-file test of the junction case fails (report the git version and stop); the project page has no single source for the current project.
