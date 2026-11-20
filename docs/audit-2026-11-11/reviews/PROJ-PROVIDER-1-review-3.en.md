# PROJ-PROVIDER-1 review 3 — Lane-S (STRONG, short form)

Head `9fa089c696ad41a2f1db1a955949a2e9aa576641` (branch `cursor/PROJ-PROVIDER-1`), previous head `e3c9d8fa563206d0d7cb051ad35b56d72e2c4a11`, base `4e388ecf0a966ad58e8cd31c2ec573d15cd52fb8`. Reviewed in `.worktrees\_review-B`, HEAD verified. Rework diff: 8 files, +193/-27, all inside the task scope (no `app/lanes.json`, no lane runner, no coordination file).

## Review-2 blockers → evidence

| Blocker | Result | file:line / evidence |
|---|---|---|
| 1 page parse error | Closed | `app/index.html:28146` (`saveProjectWizard`): both `validateProjectWizard` terms are now parenthesised, `return false` is inside the `if`. The parser tests pass in the whole suite (1608 tests, 1604 pass, 0 fail, 4 skip). |
| 2 UI test not tied to the renderer | Closed | `app/lib/project-wizard-settings.test.mjs` `runWizardRenderer` evaluates the real `renderProjectWizard` chunk of the page in `vm`; the missing option is asserted `disabled` with its reason. A second test runs the real `saveProjectWizard` and asserts the `project-cycle-update` payload (id, provider, role, model, name). Mutation: `option.disabled=false` at `index.html:28132` → 1 failure. Mutation: dropping `model` from the update payload → 1 failure. |
| 3 partial folder after a failed update | Closed | `app/lib/project-cycle-templates.mjs:100-107` `restoreManagedCycleFolder` now removes every managed artifact and prompt file that is absent from the snapshot. Own probe (Codex→Claude, `fs.writeFileSync` throwing at the k-th write into the cycle folder, k=1..5; there are 5 writes): the folder's files are byte-identical to the pre-update state at every boundary. Mutation: removing the `unlinkSync` branch → 1 failure (`restoreManagedCycleFolder removes prompt files…`). |
| 4 cooldown rejected in production | Closed | `app/monitor.mjs:93` `registryManagedProviders` now uses `managedProviderIdsFromDetails` (`app/lib/project-provider-registry.mjs`, filters `connection !== 'missing'` only). `app/project-registry.test.mjs` wires the production projection (`projectRegistryProviderDetails` with a future `blockedUntil`) and allows update during cooldown. Mutation: filter on `p.available` → 2 failures. |
| 5 unknown reported as configured | Closed | `project-provider-registry.mjs:21-23`: `installed` null/absent → `connection: 'unknown'`; test asserts it and that it stays selectable. Mutation: unknown → configured → 1 failure. The page shows no "configured" label, so nothing claims it. |

## Tests run (own worktree, at the head)

- Focused: templates + provider-registry + wizard-settings + project-registry: 30 tests, 30 pass.
- Whole app suite on Node 24 in the machine slot (released): 1608 tests, 1604 pass, 0 fail, 4 skip → 0 net-new vs the empty B1 control list. Output `.tmp\audit\pp-suite.tap` in the review worktree.
- Five mutations above, all caught; every mutation reverted, worktree clean.

## Not blocking (for Lane-K / the owner)

- Registry-level rollback of `updateCycle` is not byte-compared in a test (it is sound by reading: the registry write happens after `createManagedCycle` returns; the folder part is proven by the probe).
- Owner-present: add Codex and Claude cycles to PULSATORIA, start one by hand, change the provider of a stopped one; see the earlier "For the owner" note.

VERDICT: GO
