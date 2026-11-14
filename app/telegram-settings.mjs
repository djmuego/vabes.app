import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const OWNER_USER_PATTERN = /^\d{5,15}$/;
const DEFAULTS = Object.freeze({ chatId: '', daily: '06:00', timeZone: 'Asia/Bangkok', enabled: false, projectMode: 'all', projects: [], language: 'ru', ownerUserId: '', botControlEnabled: false });
const TOKEN_PATTERN = /^\d{5,20}:[A-Za-z0-9_-]{20,200}$/;
const CHAT_PATTERN = /^(?:@[A-Za-z][A-Za-z0-9_]{3,63}|-?\d{5,24})$/;
const RETRY_DELAYS = [60_000, 5 * 60_000, 30 * 60_000];
const MAX_ATTEMPTS = RETRY_DELAYS.length + 1;
const MESSAGES = {
  ru: {
    saved: 'Настройки Telegram сохранены.', verified: 'Бот и право публикации в канале проверены. Сообщение не отправлялось.',
    'invalid-settings': 'Проверь формат настроек.', 'invalid-token': 'Проверь формат токена BotFather.',
    'invalid-chat': 'Укажи @имя_канала или числовой ID канала.', 'invalid-time': 'Время должно быть в формате ЧЧ:ММ, от 00:00 до 23:59.',
    'invalid-timezone': 'Укажи действительный часовой пояс IANA.', 'invalid-projects': 'Выбери хотя бы один существующий проект.', 'invalid-owner-user': 'Укажи числовой ID личного чата с ботом (5–15 цифр).',
    'invalid-language': 'Поддерживаются русский и английский языки отчёта.', 'invalid-report-range': 'Укажи обе даты ГГГГ-ММ-ДД по порядку. Максимальный период - 366 дней включительно.', 'verification-required': 'Сначала сохрани настройки и проверь подключение.',
    'not-configured': 'Сохрани токен бота и канал.', 'auth-failed': 'Telegram отклонил токен. Проверь его в BotFather.',
    'chat-not-found': 'Канал не найден или бот не имеет к нему доступа.', 'not-channel': 'Для ежедневного отчёта нужен Telegram-канал.',
    'bot-not-admin': 'Добавь бота администратором канала.', 'posting-forbidden': 'Разреши боту публиковать сообщения в канале.',
    'telegram-rate-limit': 'Telegram временно ограничил запросы. Повтор будет отложен.', 'telegram-unavailable': 'Telegram временно недоступен.',
    'network-error': 'Не удалось соединиться с Telegram.', timeout: 'Telegram не ответил вовремя.',
    'settings-read-error': 'Не удалось прочитать локальные настройки Telegram.', 'settings-write-error': 'Не удалось сохранить локальные настройки Telegram.',
    'report-error': 'Не удалось сформировать PDF-отчёт.', 'report-too-large': 'PDF слишком большой для отправки. Сократи период или выбери меньше проектов.',
  },
  en: {
    saved: 'Telegram settings saved.', verified: 'The bot and channel posting permission are verified. No message was sent.',
    'invalid-settings': 'Check the settings format.', 'invalid-token': 'Check the BotFather token format.',
    'invalid-chat': 'Enter a channel @username or numeric channel ID.', 'invalid-time': 'Use HH:MM from 00:00 to 23:59.',
    'invalid-timezone': 'Enter a valid IANA time zone.', 'invalid-projects': 'Select at least one existing project.', 'invalid-owner-user': 'Enter your private chat numeric user ID (5–15 digits).',
    'invalid-language': 'Reports support Russian and English.', 'invalid-report-range': 'Enter both dates as YYYY-MM-DD in order. The maximum inclusive period is 366 days.', 'verification-required': 'Save the settings and verify the connection first.',
    'not-configured': 'Save your bot token and channel.', 'auth-failed': 'Telegram rejected the token. Check it with BotFather.',
    'chat-not-found': 'The channel was not found or the bot cannot access it.', 'not-channel': 'Daily reports require a Telegram channel.',
    'bot-not-admin': 'Add the bot as a channel administrator.', 'posting-forbidden': 'Allow the bot to post in the channel.',
    'telegram-rate-limit': 'Telegram temporarily limited requests. A retry will be delayed.', 'telegram-unavailable': 'Telegram is temporarily unavailable.',
    'network-error': 'Could not connect to Telegram.', timeout: 'Telegram did not respond in time.',
    'settings-read-error': 'Could not read local Telegram settings.', 'settings-write-error': 'Could not save local Telegram settings.',
    'report-error': 'Could not build the PDF report.', 'report-too-large': 'The PDF is too large to send. Choose a shorter period or fewer projects.',
  },
};

