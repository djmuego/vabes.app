# BOARD-GALAXY-ROUTE — serve the Galaxy page from the board (plan for Cursor K)

Chief architect, 2026-11-04. Reviewer: C, fallback S. Small P0 slice for the morning integration window. Decision: BOARD `GALAXY-ONE-PATH`.

This is a board route only. The Galaxy UI itself stays out of the loops (GALAXY-RF-SCOPE): never edit `galaxy-preview/**`.

## Goal
- `GET /galaxy`, `/galaxy/` and `/galaxy/index.html` return the single-file Galaxy page.
- The page then runs on the same origin as `/api/status`, so its live mode switches on by itself.
- The Home `/` and every other route stay unchanged.

## Rules
- **Pure module first:** `app/lib/galaxy-route.mjs` + `node:test`.
  - `matchGalaxyPath(pathname)` is true only for the three paths above.
  - It is false for anything else: query-less variants with encoded characters, `..`, backslashes, double slashes, `/galaxy/x.js`.
  - `galaxyFile(root)` returns `<root>/galaxy-preview/index.html`: a constant relative path with no request input.
- **Wiring in `app/monitor.mjs`:** one line before the Home route.
  - Read the file on every request, so the Galaxy chat can republish without a restart.
  - Headers: `content-type: text/html; charset=utf-8` and `cache-control: no-store`. The file keeps its own Content-Security-Policy.
  - No token injection: the page is read-only and never calls `/api/control`.
  - When the file is missing: 404 with the short text «Галактика ещё не собрана».
  - No directory listing, no other static files, no new dependencies.
- **Tests:**
  - 200 with html when the file exists (temp dir);
  - 404 when it is missing;
  - traversal variants rejected;
  - `/` untouched.
- Worktree only, one claim. Live wiring only inside the ENGINE-INTEGRATION window: monitor restart with backup and rollback, after `OWNER WINDOW OPEN` on BOARD.

## Acceptance (owner, in the window)
- http://127.0.0.1:7090/galaxy/ shows the Galaxy with the badge «живые данные · чч:мм:сс».
- http://127.0.0.1:7090/ shows the Pult exactly as before.
