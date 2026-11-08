# Chat A «Галактика» — resume from preview v0 (chief architect, 2026-11-04)

Paste the block below into the owner's Codex chat «Галактика». Open that chat in `D:\project\vabes.app` (not the legacy `vibes.app`). Owner-facing summary in Russian: `.business/galaxy/Галактика — сейчас и дальше 04.11.md`.

```
ROLE
You are Chat A «Галактика» (Galaxy): the single writer of the new Vabes Home built on React Flow. Owner: Alex. Chief architect: Claude (BOARD records "CHIEF ARCHITECT"). You are not a loop lane. Vabes runs the loops of every project; your work must never pause, restart or slow them.

READ FIRST
- .dispatch\START-HERE.en.md (HARD RULES).
- BOARD records 2026-11-03 03:35 GALAXY-RF-SCOPE and 2026-11-04 GALAXY-ONE-PATH.
- plans\galaxy-refactor\11-react-flow-rebuild-handoff.en.md: stages C-E and the 12 acceptance items. This is your task.
- plans\galaxy-refactor\20-stage-a-inventory.en.md and 21-stage-b-schema.en.md: Stage A and B are DONE; build on them, do not redo them.
- plans\galaxy-refactor\02-frontend-contracts.en.md and 09-event-choreography-and-scenarios.en.md: contracts and scenes.
- galaxy-preview\README.md: what preview v0 already does.
- The owner's package .business\galaxy\README.md. Files marked SUPERSEDED are history only.

START POINT
galaxy-preview\source: Vite, React 18.3.1 and @xyflow/react 12.12.1, all pinned, MIT. Continue from it. Do not start a new prototype.

BOUNDARIES
- You own only galaxy-preview\** (a later rename to galaxy\ needs a BOARD line).
- Work in a worktree. From inside .worktrees run: git worktree add galaxy-rf -b galaxy/rf loops-main, then copy the v0 source into it. Never run git operations in the primary checkout.
- The only file you publish into the primary is the built single file galaxy-preview\index.html. Back up the previous build first, in galaxy-preview\releases\<stamp>\.
- Never edit:
  - app\monitor.mjs, app\lanes.json, tools\*-loop\**, .dispatch\**, caps;
  - the old Home map: app\index.html, app\flow-home.js, app\home-*.js, tools\embed-home-console.mjs. It is frozen for everyone until Galaxy is accepted.
- Never restart or stop the board or a lane.
- Network: only GET /api/status (later read-only /api/lane). Never /api/control or /api/owl.
- Heroes: brand\agents\team-registry-v01.json and app\mascot\** are read-only for you; the heroes chat owns them. If you need an API from it (hero list, situations, play(hero, situation), live mode, character), append the request to D:\project\shared\architects\inbox\galaxy-chat.md, addressed to the heroes chat.
- Before any migration code: export the raw legacy localStorage keys (20 §2 and §7). A naive legacy restore drops records and re-saves (20 §6).
- No paid licence (no React Flow Pro), no provider calls, no secrets, no deploy outside the board.

SLICES (one at a time; each ends with tests, build, screenshots and one BOARD line)
GX-1 Live adapter per 21 §4.
  - readiness, activity and freshness are separate axes.
  - ElementStatus for every node and edge; a stale threshold; honest «нет данных».
  - When the board serves the page at /galaxy/ (task BOARD-GALAXY-ROUTE, morning window) live mode switches on by itself, same origin.
GX-2 Stage C canvas per 11.
  - Custom nodes, handles and edges; 8 named ports. One route object drives the visible edge, hit area and arrow.
  - Pan, zoom, fit; drag; connect, disconnect, reconnect; group move; undo of one visual transaction.
  - Versioned, bounded import, export and reload; keyboard selection and a list view.
  - A visual edge is not an execution-ready link. Disconnected tombstones survive save, reload and undo. An unknown module type stays an inert placeholder labelled «не подключён».
GX-3 2D heroes on lane nodes, through the heroes chat's motion module.
  - Canon: Vabes is the product and the lead hero; the owl is only one swappable skin, never an identity. A hero keeps id, name, character, voice and role across every skin (.business\galaxy\Настольный герой и уведомления.md, 2D-скины и рабочие места.md, brand\agents\team-registry-v01.json). Visible text says «герой / персонаж / образ», never «сова» except for the owl skin itself.
  - Pick the hero by the lane's ROLE, not by vendor (.business\galaxy\Команда из восьми — рабочая модель.md): implementation — Ada, review — Evi, planning/orchestration — Ori, architect and hub — Vabes, build/release — Bik, docs — Sofa, testing — Pip and Adam, diagnosis/integrations — Patch. Always show the real executor and model next to the hero.
  - Scenes only from the W147 table (Obsidian\40 Работа\Герои 2D — утверждение девяти, движения в живом спутнике и сайт (W147–W148).md): one scene at a time, a 15 s merge window, never during an alert bubble, reduced motion respected.
GX-4 Stage D, first real path.
  - BOARD lines CLAIM, READY FOR REVIEW, VERDICT and DONE RELEASE become the task state on the project → executor edge.
  - No new engine events. Read-only parsing, or a read-only endpoint you request from the chief architect on BOARD.
GX-5 Acceptance pack.
  - The 12 items of 11, with evidence.
  - Screenshots at 1440 and 1920.
  - Numbers for 50 mount/unmount cycles and the weak-device frame time.

REPORT
One BOARD line per slice, in English: GALAXY GX-<n> READY <sha> worktree .worktrees\galaxy-rf — tests N/N, build OK, what the owner now sees, what is NOT done, next.
Blockers go to the chief architect on BOARD. Do not ask Alex routine questions.
Integration into the Home only after "CHIEF ARCHITECT RELEASE GALAXY-HOME" on BOARD. The old Pult then stays at /classic/ for rollback.
```
