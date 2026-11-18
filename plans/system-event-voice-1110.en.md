# SYSTEM-EVENT-VOICE-1110 — local recorded system phrases

Status: implementation handoff, 2026-11-10. The human owner explicitly requested delegation to the existing chat **«Генерация деталей карты»**. The sending parent chat owns delivery; this document does not itself send messages or start audio generation.

Canonical project: `D:/project/vabes.app`. Do not use the deprecated `vibes.app` path. Read current claims before changing shared files. Main Chats ElevenLabs wiring is now applied and its served HTML was verified by the parent; do not recreate that fix or replace it with browser speech.

## Outcome

Create a reusable local Russian voice bank for brief, factual system events. It should sound like a warm, lightly cartoonish companion speaking quietly nearby, not an announcer reading diagnostics. A single designated narrator announces a relevant event once. The nine heroes must not all repeat it. This is separate from their fictional social chatter and from dynamic assistant answers.

Use the existing authorized ElevenLabs connection only. The owner has authorized this voice work. Do not switch providers, subscriptions, payment methods or billing accounts. Never print or copy credentials into manifests, command output, notes, assets or Git. Use the existing secure configuration path without logging its value.

## Voice direction

Suggested voice design/direction text:

> A warm, understated Russian-speaking fictional companion with a small animated-character quality. Light, agile resonance; a slight smile; natural conversational Russian consonants and stress. Friendly and a little mischievous, but calm during errors. Close, dry recording, restrained dynamics, no announcer projection, no sales energy, no exaggerated baby voice, no shouting, no background music. Short phrases end cleanly. Preserve every Russian word exactly. Do not imitate any real person or recognizable franchise character.

Prefer one already approved suitable ElevenLabs voice and record its ID explicitly. If no suitable approved voice exists, create one bounded audition before making the full bank. Use three sample phrases covering work, success and an error: **«Проверяю изменения.»**, **«Сборка готова.»**, **«Исполнитель завершился с ошибкой.»** Audit these samples for naturalness, excessive theatricality, clipping, pronunciation and unwanted noise before batch generation. Do not repeatedly regenerate the full bank while the voice direction is unresolved. Reuse valid existing local clips when exact text, identity, license/provider provenance and audio quality match.

## Phrase bank: 30 entries

IDs below are stable proposed audio/event identifiers. They are not a claim that current runtime events already use these names. The implementation must map each ID to the existing confirmed event/state contract before enabling it. Metadata and assertions are English; audible phrases remain Russian.

| ID | Category | Exact Russian phrase | Required triggering evidence |
| --- | --- | --- | --- |
| `system.cycle.started` | start | Цикл запущен. | Confirmed transition of the requested cycle to running with a new run ID; not the Start click. |
| `system.task.started` | start | Задача в работе. | Executor has accepted and actually started this task/run. |
| `system.build.started` | start | Запускаю сборку. | Build process/tool invocation started successfully for the current revision. |
| `system.tests.started` | start | Запускаю проверки. | Test runner started for the current task/revision. |
| `system.review.started` | work | Проверяю изменения. | Reviewer/test stage actually entered with a current revision and assignment. |
| `system.context.reading` | work | Разбираю контекст. | Confirmed context-reading activity, not a generic busy timer. |
| `system.files.editing` | work | Вношу изменения. | Executor reports an active edit operation for the current task. |
| `system.fix.started` | work | Исправляю ошибку. | Fix task has started against an identified failure, with a current run ID. |
| `system.artifact.preparing` | work | Готовлю результат. | Artifact packaging/preparation stage has actually started. |
| `system.handoff.sent` | work | Передал на проверку. | Review handoff was successfully recorded or delivered; reviewer completion is not implied. |
| `system.changes.saved` | success | Изменения сохранены. | Successful durable save acknowledgment for the current change; no deployment claim. |
| `system.build.passed` | success | Сборка готова. | Current build completed successfully and produced the expected artifact. |
| `system.tests.passed` | success | Проверки пройдены. | The specified required test suite completed and passed for this revision. |
| `system.review.passed` | success | Ревью пройдено. | Explicit successful review verdict bound to the current revision. |
| `system.deploy.completed` | success | Деплой завершён. | Authorized deployment completed and its required health/availability checks passed. |
| `system.task.result_ready` | success | Результат готов к приёмке. | Task result and required evidence exist; user acceptance is still pending. |
| `system.task.accepted` | success | Задача принята. | Explicit recorded acceptance by the authorized reviewer/owner for the current result. |
| `system.project.accepted` | success | Проект принят. | All in-scope acceptance gates pass and project acceptance is explicitly recorded; never a visual 100% timer. |
| `system.owner.answer_needed` | wait | Нужен ваш ответ. | A new unresolved owner question/decision exists and blocks or requires review. |
| `system.permission.needed` | wait | Нужно разрешение. | An actual permission gate awaits an authorized decision. |
| `system.review.waiting` | wait | Жду проверки. | Result is queued for a real reviewer and has not yet been reviewed. |
| `system.dependency.waiting` | wait | Жду зависимую задачу. | An identified unfinished dependency prevents this task from proceeding. |
| `system.cycle.paused` | wait | Работа приостановлена. | Confirmed paused/HOLD state; do not imply a successful stop before acknowledgment. |
| `system.provider.limit` | wait | Достигнут лимит провайдера. | Explicit provider/quota response or trusted limit signal; not an inferred slow response. |
| `system.executor.failed` | error | Исполнитель завершился с ошибкой. | Confirmed failed executor result or nonzero exit for the current run. |
| `system.build.failed` | error | Сборка не прошла. | Current build process reported failure; distinguish it from test failure. |
| `system.tests.failed` | error | Проверки нашли ошибку. | Completed test run contains a genuine failure for the current revision. |
| `system.connection.lost` | error | Связь с табло потеряна. | Connection is confirmed lost beyond the bounded debounce; not one missed frame. |
| `system.auth.failed` | error | Проверьте подключение аккаунта. | Explicit authentication failure from the relevant configured connection. |
| `system.response.timeout` | error | Ответ не пришёл вовремя. | The actual request deadline expired; do not convert this to success or retry silently. |

