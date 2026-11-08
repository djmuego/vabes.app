VERDICT: NO-GO cursor/UTF8-GUARD-A5 0f8afe3ae733a5e460531039e3b2d8cb12a989ab

Stack reviewed: e1a5a54 (tidy-pult WriteAllText) -> 9870e9e (status-json-io + repair tool) -> 0f8afe3 (monitor board-state writer). Worktree of exact sha, diff vs loops-main (8 files, +538/-2).

## Blocking
`looksLikeCp1251Mojibake` (app/lib/utf8-guard.mjs) counts `/Р[Ѐ-ӿ]|С[Ѐ-ӿ]/` >= 2. Capital Р/С followed by ANY Cyrillic letter matches, so ordinary Russian with two capitalised words in a watched field is flagged. Reproduced:
- `looksLikeCp1251Mojibake('Реализовать Синхронизацию')` -> true; `assertCleanJson({goal:'Реализовать Синхронизацию'}).ok` -> false (writeStatusJsonFile would REFUSE a legitimate goal/blocker write).
- `repairStatusDocument({a:'Работа Сервис'})` -> `' 01>B0 !5@28A'` — clean text is destroyed (shouldAttemptRepair true, CP1251-layer decode "succeeds" with no U+FFFD). The repair tool would corrupt status.json on `--apply`.
Fix: require a mojibake pair signature (Р/С followed by a char from the specific CP1251 lead-byte-continuation set, e.g. [Ђ-Џђ-џ -¿…] / lowercase-heavy density) and add a regression test with clean Russian (two capitalised words starting Р/С); also make repair accept a result only if marker score strictly improves AND the output contains Cyrillic letters.

## Non-blocking
- `repairStatusDocument` repairs every string in the tree, but the guard only watches goal/blocker/waiting/nextStep/whatsNew/tasks/decisions — scope mismatch widens the blast radius of the bug above.
- Test "live status.json goal field is flagged (fixture from canonical root)" fails in any worktree (reads untracked .dispatch/status.json); npm test 117/118 here for that reason only. Pre-existing environment dependence, not from this diff.
- tidy-pult.ps1 and monitor writeJsonFileUtf8 changes are fine (BOM-less UTF-8, same JSON text as before; monitor still inside try/catch).
- SEC: no secrets, no network, no process control; `--apply` requires `--architect-go` and writes `.bak` first (backup overwritten on re-run — nit).

## Evidence
- Focused utf8/io tests pass; one deliberate breakage (guard bypass `if (false)` in writeStatusJsonFile) -> status-json-io test fails (1 fail), reverted.
- Tests never cover clean Russian with capitals, hence the false positive passed.
