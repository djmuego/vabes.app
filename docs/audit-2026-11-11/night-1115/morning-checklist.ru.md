# Утренний smoke — rc-aud-3-cand (ночь 15.11)

Без apply с чата: владелец сам выбирает момент. Порядок — от AUD-05 и инфраструктуры к UI.

1. **Apply кандидата** — `apply-branch` на `release/rc-aud-3-cand`; ожидается версия **7.3.2**, monitor стартует без EADDRINUSE.
2. **Node 24** — в статусе `node` ≥ 24.20; при `nodeOutdated` — обновить runtime по AUD-04A.
3. **AUD-05 / Host-gate** — без токена `GET /api/mcp` и POST control → **403**; с токеном и loopback origin — **200**/ok.
4. **AUD-17C watchdog** — `launch/install-autostart.ps1` (owner-present): после перезагрузки ПК три сбоя пробы, затем recover (не на каждый сбой).
5. **AUD-03 soak 10 мин** — `/favicon.ico` и `/api/status` без роста `loop-lag` в логе (owner-deferred с ночи).
6. **ANNOTATE-r2** — в чатах кнопка захвата и annotate-core; Alt+Shift+A; нет битого embed в index.
7. **AUD-18B** — лимит провайдера в UI; drift-отчёт только в evidence, не в runtime.
8. **AUD-12** (после merge GO) — Настройки → Подключения: две таблицы, MCP без псевдо CLI; summary не «3 of 4».
9. **AUD-16** (после merge GO) — Настройки → Диагностика: «Обновить», «Скопировать отчёт» без секретов в буфере.
10. **Cross-review хвосты** — AUD-03 / AUD-12 / AUD-16 READY ждут чужой GO перед следующим merge в rc-aud-3.