export class TelegramSettingsError extends Error {
  constructor(code, language = 'ru', retryAfterMs = 0) {
    super((MESSAGES[language] || MESSAGES.ru)[code] || MESSAGES.ru['telegram-unavailable']);
    this.code = code;
    this.retryAfterMs = retryAfterMs;
  }
}

export function zonedParts(instant, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(instant));
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute) };
}

export function previousCalendarDay(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

const secretSafe = value => String(value || '').replace(/\b\d{5,20}:[A-Za-z0-9_-]{20,}\b|\bsk-[A-Za-z0-9_-]{20,}\b|\bgh[pousr]_[A-Za-z0-9]{30,}\b/g, '[SECRET]').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, 3900);
const iso = value => value && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
const fingerprint = c => crypto.createHash('sha256').update(`${c.token}\0${c.chatId}`).digest('hex');
const deliveryVersion = c => JSON.stringify([fingerprint(c), c.enabled, c.daily, c.timeZone, c.projectMode, [...c.projects].sort(), c.language]);
const message = (key, lang) => (MESSAGES[lang] || MESSAGES.ru)[key] || MESSAGES.ru['telegram-unavailable'];

export function buildDailyTelegramReport({ day, timeZone, projects, events, language = 'ru' }) {
  const en = language === 'en';
  const wanted = new Set(projects.map(p => p.key));
  const selected = events.filter(e => wanted.has(e.key) && Number.isFinite(Number(e.t)) && zonedParts(Number(e.t), timeZone).day === day);
  const count = (rows, types) => rows.filter(e => types.includes(e.type)).length;
  const lines = [en ? `Vabes · Daily report · ${day}` : `Vabes · Ежедневный отчёт · ${day}`, `${timeZone} · ${en ? 'previous calendar day' : 'предыдущий календарный день'}`, ''];
  const total = en ? `Total: ${selected.length} events, ${count(selected, ['RELEASE'])} releases, ${count(selected, ['BLOCKED'])} blocks.` : `Итого: ${selected.length} событий, ${count(selected, ['RELEASE'])} выпусков, ${count(selected, ['BLOCKED'])} блоков.`;
  let omitted = 0;
  for (const project of projects) {
    const rows = selected.filter(e => e.key === project.key);
    const name = secretSafe(project.name || project.key).replace(/\s+/g, ' ').slice(0, 70);
    const line = en ? `${name}: releases ${count(rows, ['RELEASE'])} · reviews ${count(rows, ['REVIEW'])} · code ${count(rows, ['IMPLEMENT', 'FIX', 'REBASE'])} · blocks ${count(rows, ['BLOCKED'])}` : `${name}: выпусков ${count(rows, ['RELEASE'])} · ревью ${count(rows, ['REVIEW'])} · кода ${count(rows, ['IMPLEMENT', 'FIX', 'REBASE'])} · блоков ${count(rows, ['BLOCKED'])}`;
    if ((lines.join('\n').length + line.length + total.length + 120) > 3850) { omitted++; continue; }
    lines.push(line);
  }
  if (omitted) lines.push(en ? `Another ${omitted} projects are included in the total.` : `Ещё ${omitted} проектов учтены в общем итоге.`);
  lines.push('', total);
  if (!selected.length) lines.push(en ? 'No recorded events for this period.' : 'За этот период нет записанных событий.');
  return secretSafe(lines.join('\n'));
}

