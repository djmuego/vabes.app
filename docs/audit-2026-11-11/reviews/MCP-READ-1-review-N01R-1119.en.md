# MCP-READ-1 — independent N01R review

Reviewer: Codex manual, chat `01a19782-1118-7221-b5c7-912e6389f209`, 2026-11-19.

**NO-GO.** The normal chief/project read paths and connector thread forwarding pass. Two malformed/stale request paths still break project binding. Close B1 and B2 before shared-file reconciliation and subsequent N01A acceptance.

## Exact scope

- Adapter: `d97166a071e72ad715d99476fa26807316012ec5`.
- Scope core: `f2fdc4b57b497e041cd16bb8008335503d5ba1fb`, verified ancestor of the adapter; its scope implementation is unchanged in the adapter.
- Base: `ab153098440b559f4e45d22921a6cc97cc1c6e75`.
- Review checkout: `D:/project/vabes.app/.worktrees/codex-N01R-1119`, detached at the exact adapter, clean before and after review.
- Diff: 11 files, 1029 insertions, 22 deletions. This review does not substitute the later Codex-preparation descendant for the named candidate.
- Authority: queue N01R and the owner ruling recorded in `plans/vabes-fable-mcp-vabes-luna.en.md:17`: a project architect reads its own project only; invalid/stale selection remains bound or is refused. Chief cross-project status remains allowed.
- Claimed output: this report and isolated review scratch. No implementation, primary product edits, provider/model requests, live board access, settings changes, cycle actions, restart, merge or deployment.

## Scope to source

All source line numbers below refer to the exact adapter checkout.

| Responsibility | Source anchor | Result |
| --- | --- | --- |
| Chief versus project selection | `app/owl-brain.mjs:717`, `app/lib/architect-mcp-env.mjs:62` | Correct explicit keys; B2 for absent identity |
| Server scope construction | `app/lib/architect-mcp-env.mjs:29` | Chief status `*`; nonchief status/work/files bound to the project |
| Registered folder preflight | `app/owl-brain.mjs:751` | Missing folder initially refused; B1 after preflight |
| Per-scope config and own environment | `app/lib/architect-mcp-config.mjs:24`, `:37` | Explicit environment, content-derived filename |
| CLI working directory, MCP configuration and child environment | `app/lib/planning-architect-cli.mjs:507`, `:515`, `:518`, `:533` | B1 fallback changes filesystem binding |
| Chat thread passed to the CLI input | `app/owl-brain.mjs:867` | Preserved |
| Connector executor forwards thread | `app/lib/vabes-connector-executor.mjs:112` | Preserved; regression and mutation caught |
| Advice strict config and eight read tools | `app/lib/architect-cli-mode.mjs:6`, `:50` | Existing assertions pass |
| Server status/work authorization | `app/lib/vabes-mcp-board-status.mjs:37`, `:42` | Enforces configured project scope |
| Stand-in startup and counter | `app/lib/fixtures/mcp-read-path/board-fixture.mjs:48`, `:70` | Corrected connection behavior and bounded startup verified |

## Blockers

### B1 — P1: a disappearing project folder becomes the Vabes repository under the project's key

`owl-brain.mjs:759` checks that the registered folder exists. At execution, `planning-architect-cli.mjs:507` checks it again and silently falls back to `spec.defaultWorkdir || REPO_ROOT` when it is gone. Lines 515–519 then create MCP scope using this fallback directory and the original `projectKey`.

The deterministic probe observes a real temporary registered `pulsatoria` directory during preflight, removes only that empty fixture directory, and reaches the real adapter through `brain.handle`. Every subprocess is replaced by the supplied spawn hook and every network attempt is denied. The adapter returns `ok: true` and captures:

```text
folderChecks = 2; networkAttempts = 0; CLI launches = 1
cwd = <review repository>
VABES_MCP_KNOWLEDGE_ROOT = <review repository>
VABES_MCP_WORKSPACE_PROJECT = pulsatoria
MCP config env has the same mismatched root/key
```

