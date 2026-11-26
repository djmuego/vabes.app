# AUD-18C cross-review 1

Reviewer: **Cursor-A** (did not implement) · Implementer: Cursor-B (chat 2) · Branch: `cursor/AUD-18C` · Base: `43d155a64e6f4a31c13a4f4c7cf6ba76eddac3ce` (`cursor/AUD-18B-r2`) · Head: `56b645f3f70ba3597e8f1d2fad6ffa3afac374a2` · Task: AUD-18 items 3–6 (ruling 7, 25)

**Verdict: GO**

## Diff scope

`git diff --name-status 43d155a..56b645f`: `tools/check-embeds.mjs`, `tools/check-embeds.test.mjs`, `tools/gate.ps1`, `package.json`, `embed-known-drift-allowlist.json`, `.github/workflows/gate.yml`. No `app/index.html`, no coordination files.

## Scope table

| Item | Status | Evidence |
|------|--------|----------|
| 3 Embed check `tools/check-embeds.mjs` | **done** | `runEmbedCheck` copies index to `.tmp/embed-check/index-*.html` only (`check-embeds.mjs:54-57`); generators run `--check` via `spawnSync` (`:32-40`); allowlist `embed-known-drift-allowlist.json` entries include `reason` strings |
| 4 Local gate `tools/gate.ps1` + `npm run gate` | **done** | Node 24 check `:18-22`; embed check `:29-30`; parse test `:32-34`; full app TAP `:36-44`; fails when `# fail > 0` (`:61-64`); writes `.tmp/gate-last.json` (`:49-59`) |
| 5 CI workflow prepared, disabled | **done** | `.github/workflows/gate.yml` `on.workflow_dispatch` only; `jobs.gate.if: false` (`:11`) |
| 6 Changelog warn rule | **done** | `gate.ps1:66-70` warns when `app/` diff without `CHANGELOG.md` (warning not failure) |

## Security / ruling 25

- `check-embeds.mjs` never calls `writeFile` on `app/index.html` (only `readFileSync` + temp `copyFileSync`).
- Known-drift bundles: `VABES_PROJECT_PLAN_LAUNCH`, `VABES_CHATS_HUB` — each allowlist row has documented reason (AUD-18B embed-drift).
- Gate fails on any failing test: reviewer run `npm run gate` → `GATE PASS: 1410 tests, 0 fail`.

## Tests (Node 24, worktree `_review-A` @ `56b645f`, after `npm ci`)

| Suite | Result |
|-------|--------|
| `node tools/check-embeds.mjs` (CLI) | OK scripts + 2 KNOWN-DRIFT |
| `tools/check-embeds.test.mjs` | **1/1 pass** |
| `npm run gate` | **GATE PASS**, 1410 pass, 0 fail |

## BLOCKER

None.

## FIX

None.

## BOARD

`VERDICT Cursor-A AUD-18C cursor/AUD-18C 56b645f3f70ba3597e8f1d2fad6ffa3afac374a2 GO: check-embeds uses temp index only; allowlist reasons present; gate 1410/0 fail; CI workflow disabled.`