# NRLIB-1207-22 — independent review of Codex library ingests (docs only)

Reviewer: Claude (night-claude Vabes), 2026-12-10 02:48 (UTC+08:00). Base: `codex/night-library` @ d45311a4. Read-only review; no merge.

## Verdicts

| Row | Commit | Verdict |
| --- | --- | --- |
| NLIB-1206-4 (library search + context) | 6e765759 | GO |
| NLIB-1206-5 (compact cycle assignment) | f86279e3 | GO |
| NLIB-1207-4 (Herdr link) | 7df51372 | GO (with nits) |

## Checks performed

- `index.md` / `log.md`: `git diff --numstat 6e765759^ 7df51372` = +4/-0 each; append-only holds.
- RAW byte-for-byte: `git diff --no-index` of `Obsidian/50 Спеки/HERDR-адаптер.md` vs the Herdr snapshot — empty diff (identical).
- RAW excerpts: BOARD lines 7083 (READY HERDR-1) and 7101 (VERDICT NRHDR-1207-1) match the map/BOARD snapshot verbatim.
- Every Wiki claim on the three pages (Локальный поиск библиотеки, Контекст из библиотеки, Компактная строка цикла, Связка с Herdr) traced to the NLSC-1206-4, NCCA-1206-3 and NRHDR-1207-1 reports or the spec/map snapshots; numbers (15/15, 12/12, 3/3, 9/12, 6/6, SHAs, branches) match. Source anchors (`#Сделано`, `#Проверено`, `#Границы результата`, `#Карта исполнения`, `#READY HERDR-1`, `#Последующее ревью`) exist in the targets.
- Boundaries: pages state tests were not re-run at ingest; no page declares HERDR-1/HERDR-2 accepted by the owner (HERDR-1 "ждёт приёмки", HERDR-2 "не принят").

## Nits (non-blocking)

1. `Связка с Herdr`, HERDR-2 READY paragraph: "22/22 проверках поддельного канала" — the source 22/22 is herdr-write 7 + herdr-adapter 12 + provider-limit 3; provider-limit is not a fake-channel test.
2. Same page, reviewer-disagreement paragraph: CC-3 also states `herdr.write` is read per call (agrees with CC-2); the page lists only CC-1/HERMES as disputing it ("Сервер" disputes it too).
3. Pane-ID reuse: page says HIGH (HERMES, conditional); "Сервер" rated it MEDIUM-7 (conditional) — the rating split is not mentioned.
4. Staleness (expected): the "не перенесён в рабочую версию" wording and the index line reflect the 02:23 snapshot; later 04:41–04:53 events are covered by NLIB-1209-1.

## Not checked

- RAW byte equality for the Codex reports and map/BOARD snapshots (originals live only in place or are excerpts; only the spec snapshot had a separate original).
- Tests and code (docs-only review).
