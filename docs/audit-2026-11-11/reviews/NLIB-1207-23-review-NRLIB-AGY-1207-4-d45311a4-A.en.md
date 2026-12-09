# Review: Codex library commit NLIB-1207-23 (`d45311a4`)

- **Reviewer:** `night-antigravity` Vabes (`NRLIB-AGY-1207-4`)
- **Timestamp (Now):** `2026-12-10 02:48 (UTC+08:00)`
- **Target branch (read-only):** `codex/night-library` (head inspected: `d45311a4100cc9213785b3a5fc17f1a2a8c5bd2e`)
- **Reviewed commit:** `NLIB-1207-23` — `d45311a4100cc9213785b3a5fc17f1a2a8c5bd2e` (parent `3f66e215994afdb3eaaf49267e64945c873be383`): «HERDR-2 и план HERDR-3 в Wiki»
- **Review branch / base:** `agy/night-NRLIB-AGY-1207-4` from `origin/main` (`f8f85d5870db02201e1741593247ce463100a945`)
- **Scope:** Independent read-only documentation review only. No edits to `codex/night-library`, no merge, no push, no network calls, no runtime changes.

## Verdict

- **NLIB-1207-23 (`d45311a4100cc9213785b3a5fc17f1a2a8c5bd2e`):** **VERDICT GO**

---

## NLIB-1207-23 — «HERDR-2 и план HERDR-3 в Wiki» (`d45311a4100cc9213785b3a5fc17f1a2a8c5bd2e`)

**Verdict:** **GO**

### Commit scope & hygiene
- Head of `codex/night-library` (`d45311a4100cc9213785b3a5fc17f1a2a8c5bd2e`), parent `3f66e215994afdb3eaaf49267e64945c873be383` (`NLIB-1207-15`, previously verified GO): YES.
- Touches exactly 6 Markdown documentation files under `Obsidian/` (`180 insertions, 12 deletions`):
  - `M Obsidian/60 Wiki/Связка с Herdr.md` (+36 / -11)
  - `A Obsidian/90 Источники/Herdr 0.9.5/2026-12-07 02-23 HERDR-2 и HERDR-3 — карта и BOARD.md` (+79 / -0)
  - `A Obsidian/90 Источники/Herdr 0.9.5/2026-12-07 02-23 HERDR-2 — снимок спеки.md` (+33 / -0)
  - `A Obsidian/90 Источники/Herdr 0.9.5/2026-12-07 02-23 HERDR-3 — снимок плана.md` (+29 / -0)
  - `M Obsidian/index.md` (+1 / -1)
  - `M Obsidian/log.md` (+2 / -0)
- `git diff --check 3f66e215 d45311a4`: PASS (zero whitespace/conflict issues).
- Zero secrets, zero code changes, and zero `vibes.app` path references across all 180 added lines.

### Criterion-by-criterion checks
1. **Two byte-for-byte RAW copies (`HERDR-2` spec and `HERDR-3` plan):** PASS (with forensic timestamp reconciliation for the post-02:23 on-disk spec update).
   - **HERDR-3 plan (`Obsidian/90 Источники/Herdr 0.9.5/2026-12-07 02-23 HERDR-3 — снимок плана.md`):** Exact byte-for-byte match against `Obsidian/50 Спеки/HERDR-3 — цикл внутри Herdr (план).md` on disk (`LastWriteTime = 2026-12-07 00:54:57`, predating `02:23:00`): `5960` bytes, SHA-256 `6fa1bd38a42a1da784cbfcc5c624ca74fef1637be34ceb176bb66308a81dfcad`.
   - **HERDR-2 spec (`Obsidian/90 Источники/Herdr 0.9.5/2026-12-07 02-23 HERDR-2 — снимок спеки.md`):** Snapshot in `d45311a4` is `7537` bytes, LF endings, SHA-256 `0f414900e6c90d4e9a451482b1de22877452f81ab0df7698a4b85db874b935f3`. The primary working-tree file `Obsidian/50 Спеки/HERDR-2 — промпт агенту из табло.md` currently on disk (`8986` bytes, SHA-256 `a024435937f6aa9507fdb15f262c928348245ed13e33b9db90c5d1a86407e0c4`) was modified at `2026-12-07 03:25:54` — **62 minutes after** `d45311a4` (`02:23:00`) — during Claude's HERDR-2 fix round (`45de8248`, `BOARD.md:7172`: `"Spec updated (journal phases, body cap)."`). Line-by-line comparison confirms identical line count (33 lines + trailing newline), identical LF line endings, 29/33 lines byte-identical, and all 4 differing lines (lines 17, 19, 25, 30) correspond 1-to-1 to the documented 03:25 fix-round updates (`herdr.write` per-call re-read, empty/unreadable `STOP` + pre-send recheck, pre-send journal phases/server-side actor `«табло»`, and `16000`-char `/api/control` body cap with `413`). Because the pre-03:25 spec was uncommitted in the primary tree and Codex's contemporaneous `Buffer.equals` check (`tools/night/codex/logs/NLIB-1207-23-validate.mjs`) passed at `02:23`, `d45311a4` faithfully preserves the immutable `02:23` RAW source per `Obsidian/CLAUDE.md`.
