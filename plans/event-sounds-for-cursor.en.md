# EVENT-SOUNDS (W145) — plan for Cursor K

Owner decision 2026-11-04. Owner-facing spec (Russian, binding for behaviour): `D:\project\vabes.app\Obsidian\40 Работа\Звуки событий — «Готово», «Не так» и быстрый выключатель (W145).md`. Author: chief architect. Reviewer: C, fallback S.

## Reuse (do not duplicate)
- `widget/sounds/attention.wav` («Нужен ты») and `alert.wav` («Тревога»).
- `app/audio-gallery.js` + `audio-gallery-engine.js`.
- WAV import: PCM16, ≤ 10 s, ≤ 2 MB.
- Settings → Звуки.
- Quiet rules of «Уведомления совы»: resource waits, ENV busy, IDLE, cap, HOLD and manual stop never sound.
- The Windows widget is the single sound source; the browser is the fallback.

## Classes
- `done`: GO / GO-SEC verdicts, DONE RELEASE, post-release PASS, decision answered, lane recovered after a failure.
- `wrong`: NO-GO, AUTO-STOP by the guard, release gate failure (not ENV busy), stand down, unexpected crash. A BLOCKED counts only when it is the second BLOCKED in a row on the same unit, or the lane has been stopped > 30 min.
- `you`: an owner-only decision (MONEY / ACCESS / PROD / DATA), or an agent waiting for permission.
- `alarm`: the board was down N min, disk < 12 GB, all lanes of a project stopped.

## Slices (one per claim, worktree only, pure module + node:test first)
- **SND-1** `app/lib/sound-events.mjs` + test.
  - `classify(event) → class | null`.
  - Merge window 15 s per class.
  - Minimum gaps: `done` ≥ 30 s; `wrong` ≥ 60 s per lane+unit.
  - Quiet hours, default 23:00–08:00: only `you` + `alarm`, or full silence (setting).
  - Per-project filter.
  - Ring log of the last 20 sounds: time, class, event, project.

  Fixtures from today's BOARD:
  - 150 ENV/memory blocks → 0 sounds;
  - one NO-GO → exactly one `wrong`;
  - a burst of 5 GO in 10 s → one `done`.
- **SND-2** Sound pack «Щелчки»: 2–3 RECORDED clicks per class (`done` soft, ≤ 0.3 s; `wrong` duller double, ≤ 0.4 s).
  - No synthesized tones, per the existing sound rule.
  - Source: own recording or CC0, licence written to `widget/sounds/LICENSES.md`.
  - Assign a sound per class, with «Прослушать».
  - Top-bar speaker button: one click = mute all; menu «на 1 час» / «до утра» / «только важные».
  - Settings: volume per class and the «почему прозвучало» log view.

  GO + VISUAL; the owner listens and picks.
- **SND-3** `POST /api/notify` (GO-SEC).
  - Loopback only; separate token (not `x-loops-token`) that can only make a sound and a feed line; never controls lanes.
  - Body: event type, source and project only. Prompt or response text is never stored or logged. Rate-limited.
  - Ready-to-copy snippets with a «Проверить звук» button:
    - Claude Code HTTP hooks (`"type": "http"`): `Notification` with matchers `permission_prompt` / `idle_prompt` → `you`; `Stop` → `done`; `StopFailure` → `wrong`;
    - Codex `notify` (a tiny script that posts the event).

  Tests:
  - no token → 401;
  - foreign Origin → rejected;
  - body text absent from logs;
  - burst limited.

## Order
SND-1 → SND-2 → SND-3. Wiring into the live board only in the ENGINE-INTEGRATION window.
