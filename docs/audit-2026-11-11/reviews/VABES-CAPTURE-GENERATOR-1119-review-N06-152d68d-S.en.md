# VABES-CAPTURE-GENERATOR-1119 — review N06 (Lane-S, 2026-11-19)

Head `152d68decaaad11d9fbec85d793f349bbffb5243` on `de92a2728f4b33163519af6996c0cb6d666e3d21`; 2 new files under `tools/`. Reviewed in `.worktrees/_review-B` (detached at the head), offline, no provider.

| Scope item | file:line | Result |
|---|---|---|
| Clean source gets one wiring, repeatable | `tools/prepare-chat-capture-integration.mjs:15-27`, test `:23-33` | Passes on the synthetic fixture. On the real base `app/monitor.mjs` the anchor `const pathname = req.url?.split('?')[0];` does not exist (routes use `req.url.split('?')[0]` inline, monitor.mjs:1125) and `monitor-chat-image-runtime.mjs` / `capture-*.js` are not in the base tree, so "clean" is only ever a fixture; the generator throws `anchor missing` there. Observation, not a blocker: the tool targets the primary, which is already wired. |
| Already-wired sources unchanged (also CRLF, owner edits) | `:7`, `:10-14`, `:46-62`, test `:35-52` | Real primary `app/monitor.mjs` and `app/index.html`: output byte-identical (mut2 run). Index with CRLF and an edited `current` body: unchanged. |
| Rejection of partial / duplicate wiring | `:21-24` (monitor), `:33-60` (index) | **Gap in the monitor.** `alreadyWired` guards only the runtime const + `start()`. The route block (`CHAT_IMAGE_PATHS.has(pathname)`) and the import are guarded only by `once()`'s exact-text `includes(after)`. |

## Mutation (run in the review worktree, reverted — nothing changed on a branch)

Primary `app/monitor.mjs` with one owner edit inside the already-wired route block (`chatImageRuntime.handle(req, res)` → `handle(req, res, 1)`): `wireCaptureMonitor` does not throw and does not return the source unchanged; it inserts a second `CHAT_IMAGE_PATHS.has(pathname)` block (count 2) ahead of the owner's edited one. The second block now shadows the owner's edit. This is exactly the "already wired + owner edits" case the task wants unchanged, and the test at `:35-52` misses it because its monitor edit (`appDir: here, port: PORT`) is in the runtime line, which has its own guard.

Index: removing one capture `<script>` tag is silently re-added (`once` anchored on browser.js) — benign, noted.

## Tests

`node --test tools/prepare-chat-capture-integration.test.mjs`: 3 / 3 pass at the head. App suite not run: the head adds only two files under `tools/`, no `app/` file is touched.

## Blocker

B1. Monitor route block and import are not under the partial/duplicate guard; an owner-edited wired monitor gets a second route block.
Fix: add to `alreadyWired` for the monitor the markers `/\bCHAT_IMAGE_PATHS\.has\s*\(\s*pathname\s*\)/g` and `/import\s*\{[^}]*createMonitorChatImageRuntime[^}]*\}\s*from/g` (all four 0 → clean, all four 1 → wired, else throw), and replace the `includes(after)` shortcut in the route step by that result. Add a test: wired monitor with an edit inside the route block → output equals input; with the route block removed but runtime present → throws.

Owner-present, kept separate: live PNG acceptance, clipboard / text / reload checks.

VERDICT: NO-GO at 152d68decaaad11d9fbec85d793f349bbffb5243 (B1)
