# PROJ-EDIT-1 review 1 — Lane-S (normal form)

Head `7b9183b4ef667d4c54a52cb0e02502382cbb0a3b` (three commits on `ffbc3e85d6b050b999e7491585de00624febcd49`, the stack base). Reviewed 2026-11-18 in `.worktrees\_review-B` (HEAD checked with `rev-parse`). Plan: `evidence/PROJ-EDIT-1-plan.en.md`; task: `prompts/PROJ-EDIT-1.en.md`.

**VERDICT: NO-GO** — the registry core is sound (overlay, validation, no write on failure, key never changes), but the interface now offers «Убрать из табло» on projects that still come from `lanes.json`, one must rule of the task (the folder warning lists the cycles) is held by no test for user-created agents, and the new Edit click path has no test.

## Scope table (ruling 18)

| Scope item | Verdict | file:line |
|---|---|---|
| (1) legacy project editable through an overlay keyed by the stable key; `lanes.json` not written; key unchanged | met | `project-registry.mjs` `ensureEditableProject` (L181-195), `update` (L196-228); probe: overlay keys are exactly `key,name,folder,createdAt`, `lanes.json` is not touched by any code path |
| (1) validation on the server: name length, absolute existing folder, icon from the existing set | met | `update` L196-228, `PROJECT_ICON_IDS` equals the 16 ids of `project-icons.js:4-23`; failed update (blank name, bad icon, unknown key) writes no file (probe) |
| (2) Edit button on project page and in the list, same form prefilled | met in code, **no test of the click** | `project-plan-launch.mjs:530-537,1940-1945`; delegation `index.html:27247` (`data-project-edit` → `openProjectWizard('edit', key)`); only the render of the button is tested (`project-plan-launch.test.mjs`) |
| (3) folder change validates the path and warns, does not rewrite | met for legacy cycles; **user-agent warning untested** | `folderChangeWarnings` L62-83; `formatProjectFolderChangeWarning` `index.html` (toast, 7 s) |
| (4) new name everywhere | met through the existing data path (`projectMutation` re-applies the registry); regression tests added for chats, compact report, PDF report | `chats-hub.test.mjs`, `report-compact.test.mjs`, `pdf-report.test.mjs` |
| Guard test: legacy editable, key unchanged after rename | met | `project-registry.test.mjs` "legacy project rename keeps key and writes minimal overlay" |

## Tests run (own worktree, head verified)

- Whole app suite on Node 24 in the machine slot: 1592 tests, 1588 pass, 0 fail, 4 skip; failing names empty = 0 net-new vs control `5f97c9c` (empty). Output `.tmp\audit\s-proj-edit-suite.tap` in the review worktree. Parity test of the generated block is inside the suite and green.
- Focused `project-registry.test.mjs` + `project-plan-launch.test.mjs`: 43/43.

## Mutations (reverted with `git checkout -- app/project-registry.mjs`; status clean afterwards)

| Mutation | Result |
|---|---|
| icon allowlist removed | caught |
| folder warning never returned | caught |
| legacy projects not editable | caught |
| **warnings ignore the user-created cycles** (`for (const cycle of [])`) | **survives** — see BLOCKER 2 |

## BLOCKERS

1. **«Убрать из табло» is offered for every legacy project and does not do what it says.** `renderProjectRegistry` (`index.html:28122`) shows the Edit and Remove buttons for `project.editable`; the commit makes `editable` true for every `lanes.json` project (`project-registry.mjs:136`). Probe on a fixture: `remove` of a legacy project that has no overlay yet returns `legacy-read-only` (the button errors); after the first rename, `remove` succeeds and silently deletes the overlay (name and icon come back to the configuration values) **and every registry-created agent record of that project** (`remove` filters `data.cycles` by the key). The badge also reads «Твой проект» for them (`project.editable ? … : 'Из конфигурации'`). Fix: decide by `source`, not by `editable` — Remove only when `source === 'user'`, badge «Из конфигурации» while `source === 'legacy'`; or, if a reset of the overlay is wanted, a separate honest «Сбросить название» action — but that is not asked by the task. Test: a vm/registry test that a legacy project has no remove action.
2. **The folder warning for user-created agents is held by no test** (mutation M3 survives). The test titled "…legacy and user cycle paths…" builds one legacy lane only and asserts `length >= 1`; it never creates a registry cycle and never asserts that the paths are unchanged. Fix: add a second cycle through `registry.importCycle`/the fixture, assert one warning of kind `user-cycle` and one of `legacy-cycle` with exact folder/launcher, assert both cycle records and `legacyLanes` are byte-identical before and after.

## FIXES (same rework; each is cheap)

3. **No test of the new interface path.** `index.html:27247` (click delegation, placed before the card-select handler), `formatProjectFolderChangeWarning` and the toast branch in `saveProjectWizard` are covered by nothing; the plan (step 2, "click-path coverage") promised it. Add a vm test on the extracted functions or extend `project-nav-page-call.test.mjs`: a click on `[data-project-edit]` calls `openProjectWizard('edit', key)` and does not open the workspace; `formatProjectFolderChangeWarning` returns `''` for no warnings and lists name, folder and launcher for one.
4. `update` (first lines): the `if (!key …)` line has lost its indentation (two spaces instead of four) — style only.
5. The warning replaces the «Проект сохранён» toast and is shown for 7 s (`toast`, `index.html:24044`); a list of several paths may not be readable in that time and the text is plain `textContent` (check line breaks). Not a blocker; see the owner check.

## Notes for the architect (no action required for the verdict)

- After a folder change the warning lists only cycle directories and launchers. `statusFile`, `claims` and `mapDocs` of a legacy project stay in the configuration (`merged` keeps `legacy.statusFile`), so the board keeps reading status from the old folder. That is consistent with "do not rewrite", but the warning text does not say so.
- The `project-has-cycles` guard of a folder change is gone by the task (warn instead of block); the entry in `FAILURES` is now unused.
- The folder the wizard sends back is passed through `realpathSync.native`; where the configured path is a junction or has a different casing the first rename may record the resolved path and report a folder change. Not reproduced; owner-present check.

## Owner-present after apply

Rename «Катюша Help» (or any legacy project) from the interface and back without a restart; the name survives a restart; open the list and check that no «Убрать из табло» is offered for a configuration project (after fix 1); change a folder of a test project that has an agent and read the warning.

## Rework scope (for Lane-K, strictly by this list)

BLOCKER 1, BLOCKER 2, FIX 3 (and FIX 4 in the same commit). Nothing else; no change to the generated block expected beyond what the parity test demands.

VERDICT: NO-GO