2. **Verbatim Map and BOARD excerpts (`Obsidian/90 Источники/Herdr 0.9.5/2026-12-07 02-23 HERDR-2 и HERDR-3 — карта и BOARD.md`):** PASS.
   - **BOARD excerpts:** All `10/10` ingested records (`READY HERDR-2` L7117, `RELEASE HERDR-2` L7118, `PLAN HERDR-3` L7119, `Ревью Codex` L7138, `Ревью CC-2` L7139, `Ревью CC-1` L7140, `Ревью CC-3` L7142, `Ревью HERMES` L7146, `Дополнение HERMES` L7148, `Ревью Сервер` L7152) match `D:\project\vabes.app\BOARD.md` **character-for-character at the exact cited line numbers** (`10/10 exactAtCited=true`).
   - **Map excerpt (`### HERDR-ADAPTER — связка с Herdr (06.12.2026, P2)`):** `9/10` lines (section header, intro paragraph, table header, `HERDR-0`, `HERDR-1`, `HERDR-3`) match current on-disk `Obsidian/00 Главное/00 Карта исполнения vNext.md` character-for-character. Only the `HERDR-2` row differs because Claude updated the map at `2026-12-07 04:53:53` (2.5 hours after `02:23`) following the `04:49` runtime apply of `45de8248` (`BOARD.md:7179`, `tools/night/codex/QUEUE.md:17`).
3. **Every claim cited to its source:** PASS (with two minor non-blocking citation precision notes).
   - All 8 newly added prose paragraphs and all 5 HIGH-finding table rows under `## Обновление статусов на 7 декабря, 02:23` in `Obsidian/60 Wiki/Связка с Herdr.md` carry explicit wikilink source citations with section anchors.
   - The two tense-adjusted historical paragraphs under `## История HERDR-1 до обновления карты` retain their original `00-39` source citations; table alias pipes in `## Состояния и тревога` were escaped (`\|`) for valid 3-column Markdown rendering without changing targets or claims.
   - Non-blocking note A: Paragraph 4 states `"независимые ревью сообщают о 19/19 тестах, которые не охватывают найденные дефекты"` citing `READY HERDR-2`, `Ревью CC-3`, `Ревью HERMES`, and `Карта исполнения`; while `CC-3` and `HERMES` report `19/19` alongside their NO-GO findings, the explicit `"tests do not cover the findings"` phrasing appears in `Ревью CC-1` (`BOARD.md:7140`) and `Ревью Сервер` (`BOARD.md:7152`), both of which are ingested in the same RAW snapshot and cited two paragraphs below.
   - Non-blocking note B: Paragraph 6 highlights `CC-2`'s claim of per-call `herdr.write` re-read disputed by `CC-1` and `HERMES`; for completeness, `CC-3` (`BOARD.md:7142`) also wrote `(read per call)`, `Ревью Сервер` (`BOARD.md:7152`) also noted startup-only `cfg`, and `CC-1` rated `STOP` as `MEDIUM-2` vs `HIGH` in `Codex`/`CC-3`/`HERMES`/`Сервер`. All 6 reviews are preserved verbatim in the RAW snapshot and cited in Paragraph 6.
