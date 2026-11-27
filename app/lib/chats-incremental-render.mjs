/** Paging and scroll helpers for incremental chat transcript rendering (AUD-08 scope 2). */

export const CHATS_CONV_VISIBLE_LIMIT = 50;

/**
 * @param {object[]} messages newest-last ordering
 */
export function tailMessageWindow(messages, limit = CHATS_CONV_VISIBLE_LIMIT) {
  const rows = Array.isArray(messages) ? messages : [];
  if (rows.length <= limit) return { visible: rows.slice(), hiddenCount: 0, hasOlder: false };
  const start = rows.length - limit;
  return { visible: rows.slice(start), hiddenCount: start, hasOlder: true };
}

/**
 * @param {object[]} older chronological chunk prepended before `visible`
 */
export function prependOlderMessages(visible, older) {
  const head = Array.isArray(older) ? older : [];
  const tail = Array.isArray(visible) ? visible : [];
  return head.concat(tail);
}

/** @param {Element | null | undefined} host */
export function captureScrollAnchor(host) {
  if (!host) return null;
  return { scrollTop: host.scrollTop, scrollHeight: host.scrollHeight };
}

/** @param {Element | null | undefined} host */
export function restoreScrollAfterPrepend(host, anchor) {
  if (!host || !anchor) return;
  const delta = host.scrollHeight - anchor.scrollHeight;
  host.scrollTop = anchor.scrollTop + delta;
}

export function shouldStickToBottom(host, threshold = 64) {
  if (!host) return true;
  return host.scrollHeight - host.scrollTop - host.clientHeight < threshold;
}

export function messageRowId(msg) {
  return String(msg?.id || '');
}