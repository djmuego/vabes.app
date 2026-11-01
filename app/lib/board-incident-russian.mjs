/** Plain-Russian owner-facing incident lines (no internal codes in primary text). */

export function formatIncidentAlertRu(input = {}) {
  const minutes = Math.max(1, Math.round((input.ageMs || 0) / 60000));
  const task = input.task || 'задача';
  if (input.kind === 'true-loop') {
    return `Ошибка висит ${minutes} минут: ревью по ${task} ходит по кругу — архитектор смотрит.`;
  }
  if (input.kind === 'guard-false-positive') {
    return `Защита могла ошибиться по ${task}: коммиты меняются, это не зацикливание.`;
  }
  if (input.action === 'human-ceiling') {
    return `Инцидент по ${task} открыт уже ${minutes} минут — нужен человек, остальные задачи продолжаются.`;
  }
  if (input.action === 'park-owner-only') {
    return `По ${task} нужно решение владельца — задача отложена, работа продолжается.`;
  }
  if (input.action === 'handoff-architect') {
    return `Инцидент по ${task}: архитектор подключается в течение нескольких минут.`;
  }
  return `Инцидент по ${task}: ${minutes} мин без ответа.`;
}

export function formatTimeGuessWarningRu(linePreview) {
  const preview = String(linePreview || '').slice(0, 80);
  return `Метка времени в записи «${preview}…» выглядит ненадёжной — SLA по ней не считается.`;
}
