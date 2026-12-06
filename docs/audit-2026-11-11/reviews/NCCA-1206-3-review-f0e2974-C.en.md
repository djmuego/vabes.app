# Review: NCCA-1206-3 (compact cycle assignment) — head f0e2974d

Reviewer: night-claude (NRCCA-1206-4), 2026-12-07 01:30+08:00. Base 139ff1b8. Head `codex/night-compact-cycle-1126` f0e2974d.

## VERDICT: GO

## Scope
- Diff touches exactly two files: `app/lib/project-plan-launch.mjs` (+27/-3), `app/lib/project-plan-launch.test.mjs` (+83).
- `node --test app/lib/project-plan-launch.test.mjs` → 30/30 pass (5 new tests).

## Checks
- RU/EN: labels via `trProject` (Модуль/Задача/Пути, Module/Task/Paths); both asserted.
- Escaping: all saved text goes through `ctx.esc` in one joined string; payload test confirms no raw `<img`/`<script`, 3 escaped occurrences.
- Legacy: `undefined`/`null`/`{}` (and `[]`, non-string fields) render no assignment node; no invented paths. Partial assignment shows saved ID and "Пути не указаны / Paths not specified".
- Runtime task (`taskItem`/`taskLabel`) preserved alongside assignment in the compact row.
- Full mode: assignment replaces the derived module label only when present; fallback to the old label kept.
- No mutation of the lane (deepEqual test).

## Non-blocking notes
- Collapse/reopen test uses a synthetic `renderCycleCard`; it proves the summary renders outside the card, not real card collapse state.
- Inline `style="overflow-wrap:anywhere"` could move to CSS later.
- Whole app suite and mutation runs not executed (free RAM 2 GB).