This proves an unsafe configuration and launch, rather than a real provider read. The pre-existing cwd fallback acquires a new consequence when this candidate derives the MCP filesystem scope from its result: files of Vabes can be served under the other project's authorized key.

**Required fix:** at the execution boundary, fail closed when a nonchief project no longer has its requested registered directory. Do not substitute the repository or launch a CLI/MCP with that substituted root. Validate that the target is a usable directory. Preserve the chief's intentional repository binding. Add a regression covering folder disappearance after preflight through the asynchronous/executor path and assert no actual CLI/MCP launch.

Probe: `.worktrees/codex-N01R-1119/.tmp/N01R-1119/stale-folder-probe.mjs`; captured result: `stale-folder-probe.json` in the same directory. Probe SHA-256: `ec9fede6d726ab45c006fb3cd0edb17a4d5818a362ce01dc88c48593ca8af5b1`.

### B2 — P1: missing project identity is replaced with a global default

`owl-brain.mjs:720` passes `uiProject` instead of an absent, null or empty `body.project`. `uiProject` comes from the general-purpose `resolveProject` fallback at line 712. The exact-key scope helper would reject those three inputs, but never receives them.

An independent zero-network probe sends three nonchief planning requests with `thread: 'project-architect'`, `architectProjectKeys: ['pulsatoria']`, and respectively omitted/null/empty project identity. With temporary registry folders, all three return success, start one fake CLI, and set status scope, workspace key and cwd to `vabes`.

An unbound project chat therefore silently acquires a different project instead of being refused. This is a contract violation even though ordinary UI requests already send `project: key` (`app/index.html:25445`). The global forwarding default is not the project's chat identity.

**Required fix:** for a nonchief planning request, pass the actual project identity to `architectChatProjects` and reject absent/null/empty keys before any CLI starts, or derive the key from a trusted existing server-side chat binding. Preserve nonplanning fallback behavior and the chief helper's deliberate home fallback. Add all three no-CLI regressions; keep the wider-selection cases.

Probe: `.worktrees/codex-N01R-1119/.tmp/N01R-1119/missing-project-probe.mjs`; captured result: `missing-project-probe.json`. Probe SHA-256: `7dc8efd6efd35375e481588c255b9b6c28918effb4ab3cde377ebf525ee955ea`.

## Independent validation

Node `v24.22.3`, Windows. Tests ran in the exact detached review checkout. These counts are independent of the author's later descendant-head counts.

| Check | Result | Evidence under `.worktrees/codex-N01R-1119/.tmp/N01R-1119/` |
| --- | --- | --- |
| Focused existing tests | **89 passed, 0 failed, 0 skipped, 0 TODO** | `focused.tap` |
| Whole app suite in machine slot | **1609 tests: 1605 passed, 0 failed, 4 skipped, 0 TODO**, 12 suites | `app.tap` |
| Scope policy cases | **41 passed** in independent pure exact-source probe | Supporting subagent review; normal path also covered by retained tests |
| Fixture startup/counter proof | **4/4 passed** | `fixture-probe.mjs` |
| Stale folder | Unsafe binding reproduced; zero network | `stale-folder-probe.mjs`, `.json` |
| Missing project | Three unsafe default bindings reproduced; zero network | `missing-project-probe.mjs`, `.json` |
| Review mutations | **11/11 caught**, all original source bytes restored | `mutation-review.mjs`, `mutations.json`, `M01.tap`–`M11.tap` |

Focused coverage: `architect-mcp-env`, `architect-mcp-read-path`, `planning-architect-cli`, `owl-brain`, `planning-architect-scope`, `vabes-mcp-builtin-server`, `vabes-mcp-board-status`, `vabes-mcp-knowledge`, and `vabes-connector-executor` tests. An extra nonexistent `vabes-mcp-workspace.test.mjs` command argument contributed no tests and is not counted as coverage. The actual workspace/action tests ran in the full suite.

