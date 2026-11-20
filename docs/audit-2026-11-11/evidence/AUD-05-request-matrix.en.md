# AUD-05 request authorization matrix (FIX-AUD-05)

Base: `ff8976100ec1bb81c3879d4d173e62aa750765bc`. Branch: `cursor/AUD-05-FIX`.

## MCP, library catalog, stack library — Luna read-only origin (`luna://app`)

Probe port: **7090**. Luna allowed only when `allowReadOnlyCors: true`; base used `LOCAL_ORIGIN_RX` (HTTP loopback only), so **no** route admitted `luna://app` on base. This branch keeps `allowReadOnlyCors` **off** everywhere (no widening).

| Module | Method | Path | Luna on base | Luna after change | `allowReadOnlyCors` |
|--------|--------|------|--------------|-------------------|---------------------|
| MCP | GET | `/api/mcp` | no | no | — |
| MCP | POST | `/api/mcp/refresh` | no | no | — |
| library | GET | `/api/library/catalog` | no | no | — |
| stack | GET | `/api/stack-library` | no | no | — |
| stack | GET | `/api/stack-library/read` | no | no | — |
| stack | POST | `/api/stack-library/preview` | no | no | — |
| stack | POST | `/api/stack-library/suggest` | no | no | — |
| stack | POST | `/api/stack-library/publish` | no | no | — |

Authorization in the three modules is **`authorizeLocalRequest`** (with `deps.port` from `monitor.mjs`). Token rules unchanged: catalog/MCP/stack mutations and `/read` still require `x-loops-token`; public GET `/api/stack-library` still omits token.

## Monitor handler gates — `/`, `/api/status`, `/api/session/token`

Evaluated on the extracted `monitor.mjs` request handler (`monitor-host-gate-routes.test.mjs`). Global **`hostAllowed`** runs first for every route.

| Route | Host | Origin | Sec-Fetch-Site | Token (`x-loops-token`) |
|-------|------|--------|----------------|-------------------------|
| `GET /` | `127.0.0.1:7090`, `localhost:7090`, `[::1]:7090` only | not checked at route | not checked at route | not required |
| `GET /` | missing, wrong port, or non-loopback host → **403** before HTML | — | — | — |
| `GET /api/status` | same loopback Host set | not checked at route (`cors` may emit read-only ACAO for Luna origins but does not bypass Host) | not checked at route | not required |
| `GET /api/status` | hostile Host → **403** before JSON | — | — | — |
| `GET /api/session/token` | same loopback Host set | if present: must match local origin rules (`authorizeLocalRequest`, `requireToken: false`) | if present: must be `same-origin` or `none` | not required |
| `GET /api/session/token` | hostile Host → **403** before token JSON | foreign Origin → **403** | `cross-site` → **403** | — |

Fixture tests: `app/lib/monitor-host-gate-routes.test.mjs`, `monitor-mcp-api.test.mjs`, `monitor-library-catalog-api.test.mjs`, `monitor-stack-library-api.test.mjs`.