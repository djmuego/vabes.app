# HERDR-CHAT-APPLY-1

**Исполнитель:** Cursor (executor)  
**Ветка:** `cursor/HERDR-CHAT-APPLY-1` @ `7c6bbdd7` (worktree `.worktrees/cursor-herdr-chat-apply`, база `claude/HERDR-CHAT-1` @ `67cec5f2`)  
**Diff применения:** `069d3428..67cec5f2` (9 файлов HERDR-CHAT-1)

## Цель

Скрипт `tools/herdr/apply-herdr-chat.ps1` для однократного наложения проверенного diff HERDR-CHAT на основное дерево `D:\project\vabes.app` с `-DryRun`, резервной копией и `-Rollback`. Основное дерево не менялось (ветка `cursor/shell-chrome-unify-1111`, локальные правки).

## Команда для владельца (после слияния ветки со скриптом)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\tools\herdr\apply-herdr-chat.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\launch\restart-server.ps1
```

Проверка без изменений:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\tools\herdr\apply-herdr-chat.ps1 -DryRun
```

Откат из последней копии в `logs\_herdr\apply-backup\<timestamp>\`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\tools\herdr\apply-herdr-chat.ps1 -Rollback
```

## Тесты

```
✔ apply-herdr-chat.ps1 parses
✔ fixture: dry-run, apply+rollback, conflict abort
ℹ tests 2 — pass 2
```

Команда: `node --test tools/herdr/apply-herdr-chat.test.mjs` (фикстура: detached worktree на `069d3428`, без сети).

## -DryRun (демо)

**Основное дерево** (ожидаемый конфликт с несохранёнными правками), exit 1:

```
Проверка наложения diff 069d3428..67cec5f2 : конфликт
error: patch failed: app/index.html:2094
error: app/index.html: patch does not apply
Файлы в patch:
  app/herdr-agents-ui.js
  app/index.html
  ...
```

**Чистая база** (worktree `069d3428`), exit 0:

```
Проверка наложения diff 069d3428..67cec5f2 : успех
Файлы в patch:
  app/herdr-agents-ui.js
  app/index.html
  app/lib/chats-hub.mjs
  app/lib/herdr-agents-ui.test.mjs
  app/lib/herdr-agents-view.mjs
  app/lib/herdr-agents-view.test.mjs
  app/monitor.mjs
  tools/herdr/apply-vabes-ui.ps1
  tools/herdr/vabes-ui.toml
```

## -Rollback (демо на фикстуре)

```
Резервная копия: ...\logs\_herdr\apply-backup\20261217-222807
Apply done. Restart the board separately: launch\restart-server.ps1
Откат выполнен из: ...\logs\_herdr\apply-backup\20261217-222807
Apply done. Restart the board separately: launch\restart-server.ps1
```

## Side-check: NO-GO HIGH «Открыть терминал» @ 9e587724 в @ 67cec5f2

**Не закрыт.** В `67cec5f2` `app/herdr-agents-ui.js` по-прежнему вызывает `view.ctx.openTerminal?.()` без id панели, а в `app/index.html` колбэк только переключает вкладку workspace на `terminal` и вызывает `renderChatsPage(true)` — выбранная панель Herdr не открывается. Отдельный GO-ревью на `67cec5f2` этот HIGH не учитывал; в рамках HERDR-CHAT-APPLY-1 поведение не менялось.

## Блокеры

- На живом основном дереве сейчас `git apply --check` падает по `app/index.html`, `app/lib/chats-hub.mjs`, `app/monitor.mjs` — до применения нужен чистый дифф относительно базы `069d3428` (сохранить/убрать локальные правки или применить из worktree на `069d3428`).
- Перезапуск табло только вручную (`launch\restart-server.ps1`); скрипт его не вызывает.