# Chats sidebar: per-chat activity bar, sensors instead of the duplicate gear, auto-collapsing rail — 10 November 2026

Task ID: CHATS-SIDEBAR-BUSY-SENSORS-1110. Direct owner request, 10.11 ~04:20 +07. Implementer: owner's Codex desktop; fallback K. Reviewer: Vabes architect. Primary root: D:\project\vabes.app. The owner mentioned a screenshot, but it did not arrive; behaviour below is defined from the owner's words and the current source. This spec adds to `plans/global-codex-shell-1110.en.md` and the Chats slices; it does not replace them.

## Facts (source as of 10.11 04:18)

- `app/lib/chats-hub.mjs`, `renderChatsVscSidebarHTML` (~line 334): the bottom block `.chats-vsc-sidebar-voice` holds one gear `button[data-chats-orchestrator-settings][data-settings-page="meta-architect"]`. The global rail also has a gear, `#headerSettingsToggle`. In Chats the owner sees two gears at the bottom left; the sidebar one is not needed. Meta-architect settings remain reachable from the composer settings control and from Settings → Meta-architect.
- `app/index.html`: `PLANNING_BUSY` is one global boolean, set in `submitProjectPlanningMessage` and `compactPlanningSession` and cleared in their `finally` blocks. There is no per-chat busy state, so the sidebar cannot show which chat is working.
- `app/index.html`: GLOBAL-DESKTOP-RAIL-TOGGLE-1110 hid the three header meters. CPU/RAM/D: are shown only in the Power popover (`renderHeaderPowerMetricsHTML`) together with a "Network — no data" card, because `/api/status` has no network field. The values come from `machineUsagePercent(D.machine)`. Visibility preferences: `header.sensor.all|cpu|ram|disk`.
- `app/index.html`: `setDesktopRailExpanded()` toggles `body.rail-expanded` (52 → 220 px), persists `nav.rail.expanded`, and shifts `.shell`, `#err` and `#dock`. Nothing collapses it except the hamburger.

## Scope

**S1. Per-chat activity bar.**
- Add a registry `PLANNING_BUSY_CHATS` (Map, key `${projectKey}|${threadId}` → startedAt ms) next to `PLANNING_BUSY`. Set it at the same points where `PLANNING_BUSY=true`; clear it in the same `finally` blocks. Keep `PLANNING_BUSY` semantics unchanged.
- While a chat's key is registered, its sidebar row shows a thin indeterminate bar, 2 px high, along the row's bottom edge. Applies to the chief row `[data-orchestrator-rail]`, project agent rows `[data-planning-chat-id][data-chats-project-key]` and thread chips. Use the existing quiet accent (`--vsc-accent`) at reduced opacity; introduce no new colours. A collapsed project folder with a busy child shows a small dot. Tooltip: "Работает · m:ss" / "Working · m:ss" from startedAt.
- A row explicitly bound to a cycle (thread `lane-N`) shows the same bar while that lane in `/api/status` has `inIteration === true`. If no explicit binding exists, show nothing; do not infer.
- Updates go through a small DOM sync (`data-chat-busy` + `aria-busy` on existing rows), called on set/clear and on each status tick. Never call `renderChatsPage()` for this: the terminal/browser/files focus lock from CHATS-OWNER-FIXES-1110 must hold. The renderer in `chats-hub.mjs` accepts a `busyChats` set so a full re-render keeps the state. With `prefers-reduced-motion`, the bar is static.

**S2. Remove the duplicate gear.** Remove only the sidebar instance `.chats-vsc-sidebar-voice > [data-chats-orchestrator-settings]`. Keep its handler if the composer settings control uses it. Keep `#headerSettingsToggle`. Update tests that assert the sidebar gear.

**S3. Four grey sensors in place of the gear.**
- Put a compact group `[data-chats-sidebar-sensors]` (role `group`, label "Нагрузка системы" / "System load") at the bottom of `.chats-vsc-sidebar`, where the gear was.
- Four rows, in the spirit of the old "three bars": label, a 3 px bar, and a percentage. Items: CPU, RAM, D:, Network.
- Values come from `machineUsagePercent(D.machine)` and must match the Power popover. Network shows "—" with the tooltip "Табло пока не получает скорость сети" / "The board does not receive network speed yet". Do not fabricate values and do not change the monitor in this slice.
- Styling: grey only. Labels and numbers use `var(--mut)` with tabular numerals; the track uses `var(--line)`; the fill is a muted grey from existing tokens. No red, amber or green states, no glow, no card or border. Identical treatment in dark and light themes. Group height ≤ 60 px. No horizontal overflow at a sidebar width of 240–280 px.
- Respect `header.sensor.*` visibility; Network follows `all`. Update only the existing nodes on status ticks, guarded by a signature like `HEADER_SENSORS_SIG`, with no sidebar re-render. Header meters stay hidden; the Power popover stays as is.

