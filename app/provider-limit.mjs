const LIMIT = /you[’']ve hit your .{0,40}limit|(?:usage|rate|request|token|message|credit|spending)[ _-]*(?:limit|quota).{0,50}(?:exceed|reach|hit|exhaust)|(?:limit|quota).{0,30}(?:reached|exceeded|exhausted)|rate_limit_error|insufficient_quota|too many requests|(?:достигнут|исчерпан).{0,25}лимит|лимит.{0,25}(?:исчерпан|достигнут)/i;
const DAILY_CAP = /dailyMaxIterations|daily iteration|cap reached|дневной лимит итерац/i;
const secretSafe = text => String(text || '').replace(/\b\d{5,20}:[A-Za-z0-9_-]{20,}\b|\bsk-[A-Za-z0-9_-]{20,}\b|\bgh[pousr]_[A-Za-z0-9]{30,}\b/g, '[SECRET]');

function zonedReset(text, at) {
  const match = text.match(/resets?\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*\(([A-Za-z_+\-/]+)\)/i); if (!match) return null;
  let hour = Number(match[1]); const minute = Number(match[2] || 0), half = match[3]?.toLowerCase(), zone = match[4];
  if (half) { if (hour < 1 || hour > 12) return null; hour = hour % 12 + (half === 'pm' ? 12 : 0); }
  if (hour > 23 || minute > 59) return null;
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    const parts = time => Object.fromEntries(formatter.formatToParts(new Date(time)).map(p => [p.type, p.value]));
    const local = parts(at);
    for (let day = 0; day < 2; day++) {
      const target = Date.UTC(+local.year, +local.month - 1, +local.day + day, hour, minute); let candidate = target;
      for (let n = 0; n < 3; n++) { const p = parts(candidate); const offset = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - candidate; candidate = target - offset; }
      const check = parts(candidate);
      if (+check.hour === hour && +check.minute === minute && candidate > at && candidate - at <= 6 * 3_600_000) return new Date(candidate).toISOString();
    }
  } catch {}
  return null;
}
function resetTime(text, at, window) {
  const absolute = text.match(/(?:resets?(?:[_ -]at)?|resetAt|retry[_ -]at)[^\d]{0,12}(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2}))/i);
  if (absolute && Number.isFinite(Date.parse(absolute[1]))) return new Date(absolute[1]).toISOString();
  const relative = text.match(/(?:retry[_ -]after|resets? in)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h)\b/i);
  if (relative) {
    const unit = relative[2].toLowerCase(), scale = unit.startsWith('h') ? 3_600_000 : unit.startsWith('m') ? 60_000 : 1000;
    const delay = Number(relative[1]) * scale;
    if (delay > 0 && delay <= 8 * 86_400_000) return new Date(at + delay).toISOString();
  }
  const epoch = text.match(/(?:resets_at|reset_at|resetAt)\s*["':= ]+\s*(\d{10}|\d{13})(?!\d)/);
  if (epoch) return new Date(Number(epoch[1]) * (epoch[1].length === 10 ? 1000 : 1)).toISOString();
  return window === '5h' ? zonedReset(text, at) : null;
}

// This is an observed provider condition, never a calculated usage percentage.
// Later successful work or a different subsequent attempt invalidates old evidence.
export function detectProviderLimit({ entries = [], now = Date.now(), successAt = 0, latestAttemptAt = 0, provider = '' } = {}) {
  const evidence = entries.filter(e => Number.isFinite(Number(e.at)) && Number(e.at) <= now + 60_000 && Number(e.at) >= successAt)
    .flatMap(e => String(e.text || '').split(/\r?\n/).filter(line => LIMIT.test(line) && !DAILY_CAP.test(line)).map(line => ({ at: Number(e.at), text: line })))
    .sort((a, b) => b.at - a.at)[0];
  if (!evidence || successAt > evidence.at || latestAttemptAt > evidence.at + 1000) return null;
  const text = secretSafe(evidence.text).replace(/\s+/g, ' ').trim().slice(0, 260);
  // Claude documents its named "session limit" as five hours. Other providers
  // retain an unknown window unless their own output names it explicitly.
  const window = /weekly|\bweek(?:ly)?[ -](?:limit|quota)|недель/i.test(text) ? 'weekly' : /(?:\b5\s*[- ]?(?:h(?:our)?s?)\b|five[- ]hour|5\s*час)/i.test(text) || provider === 'claude' && /session limit/i.test(text) ? '5h' : 'unknown';
  const resetAt = resetTime(text, evidence.at, window);
  if (resetAt && Date.parse(resetAt) <= now) return null;
  return { active: true, window, resetAt, observedAt: new Date(evidence.at).toISOString(), evidence: text, source: 'provider-log', remainingPercent: null };
}

export function providerLimitLabel(limit, language = 'ru') {
  if (!limit?.active) return '';
  if (language === 'en') return limit.window === '5h' ? 'Provider 5-hour usage limit' : limit.window === 'weekly' ? 'Provider weekly usage limit' : 'Provider usage limit';
  return limit.window === '5h' ? 'Лимит провайдера за 5 часов' : limit.window === 'weekly' ? 'Недельный лимит провайдера' : 'Лимит использования провайдера';
}
