# CYCLE-CABIN-M1 — «Циклы — отсеки» (module M1 slice plan)

Chief architect module plan v2 (2026-11-07). Owner refill 2026-11-08: third after PROJECT-PLAN-INTEG and EMBED-GUARD.

## Goal

Replace the loops overview with a single-screen grid of compact «battery» lane cards at 1440×900 (17 lanes, rows grouped by project). Read-only status from the existing `/api/status` lane snapshot until control wiring is explicitly claimed.

## Slices (one claim each, worktree only)

1. **M1-A** `app/lib/cycle-cabin-model.mjs` + `node:test` — pure mapping: display state (работает / ждёт / лимит / стоп / ошибка), battery used/left, task/result one-liners, project grouping, filters `all` | `working` | `attention`. Fixtures from monitor `laneStatus` shape; no DOM.
2. **M1-B** `app/lib/cycle-cabin-render.mjs` + build/embed — escaped HTML + tokens; still no `/api/control`.
3. **M1-C** `app/index.html` mount on the loops section — preserve SIDEBAR-DOCK, BATCH_UI, project strips; filter chips; side panel shell (log/details) on card click.
4. **M1-D** VISUAL + self-review at 1440/1366; runtime-unverified until owner refresh.

## Display state rules

Precedence (first match wins):

1. `error` — `state === 'stuck'`, `power === 'down'`, or red/orange alert.
2. `limit` — `provider-limit`, `cap`, `power === 'limited'`.
3. `working` — `state === 'working'`.
4. `waiting` — `state === 'idle'`.
5. `stop` — `hold`, `stopped`, `power` off/hold/stopping.
6. `pause` — `state === 'pause'`.
7. `no-data` — otherwise.

Filter `attention`: `error`, `limit`, or any non-empty `alerts`. Filter `working`: display state `working` only.

## Battery bar

When `cap > 0`: `used = capUsed`, `left = max(0, cap - capUsed)`, `ratio = used / cap` clamped 0..1. When `cap === 0`, show neutral «без лимита» and omit the bar fill.

## Out of scope

Start/stop/restart actions, new colors outside approved tokens, Galaxy edits, server restart, plan files in primary checkout mutation from worktree copies.
