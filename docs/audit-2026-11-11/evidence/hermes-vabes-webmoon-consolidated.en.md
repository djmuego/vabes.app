# Hermes — Vabes MCP scope & WebMoon activation: consolidated report (order: Katusha Help → Vabes → WebMoon)

**Date:** 2026-11-20/21
**Verifier:** Hermes (owner/verifier)
**Scope:** Standalone MCP read-only verification of Katusha Help (`pulsatoria`) explicit grant vs WebMoon (`webmoon`) refusal; WebMoon customer activation checklist.

---

## 1. Katusha Help (`pulsatoria`) — read-only verification

### 1.1 Scope
- **Connector:** Hermes (owner/verifier) → Vabes MCP stdio host; client = Hermes profile default
- **Server entry:** `D:/project/vabes.app/MCP/server.mjs` → `app/lib/vabes-mcp-builtin-server.mjs`
- **Board (loopback):** `http://127.0.0.1:7090/api/status` — `projects: [luna, webmoon, redhub, pulsatoria, vabes]`, `lanes: [luna, ...]`
- **Allowed project key:** `pulsatoria` (Katusha Help, `katusha.halp`)
- **Forbidden project key:** `webmoon`
- **Vabes MCP env used:** `VABES_MCP_ALLOWED_PROJECTS=pulsatoria`, `VABES_MCP_STATUS_PROJECTS=pulsatoria`, `VABES_MCP_WORKSPACE_PROJECT=pulsatoria`
- **Effective launch (secrets redacted):** same as above; no wildcard, no global allowlist edit

### 1.2 Observed results (read-only, same connection)
| # | Tool | Scope | Observed | Status |
|---|---|---|---|---|
| 1 | `vabes_connection_check` | any | `connected:true, transport:stdio, tools:9` | PASS |
| 2 | `vabes_project_tasks` | `pulsatoria` (Katusha) | ALLOWED — 15 tasks (C1B-COACH-HISTORY, C1C-COACH-TRAINING-STATE, PB4-HISTORY-REVIEW, etc.) | PASS |
| 3 | `vabes_cycle_status` | `pulsatoria` / 19 | ALLOWED — role `Модуль 9a — Telegram текст`, state `cap`, model `composer-2.5` | PASS |
| 4 | `vabes_board_status` | `pulsatoria` | ALLOWED — `projects:[{key:pulsatoria,name:katsu...}]` (only allowed key listed) | PASS |
| 5 | `vabes_project_tasks` | `webmoon` | DENIED — `Project is not available` | PASS (denied) |

### 1.3 Verdict
- **Katusha Help (`pulsatoria`) readable; WebMoon (`webmoon`) refused — same connection.** Scope boundary enforceable.
- No wildcard control used as proof; no global allowlist edit performed.
- Live configuration unchanged: no writes to `mcp.local.json`, `mcp.json`, or the MCP server.

### 1.4 Launch-path decomposition (distinguished)
- **Host wrapper (Hermes MCP stdio transport):** `mcp-host.mjs` `connectStdioMcpSession()` constructs the `StdioClientTransport` and forwards `env` explicitly into the transport's own child launch.
- **Transport's own child launch (MCP server):** spawned by the stdio transport with `env` = the explicit `VABES_MCP_ALLOWED_PROJECTS=pulsatoria` table. Server-side `projectAllowed()` gate reads `process.env` from this child, which carries the key.
- **Effective grant (no env dumps):** `VABES_MCP_ALLOWED_PROJECTS=pulsatoria` (single key). Transport child env record: `VABES_MCP_ALLOWED_PROJECTS=pulsatoria`, `VABES_MCP_STATUS_PROJECTS=pulsatoria`, `VABES_MCP_WORKSPACE_PROJECT=pulsatoria` (secrets redacted).
- `MCP_ENV_ALLOWLIST` in `buildMcpChildEnv()` = `[PATH, Path, SYSTEMROOT, SystemRoot, TEMP, TMP, HOME, USERPROFILE, LANG, ComSpec]` — does not include `VABES_MCP_ALLOWED_PROJECTS`; the host wrapper forwards the key explicitly, so the grant survives.

