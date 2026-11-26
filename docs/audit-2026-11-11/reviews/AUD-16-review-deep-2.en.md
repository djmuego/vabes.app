# AUD-16 deep re-review (rework)

Reviewer: **Cursor-A** · Branch: `cursor/AUD-16` · Head: `2c3227d2fffac8112ad4e59727151c446918d9f4` · Worktree: `_review-A`

**Verdict: GO (deep)** — BLOCKER 1–2 from `AUD-16-review-deep.en.md` fixed; mutation on check 1 fails the 403 test as required.

Re-checked only BLOCKER 1–2 (ruling 41). Checks 3–7 unchanged from first deep review; not repeated.

## Checks (rework blockers)

| # | must | Evidence |
|---|------|----------|
| 1 | yes | `monitor.mjs:1629-1636` — `handleDiagnosticsApi` still wires `authorizeLocalRequest` with `requireToken: true`; on failure returns 403/`forbidden`. `monitor-diagnostics-api.test.mjs:63-75` — `handleDiagnosticsApi 403 without token` **pass**. Mutation: changed test stub `authorize` to `{ ok: true }` → test **FAIL** `200 !== 403`; reverted with `git checkout`. |
| 6 | yes | `app/settings-diagnostics-runtime.mjs:48-63` — provider rows use `createElement` + `textContent` for `id`, blocked-until, and failure class; only static translated `<h4>` at `:39` uses `innerHTML`. No dynamic `innerHTML` with provider detail (BLOCKER 1 fixed). |

## Focused tests

`cd app; node --test --test-reporter=tap lib/monitor-diagnostics.test.mjs lib/monitor-diagnostics-api.test.mjs` — **5/5 pass**.

## BOARD

`VERDICT Cursor-A AUD-16 cursor/AUD-16 2c3227d2fffac8112ad4e59727151c446918d9f4 GO (deep)`