export function createTelegramSettings({ file, stateFile, getProjects, getEvents, getPdfReport, fetchImpl = globalThis.fetch, now = () => Date.now(), log = () => {} }) {
  let dailyBusy = false;
  const successfulInProcess = new Set();
  const read = (filename) => {
    try { return JSON.parse(fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, '')); }
    catch (e) { if (e.code === 'ENOENT') return {}; throw new TelegramSettingsError('settings-read-error'); }
  };
  const write = (filename, data) => {
    const temp = `${filename}.${process.pid}.${crypto.randomBytes(5).toString('hex')}.tmp`;
    try {
      fs.mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
      fs.writeFileSync(temp, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(temp, filename);
    } catch { try { fs.unlinkSync(temp); } catch {} throw new TelegramSettingsError('settings-write-error'); }
  };
  const projectList = () => {
    const found = new Map();
    for (const p of getProjects()) if (p && typeof p.key === 'string' && p.key && !found.has(p.key)) found.set(p.key, { key: p.key, name: secretSafe(p.name || p.key).slice(0, 120) });
    return [...found.values()];
  };
  const selectedProjects = c => projectList().filter(p => c.projectMode === 'all' || c.projects.includes(p.key));
  const config = () => {
    const raw = read(file);
    return {
      ...DEFAULTS, ...raw, token: typeof raw.token === 'string' ? raw.token.trim() : '', chatId: typeof raw.chatId === 'string' ? raw.chatId.trim() : '',
      ownerUserId: typeof raw.ownerUserId === 'string' ? raw.ownerUserId.trim() : '',
      botControlEnabled: raw.botControlEnabled === true,
      enabled: raw.enabled === true, projects: Array.isArray(raw.projects) ? raw.projects.filter(p => typeof p === 'string') : [], language: raw.language === 'en' ? 'en' : 'ru',
    };
  };
  const verified = (c, st) => st.verification?.ok === true && st.verification.fingerprint === fingerprint(c);
  const publicStatus = () => {
    try {
      const c = config(), st = read(stateFile), ok = verified(c, st), v = st.verification || {};
      const errorCode = MESSAGES.ru[st.lastErrorCode] ? st.lastErrorCode : st.lastError ? 'telegram-unavailable' : null;
      const verificationError = MESSAGES.ru[v.errorCode] ? v.errorCode : null;
      let timeZone = DEFAULTS.timeZone; try { zonedParts(now(), c.timeZone); timeZone = c.timeZone; } catch {}
      const ownerUserId = OWNER_USER_PATTERN.test(c.ownerUserId) ? c.ownerUserId : '';
      return {
        configured: TOKEN_PATTERN.test(c.token) && CHAT_PATTERN.test(c.chatId), tokenConfigured: !!c.token,
        chatId: CHAT_PATTERN.test(c.chatId) ? c.chatId : '', chat: CHAT_PATTERN.test(c.chatId) ? c.chatId.replace(/^(-?\d{4})\d+(\d{2})$/, '$1…$2') : null,
        daily: /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(c.daily) ? c.daily : DEFAULTS.daily, timeZone, enabled: c.enabled, projectMode: c.projectMode === 'selected' ? 'selected' : 'all', projects: c.projects.filter(k => projectList().some(p => p.key === k)),
        availableProjects: projectList(), language: c.language, reportFormat: 'pdf',
        ownerUserId, botControlEnabled: c.botControlEnabled === true && !!ownerUserId,
        verification: { ok, checkedAt: iso(v.checkedAt), errorCode: ok ? null : verificationError, message: ok ? message('verified', c.language) : verificationError ? message(verificationError, c.language) : message('verification-required', c.language), botUsername: ok ? secretSafe(v.botUsername).slice(0, 64) : null, chatTitle: ok ? secretSafe(v.chatTitle).slice(0, 120) : null },
        lastSent: iso(st.lastSent), lastError: errorCode ? message(errorCode, c.language) : null, lastErrorCode: errorCode,
        nextAttemptAt: iso(st.schedule?.nextAttemptAt), lastReportDay: /^\d{4}-\d{2}-\d{2}$/.test(st.lastReportDay || '') ? st.lastReportDay : null,
      };
    } catch (e) {
      return { ...DEFAULTS, configured: false, tokenConfigured: false, chat: null, availableProjects: projectList(), reportFormat: 'pdf', verification: { ok: false, checkedAt: null, errorCode: 'settings-read-error', message: message('settings-read-error', 'ru'), botUsername: null, chatTitle: null }, lastSent: null, lastError: message('settings-read-error', 'ru'), lastErrorCode: 'settings-read-error', nextAttemptAt: null, lastReportDay: null };
    }
  };
  const result = (key = 'saved') => { const telegram = publicStatus(); return { ok: true, telegram, message: message(key, telegram.language) }; };
  const failure = e => { const telegram = publicStatus(), errorCode = MESSAGES.ru[e?.code] ? e.code : 'telegram-unavailable'; return { ok: false, errorCode, message: message(errorCode, telegram.language), telegram }; };
  const validate = c => {
    const fail = code => { throw new TelegramSettingsError(code, c.language); };
    if (c.chatId && !CHAT_PATTERN.test(c.chatId)) fail('invalid-chat');
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(c.daily)) fail('invalid-time');
    try { zonedParts(now(), c.timeZone); } catch { fail('invalid-timezone'); }
    if (!['ru', 'en'].includes(c.language)) fail('invalid-language');
    if (!['all', 'selected'].includes(c.projectMode)) fail('invalid-projects');
    const keys = new Set(projectList().map(p => p.key));
    if (!Array.isArray(c.projects) || c.projects.some(k => typeof k !== 'string' || !keys.has(k)) || (c.projectMode === 'selected' && !c.projects.length)) fail('invalid-projects');
    if (c.ownerUserId && !OWNER_USER_PATTERN.test(c.ownerUserId)) fail('invalid-owner-user');
    if (c.botControlEnabled && (!OWNER_USER_PATTERN.test(c.ownerUserId) || !TOKEN_PATTERN.test(c.token))) fail('not-configured');
    if (c.botControlEnabled && !verified(c, read(stateFile))) fail('verification-required');
  };
  const configure = input => {
    try {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TelegramSettingsError('invalid-settings');
      const c = config(), next = { ...c };
      for (const key of ['chatId', 'daily', 'timeZone', 'language', 'ownerUserId']) if (Object.hasOwn(input, key)) { if (typeof input[key] !== 'string') throw new TelegramSettingsError('invalid-settings'); next[key] = input[key].trim(); }
      if (Object.hasOwn(input, 'enabled')) { if (typeof input.enabled !== 'boolean') throw new TelegramSettingsError('invalid-settings'); next.enabled = input.enabled; }
      if (Object.hasOwn(input, 'botControlEnabled')) { if (typeof input.botControlEnabled !== 'boolean') throw new TelegramSettingsError('invalid-settings'); next.botControlEnabled = input.botControlEnabled; }
      if (Object.hasOwn(input, 'projectMode')) next.projectMode = input.projectMode;
      if (Object.hasOwn(input, 'projects')) next.projects = input.projects;
      if (Object.hasOwn(input, 'token')) {
        if (typeof input.token !== 'string') throw new TelegramSettingsError('invalid-token');
        if (input.token.trim()) { if (!TOKEN_PATTERN.test(input.token.trim())) throw new TelegramSettingsError('invalid-token'); next.token = input.token.trim(); }
      }
      if (next.projectMode === 'all') next.projects = [];
      validate(next);
      next.projects = [...new Set(next.projects)];
      const st = read(stateFile), changedCredentials = fingerprint(next) !== fingerprint(c);
      if (next.enabled && (!TOKEN_PATTERN.test(next.token) || !CHAT_PATTERN.test(next.chatId))) throw new TelegramSettingsError('not-configured');
      if (next.enabled && (changedCredentials || !verified(next, st))) throw new TelegramSettingsError('verification-required');
      if (changedCredentials) { st.verification = { ok: false }; next.enabled = false; }
      write(file, next);
      if (changedCredentials) write(stateFile, st);
      return result();
    } catch (e) { return failure(e); }
  };
  const request = async (c, method, payload = {}, multipart = false) => {
    let response;
    try {
      response = await fetchImpl(`https://api.telegram.org/bot${c.token}/${method}`, { method: 'POST', ...(multipart ? {} : { headers: { 'content-type': 'application/json' } }), body: multipart ? payload : JSON.stringify(payload), signal: AbortSignal.timeout(multipart ? 60_000 : 15_000) });
    } catch (e) { throw new TelegramSettingsError(['AbortError', 'TimeoutError'].includes(e?.name) ? 'timeout' : 'network-error', c.language); }
    let body;
    try { body = await response.json(); } catch { throw new TelegramSettingsError('telegram-unavailable', c.language); }
    if (!body || typeof body !== 'object') throw new TelegramSettingsError('telegram-unavailable', c.language);
    if (!response.ok || body.ok !== true) {
      const code = Number(body.error_code || response.status);
      const error = code === 401 ? 'auth-failed' : code === 429 ? 'telegram-rate-limit' : code === 403 ? 'posting-forbidden' : code === 400 && /chat not found/i.test(String(body.description || '')) ? 'chat-not-found' : 'telegram-unavailable';
      const retryAfterMs = code === 429 ? Math.min(3_600_000, Math.max(0, Number(body.parameters?.retry_after) || 0) * 1000) : 0;
      throw new TelegramSettingsError(error, c.language, retryAfterMs);
    }
    return body.result;
  };
  const verify = async () => {
    let c;
    try {
      c = config();
      if (!TOKEN_PATTERN.test(c.token) || !CHAT_PATTERN.test(c.chatId)) throw new TelegramSettingsError('not-configured', c.language);
      const bot = await request(c, 'getMe');
      if (!bot?.is_bot || !Number.isSafeInteger(bot.id)) throw new TelegramSettingsError('auth-failed', c.language);
      const chat = await request(c, 'getChat', { chat_id: c.chatId });
      if (chat?.type !== 'channel') throw new TelegramSettingsError('not-channel', c.language);
      const member = await request(c, 'getChatMember', { chat_id: chat.id, user_id: bot.id });
      if (!['creator', 'administrator'].includes(member?.status)) throw new TelegramSettingsError('bot-not-admin', c.language);
      if (member.status === 'administrator' && member.can_post_messages !== true) throw new TelegramSettingsError('posting-forbidden', c.language);
      if (fingerprint(config()) !== fingerprint(c)) throw new TelegramSettingsError('verification-required', c.language);
      const st = read(stateFile);
      st.verification = { ok: true, fingerprint: fingerprint(c), checkedAt: new Date(now()).toISOString(), botUsername: secretSafe(bot.username).slice(0, 64), chatTitle: secretSafe(chat.title).slice(0, 120), chatId: chat.id };
      st.lastError = null; st.lastErrorCode = null;
      write(stateFile, st);
      return result('verified');
    } catch (e) {
      try {
        if (c && fingerprint(config()) === fingerprint(c)) {
          const st = read(stateFile);
          st.verification = { ok: false, fingerprint: fingerprint(c), checkedAt: new Date(now()).toISOString(), errorCode: MESSAGES.ru[e.code] ? e.code : 'telegram-unavailable' };
          write(stateFile, st);
        }
      } catch {}
      return failure(e);
    }
  };
  const recordError = e => {
    try { const st = read(stateFile); st.lastErrorCode = MESSAGES.ru[e.code] ? e.code : 'telegram-unavailable'; st.lastError = null; write(stateFile, st); } catch {}
  };
  const send = async (text, { html = false, capturedConfig = null, recordDelivery = true } = {}) => {
    const c = capturedConfig || config();
    if (!TOKEN_PATTERN.test(c.token) || !CHAT_PATTERN.test(c.chatId)) throw new TelegramSettingsError('not-configured', c.language);
    try {
      await request(c, 'sendMessage', { chat_id: c.chatId, text: secretSafe(text), ...(html ? { parse_mode: 'HTML' } : {}), disable_web_page_preview: true });
      if (recordDelivery) { const st = read(stateFile); st.lastSent = new Date(now()).toISOString(); st.lastError = null; st.lastErrorCode = null; write(stateFile, st); }
      return true;
    } catch (e) { recordError(e); throw e; }
  };
  const makePdf = async options => {
    try {
      if (typeof getPdfReport !== 'function') throw new Error('PDF renderer is unavailable');
      const pdf = await getPdfReport(options);
      if (!pdf || !(pdf.buffer instanceof Uint8Array) || Buffer.from(pdf.buffer).subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('Invalid PDF');
      if (pdf.buffer.length > 49 * 1024 * 1024) throw new TelegramSettingsError('report-too-large', options.language);
      return pdf;
    } catch (e) { if (e instanceof TelegramSettingsError) throw e; throw new TelegramSettingsError(['invalid-report-range', 'invalid-timezone'].includes(e?.code) ? e.code : 'report-error', options.language); }
  };
  const sendDocument = async (pdf, { capturedConfig = null, recordDelivery = true } = {}) => {
    const c = capturedConfig || config();
    if (!TOKEN_PATTERN.test(c.token) || !CHAT_PATTERN.test(c.chatId)) throw new TelegramSettingsError('not-configured', c.language);
    try {
      if (!pdf || !(pdf.buffer instanceof Uint8Array) || Buffer.from(pdf.buffer).subarray(0, 5).toString('ascii') !== '%PDF-') throw new TelegramSettingsError('report-error', c.language);
      if (pdf.buffer.length > 49 * 1024 * 1024) throw new TelegramSettingsError('report-too-large', c.language);
      let filename = String(pdf.filename || 'vabes-report.pdf').replace(/[^a-zA-Z0-9._-]/g, '-').replace(/\.{2,}/g, '_').replace(/^\.+/, '').slice(0, 110);
      if (!filename.toLowerCase().endsWith('.pdf')) filename += '.pdf';
      const form = new FormData();
      form.set('chat_id', c.chatId); form.set('document', new Blob([pdf.buffer], { type: 'application/pdf' }), filename);
      form.set('caption', secretSafe(pdf.caption || 'Vabes PDF').slice(0, 900));
      await request(c, 'sendDocument', form, true);
      if (recordDelivery) { const st = read(stateFile); st.lastSent = new Date(now()).toISOString(); st.lastError = null; st.lastErrorCode = null; write(stateFile, st); }
      return true;
    } catch (e) { recordError(e); throw e; }
  };
  const sendReport = async (options = {}) => {
    const c = config();
    if (!TOKEN_PATTERN.test(c.token) || !CHAT_PATTERN.test(c.chatId)) throw new TelegramSettingsError('not-configured', c.language);
    try {
      const days = Math.max(1, Math.min(90, Math.round(Number(options.days) || 1)));
      const selected = selectedProjects(c);
      if (!selected.length) throw new TelegramSettingsError('invalid-projects', c.language);
      const projectOpt = options.project;
      if (projectOpt && projectOpt !== 'all' && !selected.some(p => p.key === projectOpt)) throw new TelegramSettingsError('invalid-projects', c.language);
      const pdfProjects = projectOpt && projectOpt !== 'all' ? selected.filter(p => p.key === projectOpt) : selected;
      if (!pdfProjects.length) throw new TelegramSettingsError('invalid-projects', c.language);
      const allowedKeys = new Set(pdfProjects.map(p => p.key));
      let events = await getEvents({ days, project: options.project, day: options.day, from: options.from, to: options.to, timeZone: options.timeZone || c.timeZone });
      if (Array.isArray(events)) events = events.filter(e => allowedKeys.has(e.key));
      const pdf = await makePdf({ events, projects: pdfProjects, days, project: options.project || 'all', day: options.day || null, from: options.from, to: options.to, timeZone: options.timeZone || c.timeZone, language: options.language === 'en' ? 'en' : options.language === 'ru' ? 'ru' : c.language, includeOwner: !options.compact, compact: options.compact === true, now: now() });
      if (fingerprint(config()) !== fingerprint(c)) throw new TelegramSettingsError('verification-required', c.language);
      return await sendDocument(pdf, { capturedConfig: c });
    } catch (e) { const safe = e instanceof TelegramSettingsError ? e : new TelegramSettingsError(['invalid-report-range', 'invalid-timezone'].includes(e?.code) ? e.code : 'report-error', c.language); recordError(safe); throw safe; }
  };
  const tick = async () => {
    if (dailyBusy) return { skipped: 'busy' };
    dailyBusy = true;
    try {
      const c = config(), st = read(stateFile);
      if (!c.enabled || !verified(c, st)) return { skipped: 'disabled-or-unverified' };
      validate(c);
      const local = zonedParts(now(), c.timeZone), [hh, mm] = c.daily.split(':').map(Number);
      if (local.hour * 60 + local.minute < hh * 60 + mm) return { skipped: 'before-schedule' };
      const day = previousCalendarDay(local.day), reportKey = `${day}|${st.verification.chatId || c.chatId}`;
      if (successfulInProcess.has(reportKey) || st.sentReports?.[reportKey]) return { skipped: 'already-sent' };
      const schedule = st.schedule?.reportKey === reportKey ? st.schedule : { reportKey, attempts: 0, nextAttemptAt: null };
      if (schedule.attempts >= MAX_ATTEMPTS) return { skipped: 'attempt-limit' };
      if (Date.parse(schedule.nextAttemptAt || '') > now()) return { skipped: 'backoff' };
      const projects = selectedProjects(c);
      if (!projects.length) throw new TelegramSettingsError('invalid-projects', c.language);
      schedule.attempts++; schedule.nextAttemptAt = null; st.schedule = schedule;
      write(stateFile, st);
      try {
        let events;
        try { events = await getEvents({ days: 3 }); if (!Array.isArray(events)) throw new Error(); } catch { throw new TelegramSettingsError('report-error', c.language); }
        const pdf = await makePdf({ day, timeZone: c.timeZone, projects, events, language: c.language, includeOwner: false, now: now() });
        const current = config(), beforeDelivery = read(stateFile);
        if (!current.enabled || !verified(current, beforeDelivery) || deliveryVersion(current) !== deliveryVersion(c)) {
          if (beforeDelivery.schedule?.reportKey === reportKey) {
            beforeDelivery.schedule = { ...schedule, attempts: Math.max(0, schedule.attempts - 1), nextAttemptAt: null };
            write(stateFile, beforeDelivery);
          }
          return { skipped: 'settings-changed' };
        }
        await sendDocument(pdf, { capturedConfig: c, recordDelivery: false });
        successfulInProcess.add(reportKey);
        const success = read(stateFile);
        success.lastSent = new Date(now()).toISOString(); success.lastError = null; success.lastErrorCode = null;
        success.sentReports = { ...success.sentReports, [reportKey]: new Date(now()).toISOString() };
        success.sentReports = Object.fromEntries(Object.entries(success.sentReports).sort((a, b) => b[1].localeCompare(a[1])).slice(0, 90));
        success.lastReportDay = day; success.dailyDone = local.day; success.schedule = { ...schedule, nextAttemptAt: null };
        write(stateFile, success);
        log('telegram daily report sent');
        return { sent: true, day };
      } catch (e) {
        if (successfulInProcess.has(reportKey)) { log('telegram daily error: settings-write-error'); return { sent: true, day, persistenceError: 'settings-write-error' }; }
        const failed = read(stateFile);
        schedule.nextAttemptAt = schedule.attempts < MAX_ATTEMPTS ? new Date(now() + Math.max(RETRY_DELAYS[schedule.attempts - 1], e.retryAfterMs || 0)).toISOString() : null;
        failed.schedule = schedule; failed.lastErrorCode = MESSAGES.ru[e.code] ? e.code : 'telegram-unavailable'; failed.lastError = null;
        if (['auth-failed', 'posting-forbidden', 'chat-not-found'].includes(e.code)) failed.verification = { ...failed.verification, ok: false, errorCode: e.code };
        write(stateFile, failed);
        log(`telegram daily error: ${failed.lastErrorCode}`);
        return { sent: false, errorCode: failed.lastErrorCode };
      }
    } catch (e) { recordError(e); log(`telegram daily error: ${MESSAGES.ru[e.code] ? e.code : 'telegram-unavailable'}`); return { sent: false, errorCode: e.code || 'telegram-unavailable' }; }
    finally { dailyBusy = false; }
  };
  const runtimeConfig = () => {
    const c = config();
    return {
      token: TOKEN_PATTERN.test(c.token) ? c.token : '',
      ownerUserId: OWNER_USER_PATTERN.test(c.ownerUserId) ? c.ownerUserId : '',
      botControlEnabled: c.botControlEnabled === true,
      verified: verified(c, read(stateFile)),
    };
  };
  return { publicStatus, configure, verify, tick, send, sendDocument, sendReport, runtimeConfig };
}
