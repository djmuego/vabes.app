# PROJ-PROVIDER-1 review 1 — Lane-S (STRONG)

Head `7f3bc1243c5a24a782ef0af8de976238a83c64f2` (one commit on `4e388ecf0a966ad58e8cd31c2ec573d15cd52fb8`; stack on PROJ-EDIT-1). Reviewed 2026-11-19 in `.worktrees\_review-B` (HEAD checked with `rev-parse`). Diff `4e388ec..7f3bc12`: 10 files, +441/-39. Plan: `evidence\PROJ-PROVIDER-1-plan.en.md`.

**VERDICT: NO-GO** — the server side (templates, create, stop-only gate, process tracking) is sound and holds under mutation, but one acceptance item of the task has no test, the update path destroys the cycle's prompt, and the update has no way in from the page.

## Scope item → evidence

| Scope item | State | file:line |
|---|---|---|
| (1) Add-project form: provider select cursor/codex/claude + model | select filtered to the three providers, missing disabled with reason; model input already existed | `app/index.html` `renderProjectWizard` provider block (one line, ~28128) |
| (1) project/cycle settings: provider + model per cycle | **server only**: `project-cycle-update` exists in `monitor.mjs:856` and `project-registry.mjs` `updateCycle`; **no caller in `index.html`** (`grep project-cycle-update app/index.html`: none); plan row "Add Edit for eligible stopped registry cycles" not done | BLOCKER 3 |
| (2) folder + launcher per provider, no hardcoded path, no secret | `project-cycle-templates.mjs:59-111`: config from the provider template, workdir/`-C` replaced by the project folder, `cursor-loop.ps1` copied, `start-cycle.cmd` quoted, STOP written; probe: codex/claude/cursor folders created in a temp dir only | ok |
| (3) provider change only while stopped | `updateCycle` checks `isRunning` (loop.pid) before anything is written; test + mutation | ok (see FIX 2) |
| (4) connection per provider, missing disabled with reason | status rows carry `connection`/`connectionReason` (`project-provider-registry.mjs`); server rejects missing in create and update | server ok; **guard test of the task absent** (BLOCKER 1) |
| Out of scope held | no `lanes.json`, template folder or legacy lane touched; no start/stop action in create/update; `launch()` for ps1 managed cycles only when `cursor-loop.ps1` exists in the cycle folder; legacy Codex `managed-loop.mjs` path kept (`createLegacyCodexManagedCycleFiles`, `monitor.mjs:692`) | ok |
| Process tracking | `laneProcs` and `killLane` identify a ps1-managed cycle by its own folder and `cursor-loop.ps1`; foreign processes still answer `foreign` | ok |

## Tests (own worktree, head verified)

- Whole app suite, Node 24, machine slot: 1600 tests, 1596 pass, 0 fail, 4 skip = 0 net-new vs control `5f97c9c` (empty). Output `.tmp\audit\s-proj-provider-suite.tap` in the review worktree.
- Focused `project-registry`, `project-cycle-templates`, `project-provider-registry`, `managed-loop`: 29/29.

## Mutations (each reverted with `git checkout --`; worktree clean afterwards)

| Mutation | Result |
|---|---|
| `createCycle`: missing-provider guard removed | caught |
| `updateCycle`: running guard removed | caught |
| STOP file not written | caught |
| template workdir not replaced in args | caught |
| health `missing` forced false | caught |
| **`updateCycle`: missing-provider guard removed** | **survives** (focused registry suite 16/16) |
| **page: `connection==='missing'` removed from the select's disabled / validation conditions** | **survives** (no test reads `projectWizardProvider`; `grep` over `*.test.mjs`: none) |

## BLOCKERS