**S4. Auto-collapsing left rail (desktop ≥ 900 px).**
- While `body.rail-expanded` is set, a `pointerdown` outside `.side--top` collapses it via `setDesktopRailExpanded(false)`. Popovers opened from the rail (profile, power, notifications) count as inside. The click itself is not swallowed: one click both collapses the rail and acts on its target.
- Escape collapses the rail. Choosing a section in the rail navigates and collapses.
- The page always starts collapsed: drop the restore of `nav.rail.expanded = 1`.
- Assumption, owner may veto: the expanded rail overlays content. The shell stays offset by 52 px; the rail sits above content with a hairline border and a light shadow. Expanding or collapsing must not reflow Chats or resize the terminal.
- The mobile menu (`menuShade`, < 900 px) is unchanged.

## Out of scope

Monitor or server changes; a network-speed data source (separate P2); parallel sends from several chats; chat interior styling; Claude chat identity and session code; MCP; cycles; restarts; provider calls.

## Files and safety

Claim exact files on BOARD before editing. Wait for any active claim on them and keep a baseline SHA.
- `app/lib/chats-hub.mjs`
- `app/lib/chats-hub.test.mjs`
- `app/index.html` — rail CSS/JS, planning busy registry, sidebar sensors helper and CSS, and the generated `VABES_CHATS_HUB` block via `tools/build-chats-hub.mjs` only
- `app/lib/dashboard-nav-home.test.mjs`

Make a reversible source backup. No monitor restart, no cycle start or stop, no git operations in the primary checkout.

## PASS

1. Sending in chat A shows the bar on A's row within 200 ms. The bar disappears on reply or error. Other rows stay clean. Works for the chief row and for project agent rows, and survives a full sidebar re-render. Reduced-motion shows a static bar.
2. While A is busy, typing in the terminal for 60 s through status ticks causes no focus loss.
3. Chats shows exactly one gear at the bottom left (the global rail one). Meta-architect settings are reachable from the composer and from Settings.
4. The sidebar bottom shows CPU, RAM, D: and Network. Values equal the Power popover readings within ±1 %. Network shows "—" with its tooltip. All rows are grey in dark and light themes. No overflow at 1280 and 1920 px. Visibility preferences are respected.
5. Rail:
   - Expand, then click in the chat: the rail collapses and the click reaches its target.
   - Escape and section selection collapse the rail.
   - A reload starts collapsed.
   - Expanding causes no content jump.
   - Mobile behaviour is unchanged.
6. Focused tests pass: `chats-hub`, `dashboard-nav-home`, `index-main-script-parse` and the composer wire. New tests:
   - the busy registry clears in `finally`;
   - the sensors render 4 grey items, with Network as "—";
   - an outside `pointerdown` collapses the rail and the toggle does not double-fire.
7. Screenshots at 1280×720 and 1920×1080, dark and light: busy row, sidebar bottom, rail expanded and collapsed. Save them to `.tmp/chats-sidebar-1110/`.

## Evidence

A BOARD DONE line listing the files, tests N/N, the screenshots path and the baseline/final SHA of the generated Chats block.

## Ready prompt for Codex

You are the single writer for CHATS-SIDEBAR-BUSY-SENSORS-1110 in D:\project\vabes.app.
1. Read `plans/chats-sidebar-busy-sensors-rail-1110-for-codex.en.md` and the current BOARD claims.
2. Claim the exact files listed in the spec. Wait for any active claim on them.
3. Implement S1–S4:
   - S1: a per-chat busy bar in the Chats sidebar, driven by a new `PLANNING_BUSY_CHATS` map with DOM-only sync.
   - S2: remove the duplicate sidebar gear.
   - S3: four grey CPU/RAM/D:/Network sensors in its place. Network is "—"; values come from the existing helper.
   - S4: the expanded desktop rail auto-collapses on an outside pointerdown, on Escape or on section choice, starts collapsed and overlays content.
4. Preserve:
   - the CHATS-OWNER-FIXES focus lock;
   - Claude chat identity;
   - the Power popover;
   - routes and cycles.
5. Rebuild the Chats embed with `tools/build-chats-hub.mjs`.
6. Run the focused tests and take the screenshots required by PASS.
7. Report with a BOARD DONE line.

No monitor restart, provider call, cycle action or git operation in the primary.
