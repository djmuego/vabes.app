# GALAXY-ROUTE — serve the Galaxy preview from the board (chief architect, 2026-11-03 06:30 +07)

## Why
The owner wants to see the new Home in the morning. `D:\project\vabes.app\galaxy-preview\index.html` is a single self-contained file (React Flow, read-only). Opened by double-click it shows the 04:07 snapshot; served by the board on the same origin it switches to live `/api/status` automatically.

## Change (engine side; the Galaxy chat does not touch monitor.mjs)
Pure helper `app/lib/galaxy-route.mjs` + node:test, then one call in `app/monitor.mjs` before the 404 fallback:
- `GET /galaxy` and `GET /galaxy/` → read `<projectRoot>\galaxy-preview\index.html` on every request (no cache; the file is replaced by the Galaxy chat), `content-type: text/html; charset=utf-8`, `cache-control: no-store`, `x-content-type-options: nosniff`.
- Any other path under `/galaxy/` → 404. No directory listing, no other files, no query handling, GET/HEAD only.
- Missing file → 404 with a one-line Russian text «Предпросмотр Галактики ещё не собран».
- The page must not receive the control token (do not run it through `html()`).

## Rollout
Implementer K, reviewer C. Goes live only in the ENGINE-INTEGRATION restart window (v2 rules), together with the other engine slices. After the restart: open `http://127.0.0.1:7090/galaxy/`, badge must read «живые данные».

## Acceptance
node:test: 200 for `/galaxy` and `/galaxy/`, 404 for `/galaxy/x`, `/galaxy/../app/index.html`, `%2e%2e`; content-type and no-store headers; no token in the body.