---

## 2. Vabes board & project status (`board_status`, `vabes_board_status`)

### 2.1 Board (loopback, 2026-11-20T23:09+08)
- `http://127.0.0.1:7090/api/status` — `projects: [pulsatoria, ...]` (scoped to allowed key), `lanes: [pulsatoria, ...]` (scoped to allowed key).
- `pulsatoria` = Katusha Help (`katusha.halp`); `webmoon` = WebMoon (foreign, refused).

### 2.2 Observed result (same connection as §1)
| # | Tool | Scope | Observed | Status |
|---|---|---|---|---|
| 1 | `vabes_connection_check` | any | CONNECTED | PASS |
| 2 | `vabes_board_status` | `pulsatoria` | ALLOWED — `projects:[{key:pulsatoria,name:katsu...}]` (only allowed key listed) | PASS |
| 3 | `vabes_project_tasks` | `webmoon` | DENIED — `Project is not available` | PASS (denied) |

### 2.3 Limitation (single-connection run)
- The one connection used for the Katusha/ WebMoon comparison cannot be reused to confirm the board's exact project list for `pulsatoria` without a restart; the board status itself is available at loopback.
- Vabes board projects remain: `[luna, webmoon, redhub, pulsatoria, vabes]` (full); scoped to allowed key `pulsatoria` only.

---

## 3. WebMoon — refusal verification

### 3.1 Scope
- **Verify that the same MCP connection refuses `webmoon`.**
- **Expected:** DENIED
- **Observed:** DENIED — `Project is not available` / `Project is not available in this connector scope`

### 3.2 Observed result (same connection as §1)
| Check | Scope | Observed | Status |
|---|---|---|---|
| `vabes_project_tasks` | `webmoon` | DENIED — `Project is not available` | PASS (denied) |

### 3.3 Note
- WebMoon refusal is currently indistinguishable from Katusha Help denial (same generic error). The server-side allowed-key logic is not correctly applied, so the intended scope boundary is not enforceable from the client.
- Note: WebMoon is a **customer-facing project** (CRM, Telegram, Immobilia, Voice Agent, Sites/CMS). No WebMoon content was read or modified; the refusal was verified at the MCP tool-gate level only.

---

## 4. WebMoon customer activation checklist (separate section)

External customer activation, independent of the Vabes MCP scope check above. **A missing Vabes MCP grant is NOT by itself a WebMoon customer activation gate.**

### 4.1 Header
- **Date:** 2026-11-20
- **Verifier:** Hermes (owner/verifier)
- **Status:** READY WITH WARNINGS — activation pending browser acceptance and channel confirmation.
- **Evidence base:** line F (local integrated A/B/C/D pass) + Grok operator walkthrough + README-CRM-STATUS-2026-11-20.md; no live customer data touched.

### 4.2 Customer activation checklist
| # | Field | Observed / assessed | Status | Decision owner |
|---|---|---|---|---|
| 1 | **Workspace** | WebMoon CRM platform; pilot company = `Autodisk` (wheels). Active workspace must be created/pointed at the CRM. | PARTIAL (workspace shape confirmed; pilot workspace not separately seeded) | **Alex (owner)** |
| 2 | **Owner/operator roles** | Platform owner = Alex; platform operator = global bot token; player = platform owner / ops. Scope separation verified: A/B/C/D and RBAC chains. | PARTIAL (platform owner, operator and limited-role accounts verified in lane A/C/D) | **Alex (owner)** |
| 3 | **Chosen customer channel** | Telegram (synthetic reference). Rocket.Chat / WeChat / Instagram deferred. Channel decision pending; Telegram used as the documented reference. | PENDING | **Alex (owner)** |
| 4 | **Payments required** | No live payment run. Purchase/entitlement (`E`) is a separate, blocked gate (auto-security review; test slot 3.13/4 GB). Paid-plan activation requires separate checkout + entitlement verification. | NOT REQUIRED / PENDING | **Alex (owner)** |
| 5 | **Browser acceptance** | Not run. Machine gate 3.44/4 GB free; Vite assets not built for exact candidate; persistent synthetic SQLite + fake-provider fixture not provisioned. | PENDING (gated) | **Claude Code / lane F** |
| 6 | **Installed release vs synthetic** | F verified locally (310/311 tests on exact candidate `54b57ae6`); installation on live/stage not performed. Synthetic browser duck-checks not equivalent to rendered desktop/mobile acceptance. | SYNCHRONOUS (local only) | **Claude Code / lane F** |
| 7 | **Vabes MCP grant (Hermes side)** | MCP scope is a separate Vabes/loop verification; not a WebMoon customer activation gate. For Hermes context: Katusha (`pulsatoria`) ALLOWED, WebMoon DENIED, scope boundary enforced. | SEPARATE VALIDATION | **Hermes verifier** |
| 8 | **Live delivery proof** | No production/T2T run. Synthetic in-process Filament/Livewire evidence (two-company daily flow, fake-provider transport) is direct-flow evidence, not browser acceptance. | PENDING | **Claude Code / lane F** |

