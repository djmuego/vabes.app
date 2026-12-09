/** Shared chat message footer: time and message actions (planning + owl chat). */

const CHAT_MSG_ICONS = Object.freeze({
  listen: '<svg class="vabes-chat-msg-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l4 4V5L8 9zm11 0a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/></svg>',
  copy: '<svg class="vabes-chat-msg-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  more: '<svg class="vabes-chat-msg-ic" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
  up: '<svg class="vabes-chat-msg-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 10v10H5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2h3Zm0 0 5-7c1.2-1.7 3.6-.3 3 1.6L15 9h4a2 2 0 0 1 2 2l-1 7a2 2 0 0 1-2 2H8"/></svg>',
  down: '<svg class="vabes-chat-msg-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 14V4H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h3Zm0 0 5 7c1.2 1.7 3.6.3 3-1.6L15 15h4a2 2 0 0 0 2-2l-1-7a2 2 0 0 0-2-2H8"/></svg>',
  forward: '<svg class="vabes-chat-msg-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 4 6 6-6 6v-4h-3c-4 0-7 2-9 6 0-6 3-10 9-10h3z"/></svg>',
  edit: '<svg class="vabes-chat-msg-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l1-5L16 4a2.8 2.8 0 0 1 4 4L9 19z"/></svg>',
});

/** @param {keyof typeof CHAT_MSG_ICONS} act */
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
    ? { listen: 'Listen', copy: 'Copy', more: 'More actions', rating: 'Rate reply', up: 'Helpful', down: 'Not helpful', forward: 'Forward to project architect queue', edit: 'Edit reply', group: 'Message actions' }
    : { listen: 'Слушать', copy: 'Скопировать', more: 'Другие действия', rating: 'Оценить ответ', up: 'Полезно', down: 'Не помогло', forward: 'Переслать в очередь архитектора проекта', edit: 'Редактировать ответ', group: 'Действия с сообщением' };
}

/**
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 * @param {{ msgId: string, at?: number, forwardable?: boolean, editable?: boolean, ratable?: boolean, feedback?: 'up' | 'down' | null }} ctx
 */
export function renderChatMessageToolbarHTML(esc, language, ctx) {
  const labels = chatMessageToolbarLabels(language);
  const msgId = esc(String(ctx.msgId || ''));
  const at = Number(ctx.at) || Date.now();
  const time = esc(formatChatMessageTime(language, at));
  const iso = new Date(at).toISOString();
  const hasMore = !!(ctx.ratable || ctx.forwardable || ctx.editable);
  return `<footer class="vabes-chat-msg-foot">
    <time class="vabes-chat-msg-time" datetime="${iso}">${time}</time>
    <div class="vabes-chat-msg-tools" role="group" aria-label="${esc(labels.group)}">
      <button type="button" class="vabes-chat-msg-btn" data-chat-act="copy" data-chat-msg-id="${msgId}" title="${esc(labels.copy)}" aria-label="${esc(labels.copy)}">${CHAT_MSG_ICONS.copy}</button>
      <button type="button" class="vabes-chat-msg-btn" data-chat-act="listen" data-chat-msg-id="${msgId}" title="${esc(labels.listen)}" aria-label="${esc(labels.listen)}">${CHAT_MSG_ICONS.listen}</button>
      ${hasMore ? `<button type="button" class="vabes-chat-msg-btn" data-chat-act="more" data-chat-msg-id="${msgId}" title="${esc(labels.more)}" aria-label="${esc(labels.more)}" aria-haspopup="dialog" aria-expanded="false">${CHAT_MSG_ICONS.more}</button>
      <div class="vabes-chat-msg-menu" data-chat-more-menu popover="auto" role="dialog" aria-label="${esc(labels.group)}">
        ${ctx.ratable ? `<div class="vabes-chat-msg-rating"><span>${esc(labels.rating)}</span><button type="button" class="vabes-chat-msg-menu-item" data-chat-act="up" data-chat-msg-id="${msgId}" aria-label="${esc(labels.up)}" aria-pressed="${ctx.feedback === 'up'}">${CHAT_MSG_ICONS.up}</button><button type="button" class="vabes-chat-msg-menu-item" data-chat-act="down" data-chat-msg-id="${msgId}" aria-label="${esc(labels.down)}" aria-pressed="${ctx.feedback === 'down'}">${CHAT_MSG_ICONS.down}</button></div>` : ''}
        ${ctx.forwardable ? `<button type="button" class="vabes-chat-msg-menu-row" data-chat-act="forward" data-chat-msg-id="${msgId}">${CHAT_MSG_ICONS.forward}<span>${esc(labels.forward)}</span></button>` : ''}
        ${ctx.editable ? `<button type="button" class="vabes-chat-msg-menu-row" data-chat-act="edit" data-chat-msg-id="${msgId}">${CHAT_MSG_ICONS.edit}<span>${esc(labels.edit)}</span></button>` : ''}
      </div>` : ''}
    </div>
  </footer>`;
}
