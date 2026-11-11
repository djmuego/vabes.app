# Хаб · карта проектов

Единственный экран карты Vabes на React Flow (`hub/source/` → сборка → **`hub/index.html`**). Табло отдаёт его по **`GET /hub/`** (`app/lib/hub-route.mjs`). Старый URL `/galaxy/` перенаправляется на `/hub/`.

Двойной щелчок по `index.html` — офлайн-просмотр (один самодостаточный файл). После правок в `hub/source/`: `npm run build` в `hub/source/` копирует артефакт в `hub/index.html`.
