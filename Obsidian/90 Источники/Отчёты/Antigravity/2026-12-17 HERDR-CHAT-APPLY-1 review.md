# HERDR-CHAT-APPLY-1 — ревью Antigravity (read-only)

**Роль:** независимый ревьюер (не автор)  
**Цель:** commit **`f89b8a99`** на `cursor/HERDR-CHAT-APPLY-1` (head `6c889cb0` — только BOARD/отчёт Cursor)  
**Worktree:** `.worktrees/_review-agy-HERDR-CHAT-APPLY-1` @ `f89b8a99` (primary не менялся)  
**Файлы ревью:** `tools/herdr/apply-herdr-chat.ps1`, `tools/herdr/apply-herdr-chat.test.mjs`  
**Diff от `67cec5f2`:** только 4 файла (2 скрипта + BOARD + отчёт Cursor) — нет `lanes.json`, `herdr.write`, перезапуска табло в diff.

## Тесты (Windows, полный вывод)

```
✔ apply-herdr-chat.ps1 parses (1192.8572ms)
✔ fixture: dry-run, strict apply+rollback, conflict abort (54624.3041ms)
✔ fixture: unrelated index.html edit applies and rollback restores edited bytes (35901.411ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 92374.7946
```

Команда: `node --test tools/herdr/apply-herdr-chat.test.mjs` из worktree @ `f89b8a99`.

## Проверка требований

| Требование | Результат |
|------------|-----------|
| `manifest.json` до `git apply` | `Write-ApplyManifest` @ `apply-herdr-chat.ps1:278` до `Invoke-GitApply` @ `:281` |
| Сбой после apply → автооткат + manifest для Rollback | `catch` `:293-302`: `Restore-FilesFromBackup`, `applyFailed`, manifest перезаписан |
| Rollback отказывает, если файлы менялись после успешного apply | `:212-225` при `applyComplete -eq $true`, сравнение `postApplySha256` |
| Новые файлы patch удаляются при rollback | `Restore-FilesFromBackup` `:109-110` `wasNew` |
| Apply только на `D:\project\vabes.app` | `:185-196` без `-DryRun`/`-Rollback`/`-RepoRoot` |
| Временный patch удаляется | `finally` `:308-309` |
| Не вызывает restart / lanes / herdr.write | в скрипте только текст-подсказка `launch\restart-server.ps1` |

## Ручной сценарий (документировано)

1. **Несвязанная правка (конец файла), hunk чистый:** тест «unrelated index.html edit» — apply OK, rollback возвращает байты **с маркером** (pre-apply backup), не blob `67cec5f2`.  
2. **Конфликтующий hunk** (файл заменён целиком, как `app/monitor.mjs` в тесте): `git apply --check` падает **до** создания backup-каталога; число каталогов в `apply-backup` не растёт.  
3. **Один файл: и несвязанный хвост, и правка в hunk:** ожидаемо как п.2 — check fail, без backup (поведение `git apply`, скрипт не меняет файлы).

## Замечания (не блокеры)

**LOW.** `-RepoRoot` отключает проверку канонического пути и для полного apply (`:185`). Умышленно для фикстур; при ручном запуске с обоими параметрами можно направить patch на произвольный `-PrimaryTree`. Риск оператора, не дефект для владельца по инструкции.

## VERDICT: **GO**

**0 CRITICAL / 0 HIGH / 0 MEDIUM** (1 LOW выше).  
HIGH из ревью Claude (manifest после apply, невозможный Rollback) закрыт в `f89b8a99`.

Не применялось к live primary. Не merge.