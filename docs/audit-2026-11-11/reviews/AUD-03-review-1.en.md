# AUD-03 cross-review 1

Reviewer: **Cursor-A** · Branch: `cursor/AUD-03` · Head: `dd779a694fcd12d24998ecd2f4c795de5c08df00` · Base: `11065ac178de450ca51f930703f776f019dba076`

**Verdict: GO**

## Scope (diff `11065ac..dd779a69`)

| Item | Status | Notes |
|------|--------|-------|
| 1 async cached CLI resolve | done | `planning-architect-cli.mjs` + worker `resolvedExecutable` |
| 2 async MCP probes | done | `vabes-mcp-stack.mjs`, `mcp-host.mjs`, `mcp-github-preset.mjs` |
| 3 log state changes only | done | Covered in `aud-03-event-loop.test.mjs` |
| 4 status cache + ETag | done | `monitor-status-cache.mjs` + monitor hook |
| 5 loop lag monitor | done | `monitor-loop-lag.mjs`, exposed in status |
| 6 spawn inventory | done | Evidence table in `AUD-03-evidence.en.md` |
| 7 guard + allowlist | done | `main-thread-spawn-allowlist.mjs` + test |

No coordination files in diff. Evidence doc is allowed.

## AUD-18B handshake

`mcp-host.test.mjs` realtime MCP handshake runs without skip (deferred item closed).

## Tests (Node 24, reviewer)

- Focused: `aud-03-event-loop.test.mjs` **5/5**, `mcp-host.test.mjs` **18/18** (includes handshake)
- Full suite: **1399 pass, 19 fail, 1 skip** — failure names ⊆ `probe-app-0004-fail.txt` (**0 net-new**; MCP handshake no longer in fail set)

## Deferred (not blocker)

Owner-present 10-minute latency soak per task Acceptance.