1. **The guard test the task orders is missing.** ACCEPT of the task: "guard test that the select never lists a provider with connection=missing as enabled". The only tests are registry-level. The select code (`index.html` provider block and the step-1 validation) is a line of its own that no test loads; removing the `connection==='missing'` conditions leaves the suite green. Fix: a vm test (as `project-wizard-settings.test.mjs` does for the wizard) that feeds `registry.providers` with one `connection:'missing'` row and asserts the option is `disabled`, carries the reason, is never the selected value, and that step 1 returns `managed-unavailable` for it.
2. **`updateCycle` silently overwrites the cycle's prompt.** Probe (temp dir, fake executable): create a Codex cycle with prompt `MY CUSTOM PROMPT`; `updateCycle({id, model:'m2'})` → `lane-c-prompt.md` is now the placeholder `# Cycle prompt / Work in the registered project folder only.`. Cause: `updateCycle` calls the creator with `prompt: ''` when `input.prompt` is absent and `materializeManagedCycle` writes the prompt file unconditionally (`project-cycle-templates.mjs:96-99`). A provider change leaves the old file (`lane-c-prompt.md`) next to a fresh placeholder `iteration-prompt.md`. Fix: on update keep the existing prompt text (read the current provider's prompt file) unless `input.prompt` is a string, and write it under the new provider's file name; test: custom prompt survives a model-only and a provider change; also `config.json` keys the creator does not own are not lost.
3. **No way to reach `updateCycle` from the page.** Scope items 1 and 3 name "project/cycle settings"; the plan lists an Edit action for a stopped registry cycle with provider and model. The only page change is the create select and a model label in the registry list; nothing sends `project-cycle-update`. As it stands the owner can pick a provider only at creation. Fix: Edit action on registry-created stopped cycles (`cycle.editable` is already in the status), provider select with the same disabled rule, model field, save through `project-cycle-update`; a vm test of the click path and of the payload.
4. **The update is tested at one point only, and is not atomic.** The single test checks the success path and the `cycle-running` code; it does not check that files and registry are byte-identical after the rejection (plan: "byte-identical config/registry"), nor the missing-provider guard of the update (mutation survives), nor a failure in the middle. `materializeManagedCycle` writes config, script, prompt, STOP and launcher one after the other; a failure after `config.json` leaves new config files with the old registry record (the `catch` in `updateCycle` restores the record only; `rematerializeManagedCycle`, which backs up only `config.json`, is not called by the registry). Fix: tests for (a) running → files byte-identical, (b) update to a missing provider → `managed-unavailable`, files unchanged, (c) a failing writer → files and record both as before; and restore the whole folder content on failure (backup the five files, restore in `catch`).

## FIX (non-blocking)

1. Model regex accepts a leading `-` (`--dangerously-bypass-approvals-and-sandbox` is accepted by `createCycle`; probe: `ok:true`). It lands as the value of `-m` / `--model`, so it is not a flag today, but start the class with `[A-Za-z0-9]`.
2. A provider on cooldown (`available:false` from `blockedUntil`) is rejected by create and update with `managed-unavailable`; the plan says quota cooldown is a separate fact from "missing", and a stopped cycle does not need quota to be created or renamed. Reject only `connection==='missing'`; keep the cooldown as the shown reason.
3. `updateCycle` does not require the `STOP` marker to be present; it recreates it (probe: STOP removed, process not running → update writes STOP). Acceptable and safe, but state it in a test so it stays a decision.
4. `replaceWorkdirInArgs` uses `String.replace` with a path as replacement string; a project path containing `$&` or `$'` is corrupted in the generic branch. Use a function replacement.
5. `project-cycle-templates.test.mjs` creates folders under `process.cwd()\.tmp` and does not remove them; use `os.tmpdir()` and clean up.

## Notes for the owner and the architect (not defects of this head)

- The templates are copied as ordered, and their arguments now apply to any project folder: Codex `sandbox_mode="danger-full-access"` + `approval_policy="never"`; Cursor `--trust` (the template comment says the trust was given for `D:\project\vabes.app`); Claude `--permission-mode acceptEdits` with `Bash` allowed. A cycle the owner adds for another project therefore runs with the same reach as lanes 1–1003. This is what the task text asks ("copied, not widened"); the owner should know it before the first start.
- Owner-present acceptance remains: add a Codex and a Claude cycle to PULSATORIA, see both stopped with their models, start one by hand, then change the provider of a stopped one (needs BLOCKER 3).

## Remaining defects for the rework (one list)

BLOCKER 1–4 above; FIX 1–5 may be done in the same pass.

VERDICT: NO-GO