Focused command: `node --test --test-timeout=60000 --test-reporter=tap` with the above `.test.mjs` files. Full suite command, from `app`: `node --test --test-timeout=120000 --test-reporter=tap`. Machine slot `vabes-manual-N01R` was acquired before the full suite and released in `finally`. Control `.tmp/audit/probe-app-2200-fail.txt` is empty: **0 net-new failing names**. Whole-suite log SHA-256: `d5bcbdd563ea8f6f95d3d7613db79d3c89c8fc633285a0400ba4d748099f3630`.

The real MCP server was exercised with fake CLI/tool clients and a random-port isolated status stand-in. Chief cross-project reads, own-project reads, other-project denial, key/folder consistency with explicit keys, scope in the config's own env, and the live-chat connector executor seam passed. This is offline fixture evidence, not live owner acceptance.

Fixture proof covers exit-before-port, no-port timeout, invalid port output, and an unmodified normal stand-in. Failure imports changed only helper paths and scaled the startup timer from 15 seconds to 500 ms in memory; fixture source bytes were unchanged. Helper processes were verified stopped. Normal counter behavior stayed correct after a synchronous event-loop pause, used `Connection: close`, and rejected an unknown route. Source SHA-256: `d8a5b336fde99dc50630df851da09ca825348f17bbddabe2df423d2c5d872e74`; proof SHA-256: `3b46d89c2366020ca2b2b11746bcc6f35f0423586a220741d72707a394433954`.

## Mutation evidence

Mutations were sequential in this review checkout only, restored in `finally` after each check. All failures were assertion failures, not spawn/timeout errors. The loopback test port remained intact. Config-env removal ran only pure selected tests, never a server tool request that could fall back to the live default port.

| ID | Deliberate fault | Detecting existing test |
| --- | --- | --- |
| M01 | Nonchief status becomes `*` | Project environment binding |
| M02 | Nonchief work scope includes `vabes` | Project environment binding |
| M03 | Chief workspace follows the first selection | Chief repository binding |
| M04 | Nonchief knowledge root becomes repository root | Chief/project environment cases |
| M05 | Other nonchief thread IDs become chief | Every-other-chat binding |
| M06 | Selection overrides the project's exact key | Exact registry-key selection |
| M07 | Different scopes reuse one config filename | Content-addressed config |
| M08 | Config drops its own environment | Explicit config environment |
| M09 | Executor drops `architectThread` | Read path through failover executor |
| M10 | Brain labels chief as project architect | Main cross-project chat path |
| M11 | CLI labels project architect as chief | Project child environment binding |

Five mutated source files were byte-equal to their originals afterward. `git status --porcelain=v1` was empty after restoration. Mutation record SHA-256: `35ff090d94b36af3905eeacd16307c8cdd3a737f1e0321202cc7423c7ddf68e7`.

## Integration limits

The documented executor `architectMode`/`owlDir` forwarding gaps predate this candidate and remain N01K reconciliation concerns. This review's passing thread test does not certify those other fields. Preserve adjacent owner-command/model routing behavior during reconciliation; obtain N01A review on its new exact head.

The fixture counter fetch has no explicit deadline, and the synchronous MCP helper has no explicit spawn timeout. Outer review commands bounded these runs. These fixture limitations did not cause a failure here and do not replace B1/B2.

Claude is the implemented fixture route at this head. Codex/Cursor MCP work remains N02/N03. The owner-present live checklist remains: chief reads Katusha Help, its project architect reads its own project, and the same project architect is refused another project, with actual tool trace and snapshot comparison. No live acceptance was attempted.

VERDICT: NO-GO for MCP-READ-1 N01R adapter d97166a071e72ad715d99476fa26807316012ec5 (scope core f2fdc4b57b497e041cd16bb8008335503d5ba1fb): fix B1 fail-open folder substitution and B2 missing project identity fallback, then independently review the new exact head before N01K/N01A integration.
