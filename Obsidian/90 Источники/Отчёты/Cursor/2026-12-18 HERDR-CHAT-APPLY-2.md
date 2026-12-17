# HERDR-CHAT-APPLY-2

**Ветка:** `cursor/HERDR-CHAT-APPLY-1` @ **`ae07bead`**

## Изменение

`apply-herdr-chat.ps1`: `git diff` только по allow-list **`app/`**, **`tools/herdr/`**. Явно не попадают: `BOARD.md`, `Obsidian/`, `.dispatch/`, `logs/` и всё вне списка.

`-DryRun` печатает **«Исключены из patch»** для путей из полного diff, не вошедших в patch.

`-StrictHeadCheck` сверяет только allow-listed пути.

## Тесты

```
✔ apply-herdr-chat.ps1 parses
✔ fixture: dry-run, strict apply+rollback, conflict abort
✔ fixture: unrelated index.html edit applies and rollback restores edited bytes
✔ fixture: BOARD and Obsidian excluded from apply when DiffHead includes them
ℹ tests 4 — pass 4
```

## Зачем

Чтобы при `-DiffHead` на голову ветки apply (BOARD/отчёты в diff) на primary не трогались служебные файлы — только runtime и `tools/herdr/`.