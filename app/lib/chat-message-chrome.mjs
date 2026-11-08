/** Shared chat message footer: time, copy, like, dislike, listen (planning + owl chat). */

const CHAT_MSG_ICONS = Object.freeze({
  copy: '<svg class="vabes-chat-msg-ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>',
  up: '<svg class="vabes-chat-msg-ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v8a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-5h2v5a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-8l-4-4-4 4Z" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linejoin="round"/></svg>',
  down: '<svg class="vabes-chat-msg-ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 13v-8a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v5h-2V5a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v8l4 4 4-4Z" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linejoin="round"/></svg>',
  listen: '<svg class="vabes-chat-msg-ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 8v8l8-4-8-4Z" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linejoin="round"/><rect x="4" y="5" width="2" height="14" rx="1" fill="currentColor"/></svg>',
});

/** @param {'copy' | 'up' | 'down' | 'listen'} act */
export function chatMessageIconHTML(act) {
  return CHAT_MSG_ICONS[act] || '';
}

/**
 * @param {'ru' | 'en'} language
 * @param {number | undefined} at
 */
export function formatChatMessageTime(language, at) {
  const t = Number(at) || Date.now();
  const loc = language === 'en' ? 'en-US' : 'ru-RU';
  return new Date(t).toLocaleString(loc, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** @param {'ru' | 'en'} language */
export function chatMessageToolbarLabels(language) {
  return language === 'en'
    ? { copy: 'Copy', like: 'Like', dislike: 'Dislike', listen: 'Listen', group: 'Message actions' }
    : { copy: 'Копировать', like: 'Нравится', dislike: 'Не нравится', listen: 'Слушать', group: 'Действия с сообщением' };
}

/**
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 * @param {{ msgId: string, at?: number, feedback?: 'up' | 'down' | null }} ctx
 */
export function renderChatMessageToolbarHTML(esc, language, ctx) {
  const labels = chatMessageToolbarLabels(language);
  const msgId = esc(String(ctx.msgId || ''));
  const at = Number(ctx.at) || Date.now();
  const time = esc(formatChatMessageTime(language, at));
  const iso = new Date(at).toISOString();
  const upOn = ctx.feedback === 'up';
  const downOn = ctx.feedback === 'down';
  return `<footer class="vabes-chat-msg-foot">
    <time class="vabes-chat-msg-time" datetime="${iso}">${time}</time>
    <div class="vabes-chat-msg-tools" role="group" aria-label="${esc(labels.group)}">
      <button type="button" class="vabes-chat-msg-btn" data-chat-act="copy" data-chat-msg-id="${msgId}" title="${esc(labels.copy)}" aria-label="${esc(labels.copy)}">${CHAT_MSG_ICONS.copy}</button>
      <button type="button" class="vabes-chat-msg-btn" data-chat-act="up" data-chat-msg-id="${msgId}" aria-pressed="${upOn ? 'true' : 'false'}" title="${esc(labels.like)}" aria-label="${esc(labels.like)}">${CHAT_MSG_ICONS.up}</button>
      <button type="button" class="vabes-chat-msg-btn" data-chat-act="down" data-chat-msg-id="${msgId}" aria-pressed="${downOn ? 'true' : 'false'}" title="${esc(labels.dislike)}" aria-label="${esc(labels.dislike)}">${CHAT_MSG_ICONS.down}</button>
      <button type="button" class="vabes-chat-msg-btn" data-chat-act="listen" data-chat-msg-id="${msgId}" title="${esc(labels.listen)}" aria-label="${esc(labels.listen)}">${CHAT_MSG_ICONS.listen}</button>
    </div>
  </footer>`;
}