These phrases deliberately avoid claiming that an unverified patch is fixed, a queued action is done, or an estimate is accepted. Extra detail stays in the visible event card, including the project/executor and failure cause. Do not send project names, logs, private prompts or arbitrary event payloads to TTS just to fill a sound gap.

## Asset contract

Suggested output folder: `brand/agents/system-event-voice-v01/`, with `ru/`, `samples/`, a versioned `manifest.json`, and a short audition montage. Preserve any existing files; do not overwrite approved assets silently. Copy/bundle only approved delivery assets into the relevant app audio bank through its owned build path.

Each manifest clip must contain:

```json
{
  "id": "system.build.passed",
  "category": "success",
  "lang": "ru",
  "text": "Сборка готова.",
  "provider": "elevenlabs",
  "voiceId": "<actual approved voice ID>",
  "modelId": "<actual supported model ID>",
  "voiceSettings": { "speed": 1 },
  "file": "ru/system.build.passed.mp3",
  "sha256": "<actual audio file hash>",
  "textSha256": "<hash of UTF-8 exact text>",
  "durationSeconds": 0,
  "peakDbfs": 0,
  "generatedAt": "<actual ISO timestamp>",
  "status": "candidate"
}
```

Placeholder values above are schema examples only. Populate measurements from the actual files; zero duration is invalid in a released manifest. Record the complete actual generation settings, any postprocessing, and the source/output hashes. Keep raw provider output separate from normalized delivery audio. No API keys or billing secrets belong in this record.

## Playback contract

- Use local recorded files. There must be **no browser TTS fallback** on a missing clip, network failure or exhausted provider quota. A missing clip produces a readable event and silence.
- Route system narration, human hero phrases and fictional chatter through one audio arbiter, or a documented exclusive bridge between existing players. No simultaneous human voices. A system event waits for or safely supersedes a low-priority social clip; it must not interrupt an active owner conversation with an unrelated notification.
- Respect separate user controls for system volume and event narration frequency. Keep the default subdued; do not change saved volume or enable sound merely by loading an updated build. Preserve the ability to mute completely.
- Priority: actionable errors/owner decisions, then important completed results, then starts/work. Deduplicate using project + stable event/run ID + event kind + revision. Polling the same status must not produce new speech.
- Suggested bounded policy: at most 8 queued entries; expiry of 10 seconds for routine work and 45 seconds for actionable notifications; collapse repeated errors from one failing run. Add a short gap between clips. Use a cooldown for routine starts/work independent of critical event deduplication. These are tunable defaults, not a reason to fabricate or delay state changes.
- Do not narrate historical backlog on initial load, reconnect, reopening a panel or switching skins. Establish a fresh event baseline first.
- Page hide, mute, cancellation and scene teardown stop current audio and invalidate queued/late callbacks. A watchdog bounds missing audio completion. Changing a volume slider affects the current clip smoothly and must not start another clip.
- A small explicit test control plays a short two-event audition at the chosen volume. Tests never launch a real build, cycle or deployment.

## Validation and delivery

1. Verify all 30 exact texts, IDs, unique paths, hashes, decodability and measured durations; trim unnecessary leading/trailing silence without cutting consonants. Check audible noise and peaks. Do not claim subjective listening if it was not performed.
2. Verify the mapping with fake events: no start-click success, no polling duplicates, no replay after reconnect, no accepted-project phrase from an estimated percentage, and no playback after mute/hide/cancel.
3. Verify the shared arbiter with fake audio: no overlaps, priority, TTL, queue bound, late onend protection, volume zero and watchdog cleanup.
4. Deliver sample clips, the local asset folder and manifest, focused tests, integration instructions and any remaining ownership blocker. Distinguish generated, audited, integrated and owner-listened states.
5. Do not restart the monitor, start project cycles, call unrelated providers or publish/deploy as a side effect. Shared integration belongs to the current owner of its exact files; read fresh sources and preserve existing main Chats TTS fixes.
