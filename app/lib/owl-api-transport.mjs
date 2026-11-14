/** Client-side /api/owl body budgeting and truthful HTTP parsing (AUD-01 item 10). */

export const OWL_API_BODY_LIMIT_BYTES = 512 * 1024;

export function clipPlanningHistoryText(text, maxChars = 4000) {
  if (typeof text !== 'string') return '';
  return text.length > maxChars ? text.slice(0, maxChars) : text;
}

export function clipPlanningHistoryRows(rows, maxChars = 4000) {
  return (Array.isArray(rows) ? rows : []).map(row => {
    if (!row || typeof row !== 'object') return row;
    const next = { ...row };
    if (typeof next.text === 'string') next.text = clipPlanningHistoryText(next.text, maxChars);
    return next;
  });
}

export function estimateUtf8JsonBytes(value) {
  const json = JSON.stringify(value);
  if (typeof Buffer !== 'undefined') return Buffer.byteLength(json, 'utf8');
  return new TextEncoder().encode(json).length;
}

export function owlBodyTooLargeMessage(lang, gotBytes, limitBytes = OWL_API_BODY_LIMIT_BYTES) {
  const en = lang === 'en';
  const gotKb = Math.ceil(gotBytes / 1024);
  const limitKb = limitBytes / 1024;
  return en
    ? `Message too large: ${gotKb} KB of ${limitKb} KB. Shorten the text or compact the session.`
    : `Сообщение слишком большое: ${gotKb} КБ из ${limitKb} КБ. Сократи текст или сожми сессию.`;
}

export function checkOwlBodyBeforeSend(pack, lang = 'ru', limitBytes = OWL_API_BODY_LIMIT_BYTES) {
  const bytes = estimateUtf8JsonBytes(pack);
  if (bytes <= limitBytes) return { ok: true, bytes };
  return {
    ok: false,
    error: 'too-large',
    bytes,
    limitBytes,
    message: owlBodyTooLargeMessage(lang, bytes, limitBytes),
  };
}

/** Parse fetch Response; reserve «no board connection» for callers on network throw only. */
export async function parseOwlHttpResponse(response, lang = 'ru') {
  const status = response.status;
  const ct = String(response.headers?.get?.('content-type') || '').toLowerCase();
  let data = null;
  if (ct.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    try {
      const text = await response.text();
      if (text) data = { ok: false, message: text.slice(0, 500) };
    } catch {}
  }
  if (!response.ok) {
    if (status === 413 || data?.error === 'too-large') {
      const got = Number(data?.gotBytes) || 0;
      const limit = Number(data?.limitBytes) || OWL_API_BODY_LIMIT_BYTES;
      return {
        ok: false,
        error: 'too-large',
        status,
        message: data?.message || owlBodyTooLargeMessage(lang, got || limit + 1, limit),
      };
    }
    const reason = data?.message || data?.error || response.statusText || String(status);
    return { ok: false, status, message: `HTTP ${status}: ${reason}` };
  }
  if (data && typeof data === 'object') return data;
  return { ok: false, status, message: `HTTP ${status}` };
}