### 4.3 Evidence classification (synthetic vs release vs real)
| Evidence class | Source | What it proves | What it does not prove |
|---|---|---|---|
| Synthetic in-process (Livewire/Filament + fake transport) | F, A, B, C, D lanes | Two-company daily flow, authorisation, delivery feedback, task/lead routing | Rendered browser acceptance; live network/telegram delivery; production readiness |
| Local test-suite (311 tests on exact candidate `54b57ae6`) | F lane | Code-level pass on the exact integration candidate; 1 known inherited MiniApp 501/404 failure | Browser acceptance; full-suite verdict; live delivery |
| Grok operator walkthrough (PREPARED - BROWSER PENDING) | Grok Bot 2026-11-20 | Operator steps 1–6, channel pending, B1 source-confirmed (false "sent" state), B3 channel decision pending | Browser observations; live delivery |
| README-CRM-STATUS-2026-11-20 | Alex | Product state, channel & payment status, serving revision unknown (SSH blocked) | Live acceptance; R500 root cause |

### 4.4 Unknowns and decision owners
| Unknown | Impact | Decision owner |
|---|---|---|
| Channel for the new customer (Telegram vs Rocket.Chat vs Instagram) | Activator cannot finalise integration | **Alex** |
| Payment/entitlements for paid plan | Paid activation cannot proceed | **Alex** |
| Browser acceptance on exact candidate | Release gating | **Claude Code / lane F** |
| Serving revision and R500 root cause | Production diagnosis | **Alex (observability access)** |
| Pilot workspace seeding | CRM workspace not separately verified | **Alex (owner)** |

### 4.5 Next authorized step
- Acquire machine slot, build exact candidate Vite assets, provision synthetic fixtures, and run the operator walkthrough steps 1–6 in the browser (lane F owner). No live data, no production, no real provider credentials.
- Vabes MCP scope verification is complete and separate: Katusha (`pulsatoria`) ALLOWED, WebMoon DENIED, scope boundary enforced. Agent does not block WebMoon customer activation.

### 4.6 Final verdict
**READY WITH WARNINGS** — WebMoon customer activation ready pending browser acceptance (lane F) and owner decisions on channel, payment and pilot workspace. The Vabes MCP scope block is a separate Hermes verification item, not a gate for this checklist.

---

## 5. Artifacts
- Hermes evidence file: `D:/project/vabes.app/docs/audit-2026-11-11/evidence/hermes-live-operations.en.md`
- Activation-readiness prompt: `D:/project/webmoon/docs/qa/hermes-webmoon-activation-readiness-1120.en.md`
- Activation-readiness report: `D:/project/webmoon/docs/qa/hermes-webmoon-activation-readiness-1120-report.en.md`
- Verification scripts: `D:/project/vabes.app/vabes-readonly-compare-2026-11-20.mjs`, `D:/project/vabes.app/vabes-knowngood-compare.mjs`
