# NO-POPUP-1 — аудит видимых консольных окон (read-only)

Дата: 2026-11-04 (Asia/Bangkok +07). Исполнитель: lane K. Спека: `plans/no-popup-audit-for-cursor.en.md`. Изменений в коде нет.

## Краткий вывод

Табло (`app/monitor.mjs`) уже запускает **свои** дочерние процессы с `windowsHide: true` и, где нужно, с `-WindowStyle Hidden`. Основной источник **нежелательных** окон — цепочка **лаунчер `.cmd` из `_ПУЛЬТ` → `powershell -File cursor-loop.ps1` без `-WindowStyle Hidden`**, плюс кнопки «приложения пульта» через `cmd /c start`. Ручной запуск `launch/start-monitor.ps1` даёт **намеренное** консольное окно на время настройки. Агент внутри `cursor-loop.ps1` стартует с `CreateNoWindow = $true`, кроме ветки «CLI = .ps1 shim», где дочерний PowerShell без Hidden.

## Таблица (Vabes `app/**`, `tools/**`, `launch/**`, `widget/**`)

| Место | Что запускается | Окно? | Исправление (NP-2, только владелец Vabes) |
|-------|-----------------|-------|-------------------------------------------|
| `app/monitor.mjs:526–532` `launch()` | `managed-loop.mjs` / hidden PS1 / **`cmd /c` лаунчер `.cmd`** | **да/unknown** для `.cmd`: внутри `.cmd` обычно видимый PS без Hidden | В `launch()`: для lane с известным `l.dir` вызывать напрямую `powershell … -WindowStyle Hidden -File …\cursor-loop.ps1` (как ветка `imported`), не `.cmd` из `_ПУЛЬТ` |
| `app/monitor.mjs:528` | `node managed-loop.mjs` | нет | — |
| `app/monitor.mjs:530` | hidden `powershell -File` (imported) | нет | — |
| `app/monitor.mjs:596–600` `psHidden()` | hidden `cmd` → PS `-WindowStyle Hidden` (sync/export) | нет | — |
| `app/monitor.mjs:415–417` | метрики: hidden PS | нет | — |
| `app/monitor.mjs:385,546` | `taskkill` / kill lane hidden PS | нет | — |
| `app/monitor.mjs:588–592` `openPath()` | explorer / notepad | **да** (намеренно, действие пользователя) | не трогать |
| `app/monitor.mjs:632–636` `act app` | **`cmd /c start "" "…cmd"`** | **да** (окно/консоль приложения пульта) | NP-2: для циклов — тот же hidden PS-путь; для GUI-приложений — документировать как намеренное или заменить на hidden-обёртку где возможно |
| `app/managed-loop.mjs:41,44` | `codex` / `taskkill` | нет (`windowsHide`) | — |
| `app/project-registry.mjs:117` | hidden PS + STA (выбор папки) | **unknown** (модальный диалог, не консоль) | — |
| `tools/cursor-loop/cursor-loop.ps1:87–88` | CLI через `ProcessStartInfo` | нет (`CreateNoWindow`) | — |
| `tools/cursor-loop/cursor-loop.ps1:64–66` | если CLI = `.ps1` shim → **`powershell -NoProfile -File`** | **да** | Добавить `-WindowStyle Hidden -NonInteractive` в `$args2` префикс |
| `tools/codex-loop|claude-sonnet-loop|hermes-loop/cursor-loop.ps1` | то же | **да** (shim) | синхронно с Vabes `cursor-loop.ps1` |
| `launch/start-monitor.ps1:34` | node monitor hidden | нет | — |
| `launch/start-monitor.ps1:10–48` | интерактивный скрипт + Edge app | **да** (консоль при ручном старте; Edge — UI) | W128: админ-консоль off; оставить как owner-only bootstrap |
| `launch/start-companion.ps1:6` | `VabesWidget.exe` | **да** (GUI, намеренно) | — |
| `launch/restart-server.ps1:14` | node hidden | нет | — |
| `widget/start-widget.cmd:2` | `start VabesWidget.exe` | **да** (GUI) | — |
| `app/cors-selftest.mjs:17` | node monitor (тест) | unknown (без `windowsHide`) | только dev; NP-2: `windowsHide: true` |

## Внешние пути (только чтение, правки — inbox других архитекторов)

| Место | Что запускается | Окно? | Исправление |
|-------|-----------------|-------|-------------|
| `D:\project\_ПУЛЬТ\Циклы\Цикл — Cursor.cmd:9` | `powershell -NoProfile -ExecutionPolicy Bypass -File …\cursor-loop.ps1` + `pause` | **да** | Шаблон `_ПУЛЬТ`: `-WindowStyle Hidden -NonInteractive`, убрать `pause` для фонового режима; или не использовать `.cmd` при старте с табло |
| `app/lanes.json` → все `launcher` `*.cmd` | то же для Luna / WebMoon / Red Hub | **да** при ручном двойном клике; **unknown** при старте с табло через hidden `cmd` | единый hidden PS-лаунчер в monitor (см. выше) |
| `D:\project\AI-Assistant-Luna\tools\cursor-loop\cursor-loop.ps1` | копия канона Vabes | shim: **да** | патч в Luna repo / shared template |
| `D:\project\AI-Assistant-Luna\tools\loops-monitor\monitor.mjs` (legacy) | spawn PS без `-NoLogo`/полного набора | **unknown** | не используется если жив только Vabes `app/monitor.mjs` |
| Luna `stand\`, release-kit `Start-Process` | стенд / релиз | **unknown** | вне scope NP-2 Vabes; inbox Luna architect |

## Доказательства из логов

В снимках `procs.loops` (Codex iteration logs 2026-11-01) видны процессы вида `powershell -NoProfile -ExecutionPolicy Bypass -File "…\cursor-loop.ps1"` **без** `-WindowStyle Hidden` — согласуется с шаблоном `_ПУЛЬТ`.

## Рекомендуемый порядок NP-2 (Vabes)

1. `monitor.mjs` `launch()` — прямой hidden PS на `cursor-loop.ps1` в `l.dir` (обходит `.cmd`).
2. `cursor-loop.ps1` (все four loops в `tools/*/`) — Hidden на PS shim.
3. `act app` — разделить «циклы/консольные утилиты» vs «GUI стенды»; для первых — hidden path.
4. Inbox Luna/WebMoon/Red Hub: обновить `_ПУЛЬТ` `.cmd` шаблоны (read-only здесь, патч в `D:\project\shared\architects\inbox\` при NP-2).

## NP-3

Счётчик `machine.popups24h` — отдельный срез после NP-2; wiring только в окне ENGINE-INTEGRATION.
