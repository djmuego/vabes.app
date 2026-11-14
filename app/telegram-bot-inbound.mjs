import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const OWNER_ID_PATTERN = /^\d{5,15}$/;
const TOKEN_PATTERN = /^\d{5,20}:[A-Za-z0-9_-]{20,200}$/;

const HELP_RU = [
  'Vabes · управление с телефона (локально, loopback).',
  '/status — ожидающие решения на табло.',
  '/answer <ключ_проекта> <CMD-ID> <текст> — ответ владельца (как на табло).',
  '/stop <№_цикла> — мягкая остановка после итерации.',
  '/start <№_цикла> — запуск, если нет HOLD.',
  '/ping — проверка связи.',
  'Голосовые сообщения: пока не поддерживаются.',
].join('\n');

const secretSafe = (value) =>
  String(value || '')
    .replace(/\b\d{5,20}:[A-Za-z0-9_-]{20,}\b/g, '[SECRET]')
    .replace(/[\u0000-\u0008\u000b-\u001f]/g, '')
    .slice(0, 3900);

export function parseTelegramBotCommand(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const parts = raw.split(/\s+/);
  const head = parts[0].toLowerCase();
  if (head === '/help' || head === '/start' && parts.length === 1) return { command: 'help' };
  if (head === '/ping') return { command: 'ping' };
  if (head === '/status') return { command: 'status' };
  if (head === '/stop') {
    const lane = Number(parts[1]);
    if (!Number.isInteger(lane) || lane < 1 || lane > 9999) return { command: 'error', code: 'bad-lane' };
    return { command: 'stop', lane };
  }
  if (head === '/start') {
    const lane = Number(parts[1]);
    if (!Number.isInteger(lane) || lane < 1 || lane > 9999) return { command: 'error', code: 'bad-lane' };
    return { command: 'start', lane };
  }
  if (head === '/answer') {
    const key = parts[1];
    const id = parts[2];
    const answerText = parts.slice(3).join(' ').trim();
    if (!key || !id || !answerText) return { command: 'error', code: 'bad-answer' };
    return { command: 'answer', project: key, id, text: answerText.slice(0, 500) };
  }
  return { command: 'unknown' };
}

