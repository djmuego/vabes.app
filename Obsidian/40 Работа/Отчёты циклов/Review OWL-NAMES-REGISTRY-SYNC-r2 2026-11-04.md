VERDICT: NO-GO cursor/OWL-NAMES-REGISTRY-SYNC-r2 22db71b544cd39f5bcdf2527605c9a43675ad1c4

# Review OWL-NAMES-REGISTRY-SYNC-r2 (lane S, 2026-11-04)

Worktree: `.worktrees/sonnet-review-OWL-NAMES-r2` (detached at the exact sha). Reviewed the r2 commit 22db71b (5 files, +105/-34) on top of 403a407.

## Blocking defect
`site-v2/dist/assets/team/registry.js` is syntactically broken. The regenerated file has a literal backslash-n (`\n`, two characters) between the header comment and `export const teamRegistry`, and another one at EOF, instead of real newlines. `node --check --input-type=module` -> `SyntaxError: Invalid or unexpected token`. The parent commit's file parses fine. Any public-site consumer importing this module fails to load the registry. The new tests only read `brand/agents/team-registry-v01.json`, so none of them covers the generated JS export.

## Fix for K
Regenerate registry.js from the canonical JSON with real newlines (check the generator's string escaping / how the file was written) and add a test that imports or `--check`s `site-v2/dist/assets/team/registry.js` and asserts its `teamRegistry.characters[*].nameRu === nameEn`. Submit a newer READY SHA.

## What is fine
- Prior NO-GO (Cyrillic nameRu) is addressed in the JSON: nameRu == nameEn (Latin) for all 8 heroes, Cyrillic moved to `localeAliasRu`; stable ids untouched.
- Helper `team-registry-latin-display.mjs` is small and correct; 3/3 focused tests pass.
- Mutation: set Vabes `nameRu` back to "Вабес" -> the policy test fails; reverted (worktree clean).
- `npm test` on the branch: 195/201, 6 failures; the same pre-existing failures reported by K ("pre-existing fails on branch base"); not attributed to this diff. Not SEC area.
- Consumers of `nameRu` (app/mascot/theme-settings.js etc.) not re-verified at runtime; static only. No restart, no network.
