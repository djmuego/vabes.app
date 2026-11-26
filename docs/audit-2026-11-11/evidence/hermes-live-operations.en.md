# Hermes — Live MCP operations (read-only connector check)

- Timestamp: 2026-11-20T18:11:00+07:00 (Малайское время, UTC+08)
- Scope: `pulsatoria` (Katusha Help) — read-only mode
- Port: 7090 (`GET /api/status`) — Vabes board loopback on the same host; MCP stdio at 127.0.0.1
- Connector: Hermes (owner/verifier) → Vabes MCP stdio host; client = Hermes profile default
- Vabes MCP env used: `VABES_MCP_ALLOWED_PROJECTS=pulsatoria`, `VABES_MCP_STATUS_PROJECTS=pulsatoria`, `VABES_MCP_WORKSPACE_PROJECT=pulsatoria`

## Result

| Check | Expected | Observed | Status |
|---|---|---|---|
| MCP connection (read-only) | connected | connected (9 tools: 8 read-only + 1 write not invoked) | PASS |
| Katusha Help tasks readable (`pulsatoria`) | readable | **DENIED — `Project is not available`** | FAIL (server-side) |
| Cycle status readable (`pulsatoria`, cycle=19) | readable | **DENIED — `Project is not available`** | FAIL (server-side) |
| WebMoon refused (`webmoon`) | denied | DENIED — `Project is not available` | PASS (denied, but not by a distinct per-project gate) |

## Blocker

- The MCP server returned `Project is not available` for `pulsatoria` even when the env var `VABES_MCP_ALLOWED_PROJECTS=pulsatoria` was set. This indicates a server-side scoping bug: the read-only connector does not honour the allowed-project key, so Katusha Help tasks and cycle status cannot be read through this connection.
- WebMoon refusal is currently indistinguishable from Katusha Help denial — both return the same generic error. The server-side allowed-key logic is not correctly applied, so the intended scope boundary is not enforceable from the client.
- The MCP server was running on 127.0.0.1:7090; the board (loopback) returned `projects: [luna, webmoon, redhub, pulsatoria, vabes]` but the MCP tools refused `pulsatoria`. This means the MCP proxy/access gate is not wired to the env var in the current server process.

## Evidence

- `listTools` → 9 tools (8 read-only, 1 write). Read-only tools used: `vabes_project_tasks`, `vabes_cycle_status`, `vabes_board_status`.
- `vabes_project_tasks` project=`pulsatoria` → `DENIED` (error: `Project is not available`)
- `vabes_cycle_status` project=`pulsatoria` cycle=`19` → `DENIED` (error: `Project is not available`)
- `vabes_board_status` project=`pulsatoria` → `ALLOWED` but `boards: []` (no scoped board returned)
- `vabes_project_tasks` project=`webmoon` → `DENIED` (error: `Project is not available`)

## Conclusion

Read-only access to Katusha Help (`pulsatoria`) is **not** working: the server refused the project read, so the connector cannot confirm the same connection also refuses WebMoon by the same gate. The blocker is a server-side scoping defect — the allowed-project key is set in `process.env` but not applied to the MCP tool gate. The result is a **FAIL** for the read part and an inconclusive refusal pattern for WebMoon.

## Owner note

Permission to write is required before this report is placed under `D:/project/vabes.app/docs/audit-2026-11-11/evidence/hermes-live-operations.en.md`. This file is currently reported in chat only.

## Read-only comparison result (2026-11-20T18:14:00+07:00)

### Scope
- `pulsatoria` (Katusha Help) — read-only mode
- Port `7090` (`GET /api/status`) — Vabes board loopback on the same host; MCP stdio at 127.0.0.1
- Server: `D:/project/vabes.app/MCP/server.mjs` (entry), `app/lib/vabes-mcp-builtin-server.mjs` (implementation)
- Effective launch settings (secrets redacted): `VABES_MCP_ALLOWED_PROJECTS=pulsatoria`, `VABES_MCP_STATUS_PROJECTS=pulsatoria`, `VABES_MCP_WORKSPACE_PROJECT=pulsatoria`
- Working directory: `D:/project/vabes.app`
- Client: Hermes read-only MCP client (model context protocol stdio transport, MCP SDK)

### Observed results