export function createTelegramBotInbound({
  stateFile,
  getRuntime,
  fetchImpl = globalThis.fetch,
  now = () => Date.now(),
  log = () => {},
  handlers = {},
}) {
  let busy = false;
  const readState = () => {
    try {
      return JSON.parse(fs.readFileSync(stateFile, 'utf8').replace(/^\uFEFF/, ''));
    } catch (e) {
      if (e.code === 'ENOENT') return { offset: 0 };
      return { offset: 0, readError: true };
    }
  };
  const writeState = (data) => {
    const temp = `${stateFile}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    try {
      fs.mkdirSync(path.dirname(stateFile), { recursive: true, mode: 0o700 });
      fs.writeFileSync(temp, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(temp, stateFile);
    } catch {
      try { fs.unlinkSync(temp); } catch {}
    }
  };
  const publicStatus = (runtime) => {
    const st = readState();
    const ownerId = String(runtime?.ownerUserId || '').trim();
    return {
      available: true,
      enabled: runtime?.botControlEnabled === true,
      ownerUserConfigured: OWNER_ID_PATTERN.test(ownerId),
      ownerUserId: OWNER_ID_PATTERN.test(ownerId) ? `${ownerId.slice(0, 2)}…${ownerId.slice(-2)}` : null,
      lastPollAt: st.lastPollAt || null,
      lastCommandAt: st.lastCommandAt || null,
      lastErrorCode: st.lastErrorCode || null,
      commands: ['help', 'status', 'answer', 'stop', 'start', 'ping'],
      voice: { available: false, note: 'Голос в Telegram пока не подключён: нет обработки voice/file в этом выпуске.' },
    };
  };
  const api = async (token, method, payload = {}) => {
    const response = await fetchImpl(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30_000),
    });
    const body = await response.json();
    if (!response.ok || !body?.ok) {
      const code = Number(body?.error_code || response.status);
      throw new Error(code === 409 ? 'webhook-active' : code === 401 ? 'auth-failed' : 'telegram-unavailable');
    }
    return body.result;
  };
  const reply = async (token, chatId, text) => {
    await api(token, 'sendMessage', { chat_id: chatId, text: secretSafe(text), disable_web_page_preview: true });
  };
  const dispatch = async (parsed) => {
    if (parsed.command === 'help') return HELP_RU;
    if (parsed.command === 'ping') return 'ok';
    if (parsed.command === 'status') {
      if (typeof handlers.status !== 'function') return 'статус недоступен';
      return String(await handlers.status());
    }
    if (parsed.command === 'answer') {
      if (typeof handlers.answer !== 'function') return 'ответы недоступны';
      return String(await handlers.answer({ project: parsed.project, id: parsed.id, text: parsed.text }));
    }
    if (parsed.command === 'stop' || parsed.command === 'start') {
      const fn = parsed.command === 'stop' ? handlers.stop : handlers.start;
      if (typeof fn !== 'function') return 'управление циклами недоступно';
      return String(await fn({ lane: parsed.lane }));
    }
    if (parsed.command === 'error') {
      if (parsed.code === 'bad-lane') return 'Укажи номер цикла: /stop 12 или /start 12';
      if (parsed.code === 'bad-answer') return 'Формат: /answer <ключ> <CMD-ID> <текст ответа>';
      return 'Не удалось разобрать команду.';
    }
    return 'Неизвестная команда. Напиши /help';
  };
  const tick = async () => {
    if (busy) return { skipped: 'busy' };
    const runtime = getRuntime();
    if (!runtime?.botControlEnabled) return { skipped: 'disabled' };
    const ownerId = String(runtime.ownerUserId || '').trim();
    const token = String(runtime.token || '').trim();
    if (!TOKEN_PATTERN.test(token) || !OWNER_ID_PATTERN.test(ownerId)) return { skipped: 'not-configured' };
    busy = true;
    const st = readState();
    try {
      st.lastPollAt = new Date(now()).toISOString();
      const updates = await api(token, 'getUpdates', { offset: st.offset || 0, timeout: 20, allowed_updates: ['message'] });
      for (const update of updates) {
        if (update.update_id >= (st.offset || 0)) st.offset = update.update_id + 1;
        const msg = update.message;
        if (!msg || msg.chat?.type !== 'private') continue;
        if (String(msg.from?.id) !== ownerId) continue;
        const text = msg.text || (msg.voice ? '[voice]' : '');
        if (msg.voice) {
          await reply(token, msg.chat.id, 'Голосовые сообщения пока не обрабатываются. Используй текстовые команды из /help');
          continue;
        }
        const parsed = parseTelegramBotCommand(text);
        if (!parsed) continue;
        const out = await dispatch(parsed);
        await reply(token, msg.chat.id, out);
        st.lastCommandAt = new Date(now()).toISOString();
        st.lastErrorCode = null;
        log(`telegram bot command: ${parsed.command}`);
      }
      writeState(st);
      return { ok: true, processed: updates.length };
    } catch (e) {
      st.lastErrorCode = String(e?.message || 'telegram-unavailable').slice(0, 40);
      writeState(st);
      if (st.lastErrorCode === 'webhook-active') log('telegram bot: webhook blocks getUpdates — need deleteWebhook once');
      return { ok: false, error: st.lastErrorCode };
    } finally {
      busy = false;
    }
  };
  const ensurePolling = async () => {
    const runtime = getRuntime();
    const token = String(runtime?.token || '').trim();
    if (!TOKEN_PATTERN.test(token)) return { ok: false, error: 'not-configured' };
    try {
      await api(token, 'deleteWebhook', { drop_pending_updates: false });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e?.message || 'telegram-unavailable') };
    }
  };
  return { publicStatus, tick, ensurePolling };
}
