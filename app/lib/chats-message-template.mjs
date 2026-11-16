/** Single chat message row template (AUD-08 scope 2). Shared between chats hub and incremental render. */
import { renderChatMessageToolbarHTML } from './chat-message-chrome.mjs';
import { PLANNING_DEFAULT_HERO_ID } from './planning-compose-options.mjs';
import { renderViaNetworkBadgeHTML } from './planning-agent-networks.mjs';

function tr(language, ru, en) {
  return language === 'en' ? en : ru;
}

/**
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 * @param {object} m
 * @param {number} index
 * @param {{ companion: string, projectKey: string, chatsVsc?: boolean, threadHeroId?: string, activeChannels?: string[], renderMarkdown?: (text: string) => string }} opts
 */
export function renderChatsMessageBlockHTML(esc, language, m, index, opts) {
  const role = m.role === 'assistant' ? 'assistant' : m.role === 'system' ? 'system' : 'user';
  const label =
    role === 'assistant'
      ? opts.companion
      : role === 'system'
        ? tr(language, 'Табло', 'Board')
        : tr(language, 'Вы', 'You');
  const msgId = String(m.id || `p-${index}-${m.at || index}`);
  const warn = m.warning ? `<p class="ppl-planning-warn mut">${esc(String(m.warning))}</p>` : '';
  const fwd = m.forwardedId
    ? `<p class="ppl-planning-fwd mut">${esc(tr(language, 'Поручение архитектору:', 'To the architect:'))} <code>${esc(String(m.forwardedId))}</code></p>`
    : '';
  const activeChannels = Array.isArray(opts.activeChannels) ? opts.activeChannels : [];
  const via =
    role === 'assistant' && (m.viaChannel || m.source)
      ? renderViaNetworkBadgeHTML(esc, language, String(m.viaChannel || m.source))
      : '';
  const multi = activeChannels.length > 1 && role === 'assistant' ? ' ppl-planning-msg--multi-net' : '';
  const toolbar = renderChatMessageToolbarHTML(esc, language, {
    msgId,
    at: m.at,
    feedback: m.feedback === 'up' || m.feedback === 'down' ? m.feedback : null,
    ratable: role === 'assistant',
    editable: role === 'assistant',
    forwardable: role !== 'system',
  });
  const bodyRaw = String(m.bodyHtml || m.text || '');
  const bodyInner =
    role === 'assistant' && typeof opts.renderMarkdown === 'function'
      ? opts.renderMarkdown(bodyRaw)
      : esc(bodyRaw);
  const contentTag = role === 'assistant' && typeof opts.renderMarkdown === 'function' ? 'div' : 'p';
  const bubble = `<div class="ppl-planning-msg ppl-planning-msg--${role}${multi}" data-chat-msg-id="${esc(msgId)}" data-chat-project-key="${esc(opts.projectKey)}"><span class="ppl-planning-msg-label">${esc(label)}${via ? ` ${via}` : ''}</span><${contentTag} class="vabes-chat-msg-body" data-user-content>${bodyInner}</${contentTag}>${warn}${fwd}${toolbar}</div>`;
  if (!opts.chatsVsc) return bubble;
  const rowRole = role === 'user' ? 'user' : role === 'assistant' ? 'assistant' : 'system';
  const userInitial = esc(tr(language, 'Вы', 'You').charAt(0));
  const assistantHero = esc(String(opts.threadHeroId || PLANNING_DEFAULT_HERO_ID));
  const avatar =
    role === 'user'
      ? `<span class="ppl-planning-msg-avatar" aria-hidden="true"><span class="ppl-session-avatar ppl-session-avatar--user">${userInitial}</span></span>`
      : `<span class="ppl-planning-msg-avatar" aria-hidden="true"><span class="ppl-session-avatar" data-hero-id="${assistantHero}"></span></span>`;
  return `<div class="ppl-planning-msg-row ppl-planning-msg-row--${rowRole}" data-chat-msg-row="${rowRole}" data-chat-msg-id="${esc(msgId)}">${avatar}${bubble}</div>`;
}