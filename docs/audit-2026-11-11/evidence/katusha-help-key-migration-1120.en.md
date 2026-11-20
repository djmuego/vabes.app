# KATUSHA-HELP-KEY-MIGRATION-1120 — isolated fixture plan

**Status:** PLAN only (no live apply). **Lane:** Cursor-C. **Owner note:** `KATUSHA-HELP-NAME-1120` on BOARD.

## Artifact paths

- Module: `.tmp/katusha-help-key-migration-1120/katusha-project-key-migration.mjs`
- Tests: `.tmp/katusha-help-key-migration-1120/katusha-project-key-migration.test.mjs`
- Fixture: `.tmp/katusha-help-key-migration-1120/fixtures/before-bundle.json`
- Inventory: `.tmp/katusha-help-key-migration-1120/inventory-summary.en.md`
- Rollback: `.tmp/katusha-help-key-migration-1120/rollback.en.md`

## Forward apply order (owner-gated)

1. Backup `app/lanes.json`, owner `projects.json`, and Katusha `.dispatch/chats/*.json` snapshots.
2. Edit lanes display fields (`projects.pulsatoria.name`, lane `project` labels for 14–20) — keys and dirs unchanged.
3. Run migrator dry-run then write on copies; verify four cycles, chat transcripts byte-identical except `project` field.
4. Reload monitor; MCP chats keep `VABES_MCP_ALLOWED_PROJECTS` containing `pulsatoria`.
5. BOARD `DONE` with backup paths.

## Rollback

See `.tmp/katusha-help-key-migration-1120/rollback.en.md`.