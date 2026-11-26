/**
 * Planning page /api/owl transport (AUD-01 item 10). Embedded into index via tools/build-planning-owl-request.mjs.
 */
import {
  checkOwlBodyBeforeSend,
  parseOwlHttpResponse,
} from './owl-api-transport.mjs';

/**
 * @param {Record<string, unknown>} body
 * @param {'ru'|'en'} lang
 */
export function buildPlanningOwlChatPack(body, lang = 'ru') {
  const L = lang === 'en' ? 'en' : 'ru';
  return { lang: L, context: 'planning', ...body };
}

/**
 * Attach journal source fields for planning chat calls (OWNER-CMD-1 voice origin).
 * @param {Record<string, unknown>|null|undefined} body
 * @param {(body: Record<string, unknown>) => unknown} [resolveVoiceTurn]
 */
export function applyPlanningOwlChatCallOrigin(body, resolveVoiceTurn) {
  if (!body || body.op !== 'chat') return body;
  if ('via' in body && body.via != null) return body;
  const voiceTurn = typeof resolveVoiceTurn === 'function' ? resolveVoiceTurn(body) : null;
  return {
    ...body,
    via: voiceTurn ? 'voice' : 'chat',
    voice: !!voiceTurn,
  };
}

/**
 * Read-only: reuse an existing voice ticket for /api/owl origin, never mint a new one.
 * @param {Record<string, unknown>} body
 * @param {{
 *   voiceRequestCall?: unknown,
 *   CHATS_VOICE_CALL?: unknown,
 *   CHATS_VOICE_TURN?: { chat?: string } | null,
 *   chatsVoiceChatIdentity?: (key: unknown, threadId: unknown) => string | null,
 * }} runtime
 */
export function peekPlanningVoiceTurn(body, runtime) {
  if (!body || body.op !== 'chat') return null;
  const key = body.project;
  const threadId = body.thread;
  if (!runtime?.voiceRequestCall || runtime.voiceRequestCall !== runtime.CHATS_VOICE_CALL) return null;
  const ticket = runtime.CHATS_VOICE_TURN;
  if (!ticket) return null;
  const chat = runtime.chatsVoiceChatIdentity?.(key, threadId);
  if (!chat || ticket.chat !== chat) return null;
  return ticket;
}

/**
 * @param {{
 *   pack: Record<string, unknown>,
 *   token: string,
 *   fetchFn?: typeof fetch,
 *   owlChatRequest?: (pack: object, opts: { timeout: number }) => Promise<object>,
 * }} input
 */
export async function requestPlanningOwlChatHttp(input) {
  const pack = input.pack;
  const lang = pack.lang === 'en' ? 'en' : 'ru';
  const timeoutMs =
    pack.context === 'planning' || pack.context === 'meta-architect' ? 270_000 : 40_000;
  const gate = checkOwlBodyBeforeSend(pack, lang);
  if (!gate.ok) {
    return { ok: false, error: gate.error, message: gate.message, bytes: gate.bytes, limitBytes: gate.limitBytes };
  }
  const owlChatRequest = input.owlChatRequest;
  if (typeof owlChatRequest === 'function') {
    try {
      return await owlChatRequest(pack, { timeout: timeoutMs });
    } catch (e) {
      const name = e && typeof e === 'object' && 'name' in e ? String(e.name) : '';
      if (name === 'AbortError') {
        return {
          ok: false,
          message: lang === 'en'
            ? 'The architect timed out. Try again.'
            : 'Архитектор не ответил вовремя. Повтори отправку.',
        };
      }
      return {
        ok: false,
        message: lang === 'en' ? 'No connection to the board.' : 'Нет связи с табло.',
      };
    }
  }
  const fetchFn = input.fetchFn || globalThis.fetch;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetchFn('/api/owl', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-loops-token': String(input.token || '') },
      body: JSON.stringify(pack),
      signal: ctl.signal,
      cache: 'no-store',
    });
    return await parseOwlHttpResponse(r, lang);
  } catch (e) {
    const name = e && typeof e === 'object' && 'name' in e ? String(e.name) : '';
    if (name === 'AbortError') {
      return {
        ok: false,
        message: lang === 'en'
          ? 'The architect timed out. Try again.'
          : 'Архитектор не ответил вовремя. Повтори отправку.',
      };
    }
    return { ok: false, message: lang === 'en' ? 'No connection to the board.' : 'Нет связи с табло.' };
  } finally {
    clearTimeout(timer);
  }
}