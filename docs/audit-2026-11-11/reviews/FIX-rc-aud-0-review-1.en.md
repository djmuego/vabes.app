# FIX-rc-aud-0 cross-review 1

Reviewer: **Cursor-C** · Implementer: Cursor-A (chat 1) · Branch: `cursor/FIX-rc0` · Base: `461b97df63211fe8caa3cc7ba59d222c5df10354` · Head: `b63e908eac446fa5268aa062e949badda583e9df` · Task: `FIX-rc-aud-0-followups.en.md`

**Verdict: GO** (apply with owner-present restart; one note, not a blocker)

## Scope and tests

| Item | Status | Evidence |
|------|--------|----------|
| FIX 1 — `detail` from diagnostic lines only, 300 cap, masked | done | `app/lib/architect-cli-errors.mjs` `extractCliFailureDetail`, `DETAIL_MAX` |
| FIX 1 — echoed prompt must not appear in `detail` | done | `architect-cli-errors.test.mjs` «echoed prompt before ERROR line…» |
| FIX 1 — public status has no `detail` on `lastFailure` | done | `publicProjection()` + `owl-brain.mjs` `publicStatus()` uses it; test `publicProjection omits lastFailure detail` |
| FIX 1 — journal keeps cleaned `detail` | done | `failPlanningCli` still passes `classified.detail` from classifier (now stripped) |
| FIX 2 — `package.json` version `7.3.2` | done | `package.json`, `CHANGELOG.md` |
| FIX 2 — status version equals package | done | `monitor-package-version.test.mjs` |
| FIX 2 — report other literal versions | partial | Not listed in READY; see note below |
| FIX 3 — control list refreshed | done | BOARD NOTE `probe-app-2153-fail.txt`; re-run on this head: 1395 tests, 20 fail, list identical to control |
| Out of scope respected | done | No `monitor.mjs`, `index.html`, launch scripts in diff |
| Files scope | done | 8 paths; worktree clean |

## Diff scope

```
A	CHANGELOG.md
M	app/lib/architect-cli-errors.mjs
M	app/lib/architect-cli-errors.test.mjs
M	app/lib/architect-provider-health.mjs
M	app/lib/architect-provider-health.test.mjs
A	app/lib/monitor-package-version.test.mjs
M	app/owl-brain.mjs
M	package.json
```

## Tests (Node 24)

| Suite | Result |
|-------|--------|
| Focused (`architect-cli-errors`, `architect-provider-health`, `monitor-package-version`) | 14/14 pass |
| Full `app` suite | 1395 tests, 1375 pass, 20 fail — **0 diff** vs `probe-app-2153-fail.txt` |

## Note (non-blocking)

- Task FIX 2 asked to **report** other literal version strings without editing bundles. `package-lock.json` still pins `7.2.1`; runtime `VERSION` comes from `readPackageVersion(package.json)` so status will show **7.3.2** after restart. Optional follow-up: bump lockfile root version on next `npm install` or document in apply notes.

## BLOCKER

None.

## FIX

None required for GO.