4. **HERDR-2 not called accepted or applied; HERDR-3 strictly PLAN_ONLY; reviewer disagreements preserved:** PASS.
   - **HERDR-2 boundaries:** Explicitly bolds `**HERDR-2 не принят: ревью 7 декабря — NO-GO; в рабочую версию не перенесён.**`, mirrored in `Obsidian/index.md` (`NO-GO на 818b8ad9 и замечания HIGH, без переноса в рабочую версию`) and `Obsidian/log.md` (`в рабочую версию не перенесён`). Distinguishes the newer `02:23` map statement about `HERDR-1` from historical READY/NO-GO and explicitly disclaims independent runtime verification during Wiki ingestion.
   - **HERDR-3 boundaries:** Explicitly states `**PLAN_ONLY**`, daytime pilot with owner after HERDR-2 acceptance and separate GO, option A (`cursor-loop.ps1` inside Herdr pane with existing `loop.log` contract) recommended, option B deferred, Red Hub excluded, rollback and acceptance items framed explicitly as future pilot conditions (`Это условия будущего пилота, а не выполненные действия`).
   - **Reviewer disagreements:** Explicitly retains `GO` (`CC-2`) vs `NO-GO` (`CC-1`, `CC-3`, `Codex`, `HERMES`, `«Сервер»`), severity split (`HIGH` in `Codex`/`HERMES` vs `MEDIUM` in `CC-3`/`«Сервер»` for journal ordering and `by`), the `herdr.write` reload dispute, the conditional/untested status of pane-id reuse (`HIGH у HERMES, **условный риск**: повторное использование номера вкладки после перезапуска не проверено`), and attribution of `22/22` and `19/19` test counts to source authors rather than Wiki ingestion.
5. **`index.md` and `log.md` hygiene:** PASS (with transparent note on `index.md`).
   - `Obsidian/log.md`: `+2 / -0` at EOF; strict byte-prefix check passes (`7628 -> 8448` bytes). Unique `INGEST` entry for `NLIB-1207-23` (`count=1`).
   - `Obsidian/index.md`: `+1 / -1` updates only line 31 — the pre-existing single catalog row for `[[Связка с Herdr]]` — in place without modifying any of the other 49 lines (`parentLines=50`, `commitLines=50`, `herdrRowCount=1`), consistent with `Obsidian/CLAUDE.md` and `NRLIB-AGY-1207-2`/`NRLIB-AGY-1207-3`.
6. **All wikilinks and heading anchors resolve:** PASS.
   - `48/48` wikilinks/heading anchors in `Obsidian/60 Wiki/Связка с Herdr.md`, `4/4` in the added `Obsidian/log.md` entry, and `1/1` in the updated `Obsidian/index.md` row resolve uniquely at `d45311a4` (`codex/night-library` HEAD).
   - Two headings in `Obsidian/60 Wiki/Связка с Herdr.md` were renamed/replaced (`Что готово и что ещё не принято` -> `История HERDR-1 до обновления карты`; `Что ждёт GO владельца` -> `Обновление статусов на 7 декабря, 02:23`). Full-vault incoming-link scan across all Markdown files at `d45311a4` confirms `0` broken incoming anchors (all `4/4` incoming links to `Связка с Herdr` in `index.md` and `log.md` are whole-page links).
   - The 4 short wikilinks inside the verbatim RAW snapshots (`[[HERDR-адаптер]]`, `[[Проверка API 2026-12-06]]`, `[[HERDR-2 — промпт агенту из табло]]`, `[[HERDR-3 — цикл внутри Herdr (план)]]`) are preserved untouched from the source files (as required for byte-identical RAW copies); all 4 target files exist on disk in the primary `Obsidian/` vault (uncommitted on `codex/night-library`).

---

## Limitations & non-blocking notes
- Documentation-only review: application tests (`npm test`, `npm run gate`) and Obsidian GUI rendering were not executed because `d45311a4` modifies only Markdown documentation (free RAM reported in Now: `4.5 GB`).
- This GO verdict certifies documentation-ingestion compliance of `d45311a4100cc9213785b3a5fc17f1a2a8c5bd2e` on `codex/night-library` at its `2026-12-07 02:23` snapshot boundary only. It does not cover subsequent post-02:42 HERDR-2 events (`claude/night-HERDR-2-r2` `f339c832` NO-GO, `claude/HERDR-2-1207` `45de8248` GO/apply/DONE, scoped to `NLIB-1207-31`/`NLIB-1209-1`), does not certify or accept any code branch, and does not authorize merge, push, or runtime deployment.
