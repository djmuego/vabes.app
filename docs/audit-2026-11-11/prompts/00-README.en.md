# Audit 2026-11-11 — implementation prompts for Cursor (and other agents)

Author: Vabes architect. Source of every task: `docs/audit-2026-11-11/01-findings.ru.md` (finding IDs like A-01, P-01). Each file in this folder is one bounded task. Run one task per claim, in the order given below.

These prompts are **not** in `.dispatch/runtime-task-index.json`. Nothing here starts automatically. The owner or the planner enqueues tasks explicitly (see "Enqueue" at the end).

## How to run one task (owner)

Open `D:\project\vabes.app` in Cursor and paste:

```
Execute the task in D:\project\vabes.app\docs\audit-2026-11-11\prompts\AUD-01-architect-route-repair.en.md.
Follow D:\project\vabes.app\docs\audit-2026-11-11\prompts\00-README.en.md exactly. One task, then stop and report.
```

## Global rules (apply to every AUD task)

1. **Read first:** `CLAUDE.md`, `.dispatch/START-HERE.en.md` (HARD RULES), this file, the task file, and the findings it cites. Specifications live at absolute paths under `D:\project\vabes.app\docs\audit-2026-11-11\`. A worktree created from the baseline carries an older copy of this folder (as of 2026-11-11 15:32): always read the primary path, never the copy inside the worktree, and do not edit these files in a task branch.
2. **The primary checkout is live runtime.** Never run there: `git stash`, `checkout`, `switch`, `reset`, `restore`, `clean`, `cherry-pick`, `merge`, `rebase`, `pull`, `am`. Read-only git commands with `--no-optional-locks` are allowed.
3. **Work in a worktree:** `git worktree add .worktrees\cursor-AUD-XX -b cursor/AUD-XX <base>`. `<base>` is the baseline branch created by AUD-00 step 1 and named in the BOARD line that opens your task. Do not base on `main` or `loops-main`: they are far behind the live code. If no baseline is named, stop and append a BLOCKER line. The base is the newest `BASELINE` line on BOARD at the moment of your CLAIM (on 2026-11-15: `baseline/primary-20261115-0004`, commit `9c0c85b78777c49f41fcda56b0e6c5d43396412d`, also on `origin`). A branch made from an older baseline costs an extra step later (rule 18).
4. **Claim before editing.** Append one BOARD line: `CLAIM AUD-XX <files>`. If a listed file is under another active claim, stop and report the owner of the file. BOARD is append-only: one compact line per event, never rewrite it. BOARD is `D:\project\vabes.app\BOARD.md` in the primary, never the copy inside your worktree. Other agents append to it every few minutes: add your line with one atomic append and never re-save the whole file.
5. **Source-ready is not applied.** Your result is a reviewed branch. Applying it to the live primary is a separate step done in an owner-present window: only the files listed in the task; each live file must still equal its baseline version (hash check), otherwise merge by hand and re-test; coordination files (`BOARD.md`, `.dispatch/*`, Obsidian notes, `tools/*/config.json`) are never copied from a worktree; the board restarts only through the restart gate.
6. **Tests.** Run with Node 24 (`D:\project\tools\node\node-v24.20.0-win-x64\node.exe`). Run the focused tests named in the task plus `app/lib/index-main-script-parse.test.mjs` whenever `app/index.html` changes. Record the baseline of the same tests before your change; your change must not make the baseline worse. Generated embeds: the big bundles in `app/index.html` (`VABES_PROJECT_PLAN_LAUNCH`, `VABES_CHATS_HUB`) have drifted from their sources, so running `tools/build-project-plan-launch.mjs` or `tools/build-chats-hub.mjs` replaces live UI code with other versions (found in the AUD-01 review, 2026-11-14). Until AUD-18 reconciles them, do not run those two generators: change the source module and the embedded copy by exact replacement, and report the drift you see. For any other generator, check that the resulting diff of `app/index.html` contains only your change before you commit.
7. **No live side effects in validation:** no real provider calls (use fake executors and injected spawn), no cycle starts or stops, no Telegram messages, no account or licence operations. A task may ask for one explicit live smoke check; it is always marked "owner-present".
8. **Secrets:** never read, print or log keys, tokens, `.env` files or anything under `%LOCALAPPDATA%\Vabes\secrets`. Logs and UI show at most a masked tail.
9. **Subscriptions only.** Never add an API-key route or a paid fallback. If a CLI reports API-key mode, stop the job and report.
10. **Never use** `--force`, `--yolo`, `--dangerously-skip-permissions`, `--dangerously-bypass-approvals-and-sandbox`, `danger-full-access`.
11. **Language:** code, comments, commit messages and agent notes in English. User-facing strings in Russian and English using the existing pair helpers. Final owner report in Russian.
12. **Do not touch** (unless the task names them): voice-live (W89) files, `CHAT-CYCLE-CHILD-*` work, Home / map / sphere / cyber-home (frozen), cycle runners under `tools/*-loop/`, `app/lanes.json`, the project registry data.
13. **New behaviour sits behind a switch** (owl setting or environment flag) when the task says so; default off until the owner accepts it.
14. **Nothing is deleted.** Replacing a file is done by atomic write. Removal of data, worktrees or legacy stores needs a separate owner GO.
15. **`app/index.html`** is 17.7 MB. In the live primary it has mixed CRLF and LF line endings; git stores it with LF, so in your worktree every file is LF-only. Keep it that way (do not convert); the architect's apply step preserves the line endings of the live files. Never open and save it in an editor. Change it only through the generator scripts (generated blocks) or through a small Node script that replaces exact strings in the raw content, asserts exactly one match per replacement and writes the rest back byte for byte. Afterwards `git diff --stat` must show only the lines you meant to change.
16. **Identity on BOARD.** An interactive chat signs its lines with its own actor name (`Cursor-A`, `Cursor-B`, `Cursor-C`), never with the letter of a lane that has a running loop (for example `K`): a loop resumes the open claims of its own letter and would walk into your worktree.
17. **Review.** AUD tasks are cross-reviewed: another interactive chat (never the implementer) reviews the branch by `REVIEWER.en.md` in this folder; the Vabes architect writes the tasks and settles disputes. Write `READY AUD-XX <branch> <sha> reviewer: cross-review` and do not wait for the Codex lane. A NO-GO comes back as a file `..\reviews\AUD-XX-review-N.en.md`: carry it out on the same branch.
18. **Baselines are siblings, not a chain.** Every `baseline/primary-*` commit is a snapshot whose parent is the old `HEAD` of the primary, so two baselines have no parent-child relation. Consequences: (a) never `git merge` a baseline into a task branch and never `git rebase` a task branch without `--onto`: git then takes the old `HEAD` as the common point and reports conflicts in every file the live code changed since then, although nothing conflicts; never resolve such conflicts by hand. (b) To move finished work to a newer baseline (the integrator reports a real conflict, a test of an applied task breaks, or the architect asks), **transplant** it inside the task worktree (full steps: `TRANSPLANT.en.md` in this folder): `git switch -c cursor/<ID>-r<n> <new baseline sha>`, then `git cherry-pick <old base sha>..<old head sha>`; resolve only what really overlaps with the newly applied work; run the focused tests and the whole suite against the control list of the new baseline; append a new READY line that names the new branch, the new base and the old head it replaces. The old branch stays as it is: no force-push, nothing deleted. (c) A transplanted branch is reviewed again, but only where it differs: the reviewer compares the two ranges with `git range-diff`.

## Report format (append to BOARD as `READY AUD-XX …` and give the owner a Russian summary)

- Task ID, branch, base SHA, head SHA.
- Files changed.
- Tests: names, pass/fail counts before and after.
- Evidence requested by the task (measurements, screenshots, log lines).
- State: source-ready / applied to runtime / owner accepted. Never infer one from another.
- Remaining risks and the exact next step.

## Common stop conditions

Stop and append `BLOCKER AUD-XX <reason>` when: a listed file is claimed by someone else; the baseline hash of a live file differs at apply time; tests get worse and the cause is outside the task; the task needs new owner authority (money, access, production, data); a coordination file is shorter than before.

## Order and dependencies

| Block | ID | Title | Priority | Depends on | Strong reviewer needed |
|---|---|---|---|---|---|
| 0 | AUD-00 | Runtime and workbench separation, baseline, git guard | P0 | owner GO | yes |
| 0 | AUD-01 | Architect route repair | P0 | AUD-00 step 1 | no |
| 0 | AUD-02 | Failover and provider health | P0 | AUD-01 | no |
| 0 | AUD-03 | Unblock the server event loop | P0 | AUD-01 | no |
| 0 | AUD-04 | Runtime version, restart gate, no forced reload | P1 | AUD-00 step 1 | no |
| 0 | AUD-04A | Slice of AUD-04: server and launch scripts only (Node 24, version, gate, single instance, token route) | P1 | baseline with AUD-01; parallel with AUD-02 | no |
| 0 | AUD-04B | Slice of AUD-04: page side (renewable token, reload policy, bars) | P1 | baseline with AUD-04A; parallel with AUD-03 | no |
| 4 | AUD-18B | Slice of AUD-18: the 20 known failures (stale expectations, hermetic tests), embed drift report | P1 | baseline after rc-aud-0; parallel with AUD-03 and AUD-04B | no |
| 0 | AUD-05 | Request checks and explicit architect authority | P1 | AUD-01 | yes |
| 1 | AUD-06 | Conversation service (server) | P1 | AUD-02 | yes |
| 1 | AUD-07 | Streaming provider adapters and session bindings | P1 | AUD-05, AUD-06 | no |
| 1 | AUD-08 | Chat page on the conversation service | P1 | AUD-06, AUD-07 | no |
| 1 | AUD-09 | One session, many windows | P1 | AUD-07, AUD-08 | yes |
| 1 | AUD-10 | Council of three | P2 | AUD-07, AUD-08 | no |
| 1 | AUD-11 | Workspace panel hardening | P2 | AUD-04, AUD-08 | no |
| 2 | AUD-12 | Truthful connector status and MCP registration | P1 | AUD-02 | no |
| 2 | AUD-13 | MCP bridge tools and client package | P2 | AUD-06, AUD-09 | yes |
| 3 | AUD-14 | Split the page, cache assets, add CSP | P1 | AUD-08 | yes |
| 3 | AUD-15 | Status transport | P2 | AUD-03 | no |
| 3 | AUD-16 | Diagnostics panel | P2 | AUD-02, AUD-03 | no |
| 4 | AUD-17 | Supervisor, disk guard, cleanup inventory, escalation dedupe | P0 for disk, P1 rest | owner GO for any deletion | no |
| 4 | AUD-17A | Slice of AUD-17 with no shared files: cleanup inventory, unwired disk-guard and escalation-ledger modules | P0 | baseline only; parallel with AUD-01 | no |
| 4 | AUD-17C | Slice of AUD-17: the board starts at sign-in and comes back after a crash (launch scripts only) | P1 | baseline with AUD-04A; parallel with anything outside `launch\*` | no |
| 4 | AUD-17D | Slice of AUD-17: «Очистить мусор», one button on the project page (removes safe agent worktrees after the owner's confirmation) | P0 | baseline with AUD-05 | yes |
| 4 | AUD-18 | Green test baseline and local gate | P1 | AUD-04 | no |
| 4 | AUD-19 | Remove machine-specific paths | P2 | AUD-18 | no |
| 5 | AUD-20 | Style tokens and scale check | P2 | AUD-14 | no |
| 5 | AUD-21 | Interface defects and adaptive layout | P1 for part 1, P2 rest | part 2 after AUD-20 | no |
| 5 | AUD-22 | Chat presentation | P2 | AUD-08, AUD-20 | no |
| 6 | AUD-23 | Entitlement core, device identity, edition gates | P1 | AUD-04 | yes |
| 6 | AUD-24 | Account and licence page; retire local password sign-in | P1 | AUD-23 | no |
| 6 | WM-CONTRACT | Request to the WebMoon project | P1 | owner decision | WebMoon architect |

Suggested models, per the project rule of models: strong model for AUD-00, 05, 06, 09, 13, 14, 23 (specification details and review); Composer 2.5 or an equivalent mid model for implementation of the rest; a light model for smoke checks.

## File ownership (plan parallel work with this)

| File or area | Tasks that edit it |
|---|---|
| `app/lib/planning-architect-cli.mjs` | AUD-01, 02, 03, 05, 07 |
| `app/owl-brain.mjs` | AUD-01, 02, 05, 06 |
| `app/monitor.mjs` | AUD-03, 04, 05, 06, 14, 15, 16, 17 |
| `app/index.html` main inline script | AUD-01, 04, 08, 09, 10, 14, 21, 22 |
| `app/lib/mcp-host.mjs`, `vabes-mcp-stack.mjs` | AUD-03, 12 |
| `launch/*.ps1` | AUD-04, 17, 19 |
| `app/lib/conversation/*` (new) | AUD-06, 07, 09, 10 |
| `app/lib/license/*` (new) | AUD-23, 24 |

Tasks that share a file run one after another, never in parallel.

## Enqueue (not applied; for the planner)

To hand a task to a running lane, add an item to `.dispatch/runtime-task-index.json` in the existing shape, with an absolute spec path:

```json
{
  "id": "AUD-01",
  "decisionId": "AUDIT-20261111",
  "spec": "D:\\project\\vabes.app\\docs\\audit-2026-11-11\\prompts\\AUD-01-architect-route-repair.en.md",
  "priority": 0,
  "implementer": "K",
  "reviewer": "Vabes architect",
  "state": "queued",
  "next": "K: claim files on BOARD, create worktree from the baseline named there, implement, report READY with SHA."
}
```
