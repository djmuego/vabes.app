# ARCH-EQUAL-1C (N03) — short-form review of the rework, Lane-S

Head `706f3ed36601d55da8967c2aea9165e53989d5a3`, base `6996486b076c84e1344a17b3ed2dede941a3ded6`, against my NO-GO at `1ae5ea2` (`ARCH-EQUAL-1C-review-N03-1ae5ea2-S.en.md`). Worktree `_review-B`, HEAD checked with `git rev-parse` before the runs.

| Blocker | Where | Result |
|---|---|---|
| B1 evidence note claims fail-closed the code lacks | `evidence/ARCH-EQUAL-1C-runtime-blocker.en.md` ("What the adapter does today") | Closed. The note now says the route always attaches the isolated layout, does not probe the client, and may run without Vabes tools or fail on auth; six-item owner checklist incl. `--add-dir` (my non-blocking fix). Matches `planning-architect-cli.mjs` (cleanup calls at 608/642/679/691/707, no probe). |
| B2 cleanup of temp home/workspace untested | `app/lib/architect-mcp-cursor-contract.test.mjs` (two new tests) | Closed. Both record `--workspace` and `USERPROFILE` from the spawn and assert both paths are gone: after success and after a throwing `spawnImpl`. |

Diff vs `1ae5ea2`: two files only (test + evidence note); product source unchanged.

## Runs (own worktree, Node 24)

- Focused cursor contract + workspace + codex contract + planning-cli: 38/38.
- M3a: comment out both `rmSync` in `architect-mcp-cursor-workspace.mjs` `cleanup()` -> 2 of the new tests fail. Reverted.
- M3b: remove all five `cursorMcpPrepared?.cleanup()` calls in `planning-architect-cli.mjs` -> the same 2 tests fail. Reverted.
- Whole app suite (machine slot): 1643 tests, 1639 pass, 0 fail, 4 skip = 0 net-new vs `probe-app-2200-fail.txt` (empty).

## Owner-present

One real `agent -p --mode ask` call in the isolated layout, per the checklist in the evidence note. Not done here and not claimed.

VERDICT: GO at `706f3ed36601d55da8967c2aea9165e53989d5a3` — B1 and B2 closed, M3 now caught, 0 net-new.
