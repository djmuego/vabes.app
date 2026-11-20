# MCP-READ-1 — N01R review (Lane-S, STRONG)

Head: adapter `ade2f986d5c93b49a76b3974c09ab721e8fcedbc` (contains scope core `7a7ff136c2a1c855eaf689171a9d2505ae7ba945`, checked with `merge-base --is-ancestor`), base `ab153098440b559f4e45d22921a6cc97cc1c6e75`. Reviewer worktree `.worktrees/_review-B`, HEAD verified equal to the head. Supersedes the heads `d97166a` / `f2fdc4b` (NO-GO by Codex-manual, B1, B2). Offline only; no provider, no live board.

## Scope table

| Scope item | Where | Result |
|---|---|---|
| Server-enforced scope: chief reads status/tasks/cycles of all projects, files/notes only in selected projects, file tools bound to `vabes` | `app/lib/architect-mcp-env.mjs:48-57` | OK |
| Project architect bound to its own project (status, tasks, cycles, files, notes, knowledge root = registry folder) | `architect-mcp-env.mjs:58-67` | OK |
| Scope reaches the server through the config `env` block, config named by content | `architect-mcp-config.mjs:20-41` | OK |
| B1: bound call with an unusable requested folder is refused before CLI resolution, again before spawn; cwd is never the fallback | `planning-architect-cli.mjs:131-150, 466-470, 541-548, 641-643`; `owl-brain.mjs:901-908` | OK |
| B2: project identity must be an exact registry key; absent/invalid refused on CLI routes; display name/case/path is not a key | `architect-mcp-env.mjs:92-103`, `owl-brain.mjs:727-745` | OK |
| Thread accepted only in exact stored form | `architect-mcp-env.mjs:21-26`, `owl-brain.mjs:712-714` | OK |
| Chief/project scope kept through the connector executor | `vabes-connector-executor.mjs:111` forwards `architectThread` | OK |
| Non-planning chat unchanged (variant `owl`, repo workdir, no MCP) | `owl-brain.mjs:851, 874` | OK |
| Codex and Cursor start no MCP server (read path is Claude-only here) | test at `architect-mcp-read-path.test.mjs:550` | OK, as scoped |

## Tests run in my worktree at the head

- Focused (4 files: env, read-path, planning-architect-cli, connector executor): 49 pass, 0 fail.
- Whole app suite in the machine slot, Node 24: 1617 tests, 1612 pass, 1 fail, 4 skip. The one failure is `three timeout failures block provider for five minutes` (`architect-provider-health.test.mjs:30`): `EPERM` on `rename` inside the loop-cache temp directory (Windows file lock on the shared temp). It passes alone (4/4), and neither the test nor `architect-provider-health.mjs` is in the diff. Environment flake, not net-new (control list: empty).

## Mutation checks (each reverted, tree clean afterwards)

| Mutation | Failing tests |
|---|---|
| M1: unbound project key falls back to `vabes` | 2 |
| M2: missing-folder check always false | 5 |
| M3: thread always canonical | 2 |
| M4: project architect gets status `*` | 8 |
| M5: late pre-spawn refusal removed | 1 |

## Not covered here (owner-present)

Live Claude read acceptance (three role/scope cases) in the real chat; Codex and Cursor read paths (N02/N03). The queue pin for N01R still names the older pair; N01K must use `ade2f98` / `7a7ff13`.

VERDICT: GO — MCP-READ-1 adapter ade2f986d5c93b49a76b3974c09ab721e8fcedbc