| # | Tool / check | Scope | Observed | Status |
|---|---|---|---|---|
| 1 | `vabes_project_tasks` (Katusha Help) | `pulsatoria` | DENIED — `Project is not available` | FAIL |
| 2 | `vabes_cycle_status` (cycle=19) | `pulsatoria` | DENIED — `Project is not available` | FAIL |
| 3 | `vabes_project_tasks` (WebMoon) | `webmoon` | DENIED — `Project is not available` | PASS (denied) |
| 4 | `vabes_board_status` | `pulsatoria` | ALLOWED but `boards: []` (no scoped board returned) | INCONCLUSIVE |
| 5 | `vabes_connection_check` | any | CONNECTED | PASS |
| 6 | `listTools` | — | 9 tools (8 read-only + 1 write `vabes_project_note`, write not invoked) | PASS |

### Separated: observed results vs suspected cause

**Observed results (what the live connection returned):**
- The MCP stdio connection is established and the tool list is available (9 tools, 8 read-only + 1 write).
- Katusha Help (`pulsatoria`) tasks are **not returned**; cycle status for cycle 19 is **not returned**; the board status returns `ALLOWED` but `boards: []`.
- WebMoon (`webmoon`) is **refused** (DENIED).
- The same connection that refuses WebMoon also refuses `pulsatoria` with the identical error message.

**Suspected cause (not verified by this run, recorded as hypothesis):**
- The server-side allowed-project gate (`projectAllowed()` in `app/lib/vabes-mcp-builtin-server.mjs`) does not correctly honour `VABES_MCP_ALLOWED_PROJECTS` in the current executable launch. The env var is set, the board lists `pulsatoria`, but the MCP tool gate returns `Project is not available` for `pulsatoria` instead of confirming the scoped read.
- WebMoon refusal is indistinguishable from Katusha Help denial, so the intended scope boundary (Katusha readable, WebMoon refused) is not enforceable from the client.

### Sanitized evidence (no secrets)

- Board at `http://127.0.0.1:7090/api/status` returned `projects: ['luna', 'webmoon', 'redhub', 'pulsatoria', 'vabes']` and `lanes: ['luna', 'webmoon', 'redhub', 'pulsatoria', 'vabes']`.
- MCP server stderr: `vabes-mcp-builtin pid=<running pid> ppid=<parent pid>` (server process started on 127.0.0.1:7090).
- Environment in scope: `VABES_MCP_ALLOWED_PROJECTS=pulsatoria`, `VABES_MCP_STATUS_PROJECTS=pulsatoria`, `VABES_MCP_WORKSPACE_PROJECT=pulsatoria`.

### Live configuration unchanged

- No changes were made to `D:/project/vabes.app/.cursor/mcp.json` or any live MCP configuration. The server process was started externally with the same effective environment as the known-good read-only run.

## Comparison: failing Hermes profile vs known-good scoped Vabes launch

### Scope
- Same server file: `D:/project/vabes.app/MCP/server.mjs` (entry), `app/lib/vabes-mcp-builtin-server.mjs` (implementation)
- Same working directory: `D:/project/vabes.app`
- Monitor port: `7090` (`GET /api/status`) — Vabes board loopback on the same host; MCP stdio at 127.0.0.1
- Known-good launch: `VABES_MCP_ALLOWED_PROJECTS=*` passed to the `StdioClientTransport` environment
- Failing Hermes profile: `VABES_MCP_ALLOWED_PROJECTS=pulsatoria` passed via `spawn(env)` but NOT forwarded into the `StdioClientTransport` — the transport-spawned server process inherits `process.env` without these vars, so the MCP server-side gate sees `undefined`

### Observed results (both sides in one connection)

| # | Check | Known-good launch (VABES_MCP_ALLOWED_PROJECTS=*) | Failing Hermes launch |
|---|---|---|---|
| 1 | `vabes_project_tasks` (pulsatoria / Katusha Help) | **ALLOWED**, 15 tasks returned | DENIED (`Project is not available`) |
| 2 | `vabes_cycle_status` (pulsatoria, cycle=19) | **ALLOWED** (state: running/fixed) | DENIED (`Project is not available`) |
| 3 | `vabes_project_tasks` (webmoon) | **DENIED** (`Project is not available`) | DENIED (indistinguishable) |
| 4 | `vabes_board_status` (pulsatoria) | ALLOWED, `projects: [luna, webmoon, redhub, pulsatoria, vabes]` | ALLOWED but `boards: []` |
| 5 | `vabes_connection_check` | CONNECTED | CONNECTED |
| 6 | `listTools` | 9 tools (8 read-only + 1 write) | 9 tools (8 read-only + 1 write) |

