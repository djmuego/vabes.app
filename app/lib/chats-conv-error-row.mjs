/** Failure row for conversation jobs (AUD-08 scope 6). */

function tr(language, ru, en) {
  return language === 'en' ? en : ru;
}

/**
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 */
export function renderConvFailureRowHTML(esc, language, { cause, retryAt, jobId, conversationId }) {
  const title = tr(language, 'Не удалось получить ответ', 'Could not get a reply');
  const retryLabel = tr(language, 'Повторить', 'Retry');
  const providerLabel = tr(language, 'Сменить провайдера', 'Change provider');
  const reset =
    retryAt && Number.isFinite(Number(retryAt))
      ? `<p class="mut">${esc(tr(language, 'Сброс лимита:', 'Limit resets:'))} ${esc(new Date(Number(retryAt)).toLocaleString(language === 'en' ? 'en-US' : 'ru-RU'))}</p>`
      : '';
  return `<div class="ppl-planning-msg-row ppl-planning-msg-row--system ppl-planning-conv-error" data-conv-error="1" data-conv-job-id="${esc(String(jobId || ''))}" data-conv-id="${esc(String(conversationId || ''))}">
  <div class="ppl-planning-msg ppl-planning-msg--system">
    <span class="ppl-planning-msg-label">${esc(title)}</span>
    <p>${esc(String(cause || tr(language, 'Сбой задания.', 'Job failed.')))}</p>
    ${reset}
    <div class="ppl-planning-conv-error-actions">
      <button type="button" class="btn btn--ghost" data-conv-act="retry">${esc(retryLabel)}</button>
      <button type="button" class="btn btn--ghost" data-conv-act="provider">${esc(providerLabel)}</button>
    </div>
  </div>
</div>`;
}