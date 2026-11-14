const SECRET_RX =
  /\b\d{8,10}:[A-Za-z0-9_-]{30,}\b|\bsk-[A-Za-z0-9_-]{20,}\b|\bsk_[A-Za-z0-9]{30,}\b|\bAIza[0-9A-Za-z_-]{30,}\b|\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bAKIA[0-9A-Z]{16}\b|\bxox[baprs]-[A-Za-z0-9-]{20,}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----/g;

export function maskArchitectCliSecrets(text) {
  SECRET_RX.lastIndex = 0;
  return String(text ?? '').replace(SECRET_RX, '[SECRET]');
}

const DETAIL_MAX = 300;
const DIAG_LINE_RX = /^\s*(ERROR\b|error:|Error:|fatal\b|warning\b)/i;

function capDetail(text) {
  const s = String(text || '');
  return s.length <= DETAIL_MAX ? s : s.slice(-DETAIL_MAX);
}

function extractCliFailureDetail(stderr, stdout, spawnError) {
  const lines = [stderr, stdout].filter(Boolean).join('\n').split(/\r?\n/);
  const diagnostic = lines.filter((line) => line.trim() && DIAG_LINE_RX.test(line));
  let raw = '';
  if (diagnostic.length) raw = diagnostic.join('\n');
  else {
    const nonEmpty = lines.filter((line) => line.trim());
    raw = nonEmpty.length ? nonEmpty[nonEmpty.length - 1] : String(spawnError?.message || '');
  }
  return capDetail(maskArchitectCliSecrets(raw));
}

const LIMIT_RX = /usage limit|rate limit|quota|try again at/i;
const AUTH_RX = /not logged in|login required|unauthorized/i;

/** @param {string} text */
export function parseArchitectLimitRetryAt(text) {
  const m = String(text || '').match(/try again at\s+(.+?)(?:\.(?:\s|$)|$)/i);
  if (!m) return null;
  const normalized = m[1].trim().replace(/(\d+)(st|nd|rd|th)/gi, '$1');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n) => String(n).padStart(2, '0');
  const offMin = -d.getTimezoneOffset();
  const sign = offMin >= 0 ? '+' : '-';
  const oh = pad(Math.floor(Math.abs(offMin) / 60));
  const om = pad(Math.abs(offMin) % 60);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${sign}${oh}:${om}`;
}

const CHANNEL_LABEL = Object.freeze({
  codex: { ru: 'Codex', en: 'Codex' },
  claude: { ru: 'Claude Code', en: 'Claude Code' },
  cursor: { ru: 'Cursor Agent', en: 'Cursor Agent' },
});

function channelLabel(channel, lang) {
  const bag = CHANNEL_LABEL[String(channel || '').toLowerCase()] || { ru: 'CLI', en: 'CLI' };
  return lang === 'en' ? bag.en : bag.ru;
}

function formatRetryLocal(iso, lang) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return lang === 'en' ? `reset ${stamp}` : `сброс ${stamp}`;
}

/**
 * @param {{ channel?: string, exitCode?: number|null, signal?: string|null, spawnError?: { code?: string, message?: string }|null, stdout?: string, stderr?: string }} input
 * @returns {{ class: string, retryAt: string|null, detail: string }}
 */
export function classifyCliFailure(input = {}) {
  const spawnError = input.spawnError || null;
  const signal = input.signal || null;
  const exitCode = input.exitCode ?? null;
  const stdout = String(input.stdout || '');
  const stderr = String(input.stderr || '');
  const combined = [stderr, stdout].filter(Boolean).join('\n');
  const detail = extractCliFailureDetail(stderr, stdout, spawnError);

  if (spawnError?.code === 'ENOENT') {
    return { class: 'not-installed', retryAt: null, detail };
  }
  if (signal === 'SIGTERM' || spawnError?.code === 'ETIMEDOUT') {
    return { class: 'timeout', retryAt: null, detail };
  }
  if (exitCode === 2 && /^error:/im.test(combined)) {
    return { class: 'usage', retryAt: null, detail };
  }
  if (LIMIT_RX.test(combined)) {
    return { class: 'limit', retryAt: parseArchitectLimitRetryAt(combined), detail };
  }
  if (AUTH_RX.test(combined)) {
    return { class: 'auth', retryAt: null, detail };
  }
  if (!combined.trim() && exitCode !== 0 && exitCode != null) {
    return { class: 'empty', retryAt: null, detail: '' };
  }
  if (exitCode === 0 && !combined.trim()) {
    return { class: 'empty', retryAt: null, detail: '' };
  }
  return { class: 'unknown', retryAt: null, detail };
}

/**
 * @param {{ channel: string, lang?: string, classified: { class: string, retryAt: string|null } }} input
 */
export function architectCliFailureMessage(input = {}) {
  const lang = input.lang === 'en' ? 'en' : 'ru';
  const label = channelLabel(input.channel, lang);
  const { class: kind, retryAt } = input.classified || {};
  if (kind === 'limit') {
    const when = formatRetryLocal(retryAt, lang);
    return lang === 'en'
      ? `${label}: usage limit reached${when ? `, ${when}` : ''}. Details are in the channel log.`
      : `${label}: лимит исчерпан${when ? `, ${when}` : ''}. Подробности — в журнале канала.`;
  }
  if (kind === 'usage') {
    return lang === 'en'
      ? `${label} was called with invalid parameters (Vabes configuration error). Details are in the channel log.`
      : `${label} вызван с неверными параметрами (ошибка настройки Vabes). Подробности — в журнале канала.`;
  }
  if (kind === 'auth') {
    return lang === 'en'
      ? `${label}: login required. Details are in the channel log.`
      : `${label}: требуется вход. Подробности — в журнале канала.`;
  }
  if (kind === 'not-installed') {
    return lang === 'en'
      ? `${label} is not installed on this computer.`
      : `${label} не найден на этом компьютере.`;
  }
  if (kind === 'paid-mode') {
    return lang === 'en'
      ? `${label} reported API-key billing. Use subscription login only; paid API mode is blocked in Vabes.`
      : `${label} сообщил об оплате по API-ключу. В Vabes разрешена только подписка; платный API-режим заблокирован.`;
  }
  if (kind === 'timeout') {
    return lang === 'en'
      ? `${label} did not reply in time. Details are in the channel log.`
      : `${label} не ответил в отведённое время. Подробности — в журнале канала.`;
  }
  if (kind === 'empty') {
    return lang === 'en'
      ? `${label} finished without reply text.`
      : `${label} завершился без текста ответа.`;
  }
  return lang === 'en'
    ? `${label} failed. Details are in the channel log.`
    : `${label} завершился с ошибкой. Подробности — в журнале канала.`;
}