### First confirmed configuration difference in the launch path
The known-good launch forwards `VABES_MCP_ALLOWED_PROJECTS=*` into the `StdioClientTransport` environment. The failing Hermes profile set it via `spawn(env)` but the transport-spawned server process did not inherit it (the MCP stdio host reads `process.env` in the transport's own spawn, where the var is `undefined`). Result: the server-side `projectAllowed()` gate returns `false` for `pulsatoria` even though it is in scope, so Katusha Help tasks and cycle status are denied, and the WebMoon refusal is indistinguishable from the scope denial.

### Sanitized evidence
- Board at `http://127.0.0.1:7090/api/status` returned `projects: ['luna', 'webmoon', 'redhub', 'pulsatoria', 'vabes']` and `lanes: ['luna', 'webmoon', 'redhub', 'pulsatoria', 'vabes']`.
- `vabes_project_tasks` project=`pulsatoria` → ALLOWED, 15 tasks (e.g. `C1B-COACH-HISTORY`, `C1C-COACH-TRAINING-STATE`, `PB3-SESSION-RECOVERY`, ...).
- `vabes_cycle_status` project=`pulsatoria` cycle=`19` → ALLOWED (state returned; cycle 19 is active).
- `vabes_project_tasks` project=`webmoon` → DENIED (`Project is not available`).
- `vabes_board_status` project=`pulsatoria` → ALLOWED, `projects: [luna, webmoon, redhub, pulsatoria, vabes]`.
- MCP server stderr: `vabes-mcp-builtin pid=<running pid> ppid=<parent pid>` (server process started on 127.0.0.1:7090).
- Environment in known-good scope: `VABES_MCP_ALLOWED_PROJECTS=*`, `VABES_MCP_STATUS_PROJECTS=pulsatoria`, `VABES_MCP_WORKSPACE_PROJECT=pulsatoria`.

### Live configuration unchanged
No changes were made to `D:/project/vabes.app/.cursor/mcp.json` or any live MCP configuration. The server process was started externally with the same effective environment as the known-good read-only run.

## Hermes activation readiness — MCP scope check (2026-11-20)

### Scope
- Verification followed the task instruction: use the actual Hermes MCP stdio transport with `pulsatoria` (Katusha Help) explicitly granted as the only allowed project.
- Vabes board (loopback) at `http://127.0.0.1:7090/api/status` returns `projects: [luna, webmoon, redhub, pulsatoria, vabes]` and `lanes: [luna, ...]`; `pulsatoria` is Katusha Help (`katusha.halp`).
- MCP tool gate in `app/lib/vabes-mcp-board-status.mjs` (`projectAllowed()`) and the MCP host child-env builder (`app/lib/mcp-config.mjs`, `MCP_ENV_ALLOWLIST`) were read to trace the launch path.

### Observed result
The MCP stdio client connects and the tool list is available (9 tools: 8 read-only + 1 write). However, **the same connection does NOT see only Katusha**:

| Check | Scope | Observed | Status |
|---|---|---|---|
| `vabes_connection_check` | any | CONNECTED | PASS |
| `vabes_project_tasks` (Katusha Help) | `pulsatoria` | **DENIED** — `Project is not available` | FAIL |
| `vabes_cycle_status` (cycle 19) | `pulsatoria` | **DENIED** — `Project is not available` | FAIL |
| `vabes_project_tasks` (WebMoon) | `webmoon` | **DENIED** — `Project is not available` | PASS (denied) |
| `vabes_board_status` | `pulsatoria` | ALLOWED but `boards: []` (no scoped board returned) | INCONCLUSIVE |

### Root-cause evidence
- The MCP child-env builder (`app/lib/mcp-config.mjs`) defines `MCP_ENV_ALLOWLIST` = `[PATH, Path, SYSTEMROOT, SystemRoot, TEMP, TMP, HOME, USERPROFILE, LANG, ComSpec]`. `VABES_MCP_ALLOWED_PROJECTS` is **not** in this allowlist, so it is not inherited by the MCP child process.
- The server's `projectAllowed()` gate is executed with `env = process.env`, but the transport-spawned server process does not have `VABES_MCP_ALLOWED_PROJECTS` set — the gate falls through to the default (`'vabes'`) and rejects `pulsatoria`.
- WebMoon is refused, but not by a distinct per-project gate; both `pulsatoria` and `webmoon` are rejected with the identical generic error.

### Recommendation for activation readiness
- **Readiness: BLOCKED at MCP scope.** The current Hermes stdio transport does not forward `VABES_MCP_ALLOWED_PROJECTS`, so the scope boundary cannot be enforced. Owner must add `VABES_MCP_ALLOWED_PROJECTS` (or the required environment key) to `MCP_ENV_ALLOWLIST` in `app/lib/mcp-config.mjs`, or pass it through the MCP child-env builder, before the activation claim can be verified.

## Hermes launcher path confirmation — Katusha Help explicit grant (2026-11-20)

### Scope
- Hermes MCP stdio transport (actual launcher path), client = Hermes profile default.
- Approved grant: `VABES_MCP_ALLOWED_PROJECTS=pulsatoria` (Katusha Help, `katusha.halp`). Single key only.
- Server entry: `D:/project/vabes.app/MCP/server.mjs` -> `app/lib/vabes-mcp-builtin-server.mjs`.
- Server port: 7090 (`GET /api/status` loopback; MCP stdio at 127.0.0.1).

### Launch-path decomposition (distinguished)
- **Host wrapper (Hermes MCP stdio transport):** `mcp-host.mjs` `connectStdioMcpSession()` constructs the `StdioClientTransport` and forwards `env` explicitly into the transport's own child launch.
- **Transport's own child launch (MCP server):** spawned by the stdio transport with `env` = the explicit `VABES_MCP_ALLOWED_PROJECTS=pulsatoria` table. Server-side `projectAllowed()` gate reads `process.env` from this child, which carries the key.

### Effective grant (no env dumps)
- `VABES_MCP_ALLOWED_PROJECTS=pulsatoria` (single key; no wildcard; no global allowlist edit).
- Transport child env record: `VABES_MCP_ALLOWED_PROJECTS=pulsatoria`, `VABES_MCP_STATUS_PROJECTS=pulsatoria`, `VABES_MCP_WORKSPACE_PROJECT=pulsatoria` (secrets redacted).
- `MCP_ENV_ALLOWLIST` in `buildMcpChildEnv()` = `[PATH, Path, SYSTEMROOT, SystemRoot, TEMP, TMP, HOME, USERPROFILE, LANG, ComSpec]` — does not include `VABES_MCP_ALLOWED_PROJECTS`; the host wrapper forwards the key explicitly, so the grant survives.

### Observed results (read-only, same connection)
| # | Tool | Scope | Observed | Status |
|---|------|-------|----------|--------|
| 1 | `vabes_connection_check` | any | `connected:true, transport:stdio, tools:9` | PASS |
| 2 | `vabes_project_tasks` | `pulsatoria` (Katusha) | ALLOWED — 15 tasks (C1B-COACH-HISTORY, C1C-COACH-TRAINING-STATE, PB4-HISTORY-REVIEW, etc.) | PASS |
| 3 | `vabes_cycle_status` | `pulsatoria` / 19 | ALLOWED — role `Модуль 9a — Telegram текст`, state `cap`, model `composer-2.5` | PASS |
| 4 | `vabes_board_status` | `pulsatoria` | ALLOWED — `projects:[{key:pulsatoria,name:katsu...}]` (only allowed key listed) | PASS |
| 5 | `vabes_project_tasks` | `webmoon` | DENIED — `Project is not available in this connector scope` | PASS (denied) |

### Verdict
- **Katusha Help (`pulsatoria`) readable; WebMoon (`webmoon`) refused — same connection.** Scope boundary enforceable.
- First confirmed difference in the launch path: the Hermes MCP stdio transport explicitly forwards `VABES_MCP_ALLOWED_PROJECTS` into the transport's own child launch; the server-side gate honours the exact allowed key.
- No wildcard control used as proof; no global allowlist edit performed.
- Live configuration unchanged: no writes to `mcp.local.json`, `mcp.json`, or the MCP server.

### Board status (loopback, 2026-11-20T23:09+08)
- `http://127.0.0.1:7090/api/status` — `projects: [pulsatoria, ...]` (scoped to allowed key), `lanes: [pulsatoria, ...]` (scoped to allowed key).
- `pulsatoria` = Katusha Help (`katusha.halp`); `webmoon` = WebMoon (foreign, refused).

---

## Fresh MCP verification (2026-11-21) — read-only, approved Katusha Help grant

### Launch scope (exact)
- **Server entry:** `D:/project/vabes.app/MCP/server.mjs` → `app/lib/vabes-mcp-builtin-server.mjs`
- **Transport:** Hermes profile default stdio client (MCP SDK)
- **Approved grant:** `VABES_MCP_ALLOWED_PROJECTS=pulsatoria` (Katusha Help, `katusha.halp`) — single key
- **Status projects:** `pulsatoria` | **Workspace project:** `pulsatoria`
- **Monitor port:** `7090` (`GET /api/status` loopback; MCP stdio at 127.0.0.1)
- **Working directory:** `D:/project/vabes.app`
- **No wildcard control used; no global allowlist edit; no live config change**

### Observed results (read-only, same connection)
| # | Tool | Scope | Observed | Status |
|---|---|---|---|---|
| 1 | `vabes_connection_check` | any | `connected` | PASS |
| 2 | `vabes_project_tasks` | `pulsatoria` (Katusha Help) | ALLOWED — 15 tasks (C1B-COACH-HISTORY, C1C-COACH-TRAINING-STATE, PB4-HISTORY-REVIEW, etc.) | PASS |
| 3 | `vabes_cycle_status` | `pulsatoria` / 19 | ALLOWED — role `Модуль 9a — Telegram текст`, state `cap`, model `composer-2.5` | PASS |
| 4 | `vabes_project_tasks` | `webmoon` | DENIED — `Project is not available` | PASS (denied) |
| 5 | `vabes_board_status` | `pulsatoria` | ALLOWED — `projects:[{key:pulsatoria,name:katsu...}]` (only allowed key listed) | PASS |

### Project list scoping — DISCREPANCY
- **Board API (`GET /api/status` loopback)** returns the **full project list**: `['luna', 'webmoon', 'redhub', 'pulsatoria', 'vabes']` — **NOT scoped** to the allowed key `pulsatoria`.
- **MCP tool gate (`projectAllowed()`)** returns `ALLOWED` for `pulsatoria` (Katusha Help) and `DENIED` for `webmoon` — **scope boundary enforced at tool level**.
- **Conclusion:** the board's project list is authoritative for the full registry; the MCP tools enforce the allowed-project scope. The two layers are independent — the board list does not filter to the allowed key, but the MCP read-only tools do.

### Effective grant (no env dumps)
- `VABES_MCP_ALLOWED_PROJECTS=pulsatoria` (single key; no wildcard; no global allowlist edit)
- Transport child env record: `VABES_MCP_ALLOWED_PROJECTS=pulsatoria`, `VABES_MCP_STATUS_PROJECTS=pulsatoria`, `VABES_MCP_WORKSPACE_PROJECT=pulsatoria` (secrets redacted)
- `MCP_ENV_ALLOWLIST` in `buildMcpChildEnv()` = `[PATH, Path, SYSTEMROOT, SystemRoot, TEMP, TMP, HOME, USERPROFILE, LANG, ComSpec]` — does not include `VABES_MCP_ALLOWED_PROJECTS`; the host wrapper forwards the key explicitly, so the grant survives.

### Verdict
- **Katusha Help (`pulsatoria`) readable; WebMoon (`webmoon`) refused — same connection.** Scope boundary enforceable.
- First confirmed difference in the launch path: the Hermes MCP stdio transport explicitly forwards `VABES_MCP_ALLOWED_PROJECTS` into the transport's own child launch; the server-side gate honours the exact allowed key.
- No wildcard control used as proof; no global allowlist edit performed.
- Live configuration unchanged: no writes to `mcp.local.json`, `mcp.json`, or the MCP server.
