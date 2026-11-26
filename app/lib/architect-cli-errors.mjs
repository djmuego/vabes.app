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

const LIMIT_RX = /usage limit|rate limit|quota|try again at|hit your [\w\s]*limit|limit reached/i;
const AUTH_RX = /not logged in|login required|unauthorized/i;

function parseClock12Token(s) {
  const m = String(s || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] != null ? Number(m[2]) : 0;
  if (h < 1 || h > 12 || min < 0 || min > 59) return null;
  const ap = m[3].toLowerCase();
  if (h === 12) h = ap === 'am' ? 0 : 12;
  else if (ap === 'pm') h += 12;
  return { hour: h, minute: min };
}

function parseClock24Token(s) {
  const m = String(s || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

function parseClockToken(s) {
  return parseClock12Token(s) || parseClock24Token(s);
}

function isoFromParts({ year, month, day, hour, minute, offsetMin }) {
  const pad = (n) => String(n).padStart(2, '0');
  const sign = offsetMin >= 0 ? '+' : '-';
  const oh = pad(Math.floor(Math.abs(offsetMin) / 60));
  const om = pad(Math.abs(offsetMin) % 60);
  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00${sign}${oh}:${om}`;
}

function zoneOffsetMinutesAt(zoneName, utcMs) {
  if (!zoneName) return null;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zoneName }).format(new Date(utcMs));
  } catch {
    return null;
  }
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zoneName,
    timeZoneName: 'longOffset',
    hour: 'numeric',
  }).formatToParts(new Date(utcMs));
  const label = parts.find((p) => p.type === 'timeZoneName')?.value || '';
  const m = label.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!m) return null;
  const sign = m[1] === '+' ? 1 : -1;
  return sign * (Number(m[2]) * 60 + (m[3] != null ? Number(m[3]) : 0));
}

function calendarYmdInZone(utcMs, zoneName) {
  if (!zoneName) {
    const d = new Date(utcMs);
    return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zoneName,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(new Date(utcMs));
    const pick = (type) => Number(parts.find((p) => p.type === type)?.value);
    return { year: pick('year'), month: pick('month'), day: pick('day') };
  } catch {
    return null;
  }
}

function incrementYmd({ year, month, day }) {
  const t = Date.UTC(year, month - 1, day + 1);
  const d = new Date(t);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

function zonedWallToUtc({ year, month, day, hour, minute, zoneName }) {
  let roughUtc = Date.UTC(year, month - 1, day, hour, minute);
  let offsetMin = zoneName
    ? zoneOffsetMinutesAt(zoneName, roughUtc)
    : -new Date(roughUtc).getTimezoneOffset();
  if (offsetMin == null) return null;
  let utcMs = roughUtc - offsetMin * 60_000;
  for (let i = 0; i < 4; i++) {
    const atInstant = zoneName
      ? zoneOffsetMinutesAt(zoneName, utcMs)
      : -new Date(utcMs).getTimezoneOffset();
    if (atInstant == null) return null;
    if (atInstant === offsetMin) break;
    offsetMin = atInstant;
    utcMs = Date.UTC(year, month - 1, day, hour, minute) - offsetMin * 60_000;
  }
  return { utcMs, offsetMin };
}

function parseResetsClause(clause, nowMs) {
  const text = String(clause || '').replace(/[\u00b7\u2022\uFF65]/g, ' ').trim();
  const zoneM = text.match(/\(([A-Za-z0-9_/+-]+)\)\s*$/);
  const zoneName = zoneM ? zoneM[1] : '';
  const body = zoneM ? text.slice(0, zoneM.index).trim() : text;
  const today = calendarYmdInZone(nowMs, zoneName);
  if (!today) return null;

  const monthNames = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  let year = today.year;
  let month = today.month;
  let day = today.day;
  let clockPart = body;
  const dateM = body.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),\s*(.+)$/i);
  if (dateM) {
    const mon = monthNames[dateM[1].slice(0, 3).toLowerCase()];
    if (!mon) return null;
    month = mon;
    day = Number(dateM[2]);
    clockPart = dateM[3].trim();
    year = today.year;
    if (mon < today.month || (mon === today.month && day < today.day)) year += 1;
  }
  const clock = parseClockToken(clockPart);
  if (!clock) return null;

  const wall = { year, month, day, hour: clock.hour, minute: clock.minute, zoneName };
  let built = zonedWallToUtc(wall);
  if (!built) return null;
  if (built.utcMs <= nowMs) {
    if (dateM) {
      let bumpYear = year + 1;
      for (;;) {
        built = zonedWallToUtc({ ...wall, year: bumpYear });
        if (!built) return null;
        if (built.utcMs > nowMs) {
          return isoFromParts({ ...wall, year: bumpYear, offsetMin: built.offsetMin });
        }
        bumpYear += 1;
        if (bumpYear > year + 8) return null;
      }
    }
    const next = incrementYmd({ year, month, day });
    built = zonedWallToUtc({ ...wall, ...next });
    if (!built) return null;
    return isoFromParts({ ...wall, ...next, offsetMin: built.offsetMin });
  }
  return isoFromParts({ ...wall, offsetMin: built.offsetMin });
}

/** @param {string} text @param {number} [nowMs] */
export function parseArchitectLimitRetryAt(text, nowMs = Date.now()) {
  const raw = String(text || '');
  const m = raw.match(/try again at\s+(.+?)(?:\.(?:\s|$)|$)/i);
  if (m) {
    const normalized = m[1].trim().replace(/(\d+)(st|nd|rd|th)/gi, '$1');
    const d = new Date(normalized);
    if (!Number.isNaN(d.getTime())) {
      const pad = (n) => String(n).padStart(2, '0');
      const offMin = -d.getTimezoneOffset();
      const sign = offMin >= 0 ? '+' : '-';
      const oh = pad(Math.floor(Math.abs(offMin) / 60));
      const om = pad(Math.abs(offMin) % 60);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${sign}${oh}:${om}`;
    }
  }
  const resets = raw.match(/resets\s+(.+?)(?:\s*$|[\n\r])/i);
  if (resets) return parseResetsClause(resets[1], nowMs);
  return null;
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
  const nowMs = typeof input.nowMs === 'number' ? input.nowMs : Date.now();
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
    return { class: 'limit', retryAt: parseArchitectLimitRetryAt(combined, nowMs), detail };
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