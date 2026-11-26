# ARCH-EQUAL-1C (N03) — review of `1ae5ea2264e06b154d9788efd06f5415602f7030` (Lane-S)

Head `cursor/ARCH-EQUAL-1C-N03`, base `6996486b076c84e1344a17b3ed2dede941a3ded6`. Reviewed in `.worktrees/_review-B` at the exact head (`git rev-parse HEAD` checked before every run). Offline only; no real Cursor agent started.

## Scope table (ruling 18)

| Scope item (queue N03) | Where | Result |
|---|---|---|
| Isolated session/config layout for Cursor, user config excluded | `app/lib/architect-mcp-cursor-workspace.mjs:36-53`, `planning-architect-cli.mjs` (`USERPROFILE`/`HOME` → empty temp home) | ok offline; fake client only |
| Synthetic Vabes MCP + non-Vabes marker server | `architect-mcp-cursor-contract.test.mjs` tests 1–2 (marker in user home is excluded with isolation, visible without) | ok |
| Only scoped read tool catalog | `VABES_MCP_TOOLSET=read-only` forced in `planning-architect-cli.mjs` cursor branch; contract asserts tools == `READ_TOOLS` through the real route | ok (mutation M2 caught) |
| Direct fixture call, own project ok / foreign refused | contract test 1: `pulsatoria` ok, `webmoon` → "not available in this connector scope" | ok |
| Work mode untouched | contract test 3; `architectMode === 'advice'` gate | ok (mutation M4 caught) |
| If separation cannot be enforced: record concrete blocker and supported alternative | `evidence/ARCH-EQUAL-1C-runtime-blocker.en.md` | blocker recorded, but the "supported alternative" paragraph describes behavior the code does not have (B1) |
| Distinct from the Codex adapter | separate module, no shared code path besides the mode gate | ok |

## Tests (own worktree, exact head)

- Focused: contract + workspace + planning-cli + codex contract: 36 tests, 36 pass.
- Whole app suite inside `app\` on Node 24, in the machine slot: 1641 tests, 1637 pass, 0 fail, 4 skip = 0 net-new vs the empty control list.
- Mutations (each reverted, tree clean afterwards):
  - M1 drop the `USERPROFILE`/`HOME` override → 2 fail (caught).
  - M2 drop `VABES_MCP_TOOLSET: 'read-only'` from the cursor `mcpEnv` → 1 fail (caught).
  - M3 remove the `cleanup()` in the `finally` around the spawn → **0 fail (survives)**.
  - M4 apply the isolation to Work mode too → 1 fail (caught).

## Blockers

**B1 — the evidence note states a behavior that is not implemented.** `ARCH-EQUAL-1C-runtime-blocker.en.md`, last paragraph: "if the installed client cannot honor it, the route reports MCP unavailable (fail closed)". The code has no such branch: the isolated layout is attached unconditionally and whether the installed `agent` reads the workspace `.cursor/mcp.json`, needs `--approve-mcps`, accepts `--add-dir`, or finds its login from the temporary `HOME` is unverified (probe note `MCP-READ-CURSOR-ACP-probe.en.md`, "Not verified" and "What this means", item 3). The owner reads this note before the live check; a false fail-closed claim is worse than none. Fix: rewrite the paragraph to what is true — the adapter is attached for Cursor advice chats with MCP scope; with a client that ignores the workspace config the chat runs without Vabes tools, and with a client that cannot authenticate from the temporary `HOME` the advice call fails; none of this is proven. Add the owner-present checklist the probe already names (login from the temporary `HOME`/real `APPDATA`; workspace server approved or not; `--add-dir` accepted; one `vabes_connection_check` call). Doc-only.

**B2 — cleanup of the per-call temp folders is untested.** M3 survives: nothing fails when the folders holding the scoped `mcp.json` (project keys, port) are left behind after every Cursor advice call. The contract helper deletes the homes itself (`askCursor` `finally`), which would hide a leak. Fix: one test in `architect-mcp-cursor-contract.test.mjs` (or the planning-cli test) that records `--workspace` and `USERPROFILE` from the spawn args/env and asserts both paths no longer exist after the call returns, on success and on a throwing `spawnImpl`.

## Fixes (not blocking)

- `--add-dir` is asserted in tests but never checked against the installed client's help; mention it in the owner checklist (B1) instead of assuming.
- Proposal: a one-line `failPlanningCli` class for "cursor-mcp-isolation-failed" is already present; a test that forces `prepareArchitectCursorMcp` to throw (read-only temp) would pin it. Optional.

## Owner-present

One real `agent -p --mode ask` call with the isolated layout after apply (login, workspace server start, tool list, foreign-project refusal). Not done here and not claimed.

VERDICT: NO-GO at `1ae5ea2264e06b154d9788efd06f5415602f7030` — two small blockers (B1 doc claim, B2 cleanup test); source behavior and the whole suite hold (0 net-new).
