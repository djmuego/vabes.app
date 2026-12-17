# HERDR-CHAT-APPLY-1

**Исполнитель:** Cursor (executor)  
**Ветка:** `cursor/HERDR-CHAT-APPLY-1` @ `f89b8a99` (worktree `.worktrees/cursor-herdr-chat-apply`, база `claude/HERDR-CHAT-1` @ `67cec5f2`)  
**Diff применения:** `069d3428..67cec5f2` (9 файлов HERDR-CHAT-1)

## Цель

Скрипт `tools/herdr/apply-herdr-chat.ps1` для наложения diff HERDR-CHAT на `D:\project\vabes.app`: `-DryRun`, backup в `logs\_herdr\apply-backup\<timestamp>\`, `-Rollback`.

## Исправление r2 (review HIGH)

- `manifest.json` с `preApplySha256` / `wasNew` пишется **до** `git apply` (`applyComplete: false`).
- Успех: только exit 0 у `git apply` и нет `Skipped patch`; точное совпадение с `67cec5f2` — только с `-StrictHeadCheck` (фикстуры).
- Любая ошибка после apply: автоматический откат из backup, `manifest` с `applyFailed: true`, ненулевой exit — `-Rollback` находит manifest.

## Команда для владельца

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\tools\herdr\apply-herdr-chat.ps1 -DryRun
powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\tools\herdr\apply-herdr-chat.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\launch\restart-server.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\tools\herdr\apply-herdr-chat.ps1 -Rollback
```

## Тесты (2026-12-17 r2)

```
✔ apply-herdr-chat.ps1 parses
✔ fixture: dry-run, strict apply+rollback, conflict abort
✔ fixture: unrelated index.html edit applies and rollback restores edited bytes
ℹ tests 3 — pass 3
```

`node --test tools/herdr/apply-herdr-chat.test.mjs`

## Side-check: HIGH «Открыть терминал» @ 67cec5f2

**Не закрыт** (без изменений относительно `67cec5f2`).

## Блокеры

- `git apply --check` на primary может быть «конфликт» при правках в тех же hunks; при «успехе» с offset содержимое может отличаться от `67cec5f2` — это ожидаемо, rollback вернёт **ваши** pre-apply байты из backup.
- Перезапуск табло только вручную.