# PROJ-EDIT-1 review 2 — Lane-S (short form, rework of review-1)

Head `4e388ecf0a966ad58e8cd31c2ec573d15cd52fb8` (one commit on `7b9183b…`; stack base `ffbc3e85…`). Reviewed 2026-11-19 in `.worktrees\_review-B` (HEAD checked with `rev-parse`). Diff `7b9183b..4e388ec`: 4 files (index.html 1 line, project-registry.mjs 1 line of indentation, two test files).

**VERDICT: GO** — BLOCKER 1, BLOCKER 2, FIX 3 and FIX 4 of review-1 are closed and each is held by a test that fails under mutation.

## Review-1 items → evidence

| Item | Verdict | file:line |
|---|---|---|
| BLOCKER 1 Remove and «Твой проект» badge only for `source==='user'` | closed | `index.html:28122` (`project.source==='user'` for badge and Remove; Edit stays on `project.editable`); test `project-wizard-settings.test.mjs` "registry list offers remove only for user-sourced projects"; registry test "legacy projects stay editable but not removable…" (`source==='legacy'`, `editable`, `remove` → `legacy-read-only`) |
| BLOCKER 2 user-agent folder warning tested | closed | `project-registry.test.mjs` folder-change test now imports a user cycle, asserts exactly two warnings (`legacy-cycle`, `user-cycle`) with exact folder/launcher, and byte-equality of `legacyLanes` and registry `cycles` before/after |
| FIX 3 click path + format function | closed | `project-wizard-settings.test.mjs`: `formatProjectFolderChangeWarning` (empty → `''`, two kinds listed with folder and launcher) in a vm; `[data-project-edit]` handler run in a vm: calls `openProjectWizard('edit', key)` and not the workspace |
| FIX 4 indentation | closed | `project-registry.mjs:198` |

## Tests (own worktree, head verified)

- Whole app suite, Node 24, machine slot: 1596 tests, 1592 pass, 0 fail, 4 skip = 0 net-new vs control `5f97c9c` (empty). Output `.tmp\audit\s-proj-edit-r2-suite.tap` in the review worktree.
- Focused `project-registry.test.mjs` + `project-wizard-settings.test.mjs`: 18/18.

## Mutations (each reverted with `git checkout --`; worktree clean afterwards)

| Mutation | Result |
|---|---|
| Remove button back on `project.editable` | caught (test 1 of wizard-settings) |
| Badge back on `project.editable` | caught |
| `user-cycle` warning never pushed (`project-registry.mjs:81`) | caught (folder-change test) |

## Non-blocking notes

- The Remove gate is in the interface only. On the server `remove` still accepts a legacy key that already has an overlay (it deletes the overlay and the registry agents of that project) and answers `legacy-read-only` only when there is no overlay. The page no longer offers it, and the API needs the page token; if the architect wants it closed on the server too: `remove` should fail with `legacy-read-only` when `Object.hasOwn(legacyProjects, key)`.
- The UI gate test is a source-text regex plus the registry model, not a render; it fails under both mutations tried, which is enough for this slice.
- Notes of review-1 (warning text does not mention `statusFile`/`mapDocs`; junction/casing on first rename; 7 s toast) stand as owner-present checks.

## Owner-present after apply

Rename «Катюша Help» and back without restart; no «Убрать из табло» for a configuration project; change the folder of a test project with an agent and read the warning.

VERDICT: GO
