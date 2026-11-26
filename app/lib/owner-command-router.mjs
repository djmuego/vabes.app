/** OWNER-CMD-1: parse owner cycle questions/commands; no I/O. */

export const OWNER_COMMAND_PENDING_MS = 45_000;

const RU_NUMBERS = {
  один: 1, одна: 1, одно: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10,
  одиннадцать: 11, двенадцать: 12, тринадцать: 13, четырнадцать: 14, пятнадцать: 15, шестнадцать: 16, семнадцать: 17,
  восемнадцать: 18, девятнадцать: 19, двадцать: 20,
};
const EN_NUMBERS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
};

const PREFIX = /^\s*(?:(?:сова|vabes|owl)[\s,.!—-]*)?(?:пожалуйста|please)[\s,.!—-]*/iu;
const CALLSIGN = /^\s*(?:сова|vabes|owl)[\s,.!—-]*/iu;
const CONFIRM = /^(?:да|подтверждаю|запускай|давай|yes|ok|okay)\s*[.!?…]*$/iu;
const CANCEL = /^(?:нет|отмена|no|cancel)\s*[.!?…]*$/iu;
const REFUSE_ALL = /^(?:запусти|включи|подними|останови|выключи|перезапусти|start|stop|restart)\s+(?:все|всё|all)(?:\s|$|[,.!?])/iu;
const REFUSE_PROJECT_ALL = /^(?:запусти|включи|подними|останови|выключи|перезапусти|start|stop|restart)\s+.{0,80}\s+(?:все|всё|all)\s+цикл/iu;

const STATUS_RU = /^(?:что\s+(?:делает|с)\s+)?(?:статус\s+)?цикл(?:а|у|ом)?\s+(.+)$/iu;
const STATUS_EN = /^(?:(?:what\s+(?:is|'s)\s+)?(?:status\s+of\s+)?cycle\s+)(.+)$/iu;
const OVERVIEW_RU = /^(?:что\s+с\s+циклами|какие\s+циклы\s+работают|что\s+стоит)(?:\s+проекта\s+(.+))?$/iu;
const OVERVIEW_EN = /^(?:what\s+about\s+(?:the\s+)?cycles|which\s+cycles\s+are\s+(?:running|working)|what\s+is\s+stopped)(?:\s+(?:for\s+)?project\s+(.+))?$/iu;
const CTRL_RU = /^(?:запусти|включи|подними|останови|выключи|перезапусти)\s+(.+)$/iu;
const CTRL_EN = /^(?:start|stop|restart|run)\s+(.+)$/iu;

const MULTI_CYCLE_RX = /(?:\d+|[\p{L}]{3,})\s*[,и]\s*(?:\d+|цикл|cycle)/iu;

function stripPrefix(text) {
  let s = String(text || '').trim();
  for (let i = 0; i < 4; i++) {
    const next = s.replace(PREFIX, '').replace(CALLSIGN, '').trim();
    if (next === s) break;
    s = next;
  }
  return s;
}

function stripPoliteTail(s) {
  return String(s || '').trim().replace(/\s*(?:пожалуйста|please)\s*[.!?…]*$/iu, '').trim();
}

function parseNumberToken(tok, lang) {
  const t = String(tok || '').trim().toLowerCase().replace(/[.,!?…]+$/, '');
  if (/^\d+$/.test(t)) {
    const n = Number(t);
    return n >= 1 && n <= 9999 ? n : null;
  }
  const map = lang === 'en' ? EN_NUMBERS : RU_NUMBERS;
  return map[t] ?? null;
}

function projectMatch(name, projects) {
  const q = String(name || '').trim().toLowerCase();
  if (!q) return null;
  return projects.find((p) => p.key === q || String(p.name || '').toLowerCase() === q)
    || projects.find((p) => String(p.name || '').toLowerCase().includes(q) || p.key.includes(q));
}

function parseStatusTarget(rest, cycles, projects, lang) {
  const polite = stripPoliteTail(rest);
  if (!polite || MULTI_CYCLE_RX.test(polite)) return null;
  const numM = polite.match(/^(?:цикл\s+|cycle\s+)?(\d+|[\p{L}\-]+)$/iu);
  if (!numM) return null;
  const n = parseNumberToken(numM[1], lang);
  if (n == null) return null;
  return { lanes: cycles.filter((c) => c.n === n), n };
}

function matchLanesByName(rest, cycles, projects) {
  const lower = String(rest || '').trim().toLowerCase();
  if (!lower) return null;
  const vendM = lower.match(/\b(codex|cursor|claude)\b/);
  const vendor = vendM ? vendM[1] : null;
  const hits = cycles.filter((l) => {
    const vendorOk = !vendor || String(l.vendor || '').toLowerCase() === vendor;
    if (!vendorOk) return false;
    const pr = projects.find((p) => p.key === l.key);
    const tokens = [
      String(l.project || '').toLowerCase(),
      String(l.lane || '').toLowerCase(),
      String(l.key || '').toLowerCase(),
      pr?.name?.toLowerCase(),
    ].filter((t) => t && t.length > 2);
    return tokens.some((t) => lower.includes(t));
  });
  let scratch = lower;
  if (vendor) scratch = scratch.replace(new RegExp(`\\b${vendor}\\b`, 'g'), ' ');
  for (const l of hits) {
    for (const t of [l.project, l.lane, l.key, l.vendor]) {
      if (t) scratch = scratch.replace(String(t).toLowerCase(), ' ');
    }
  }
  for (const p of projects) {
    scratch = scratch.replace(p.key, ' ').replace(String(p.name || '').toLowerCase(), ' ');
  }
  scratch = scratch.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const leftovers = scratch.split(/\s+/).filter((w) => w && w !== 'цикл' && w !== 'cycle');
  if (leftovers.length) return null;
  return { lanes: hits.slice(0, 6), n: null };
}

function parseControlTarget(rest, cycles, projects, lang) {
  const polite = stripPoliteTail(rest);
  if (!polite || MULTI_CYCLE_RX.test(polite)) return null;
  const numM = polite.match(/^(?:цикл\s+|cycle\s+)(\d+|[\p{L}\-]+)$/iu);
  if (numM) {
    const n = parseNumberToken(numM[1], lang);
    if (n == null) return { lanes: [], n: null };
    return { lanes: cycles.filter((c) => c.n === n), n };
  }
  return matchLanesByName(polite, cycles, projects);
}

function parseControlAction(head) {
  const h = String(head || '').toLowerCase();
  if (/^(?:останови|выключи|stop)(?:\s|$)/u.test(h)) return 'stop';
  if (/^(?:перезапусти|restart)(?:\s|$)/u.test(h)) return 'restart';
  return 'start';
}

/** @returns {null | object} */
export function parseOwnerCommand(text, { lang = 'ru', cycles = [], projects = [] } = {}) {
  const s = stripPrefix(text);
  if (!s) return null;
  if (CONFIRM.test(s)) return { kind: 'confirm' };
  if (CANCEL.test(s)) return { kind: 'cancel' };
  if (REFUSE_ALL.test(s) || REFUSE_PROJECT_ALL.test(s)) return { kind: 'refuse-bulk' };

  const statusM = lang === 'en' ? s.match(STATUS_EN) : s.match(STATUS_RU);
  if (statusM || (lang !== 'en' && s.match(STATUS_EN))) {
    const m = statusM || s.match(STATUS_EN);
    const hit = parseStatusTarget(m[1], cycles, projects, lang);
    if (!hit) return null;
    if (hit.lanes.length === 1) return { kind: 'cycle-status', cycle: hit.lanes[0] };
    if (hit.n != null && !hit.lanes.length) return { kind: 'cycle-status-unknown', cycleN: hit.n, cycles };
    return null;
  }

  const ovM = lang === 'en' ? s.match(OVERVIEW_EN) : s.match(OVERVIEW_RU);
  if (ovM || (lang !== 'en' && s.match(OVERVIEW_EN))) {
    const m = ovM || s.match(OVERVIEW_EN);
    const pr = m[1] ? projectMatch(m[1], projects) : null;
    return { kind: 'cycles-overview', projectFilter: pr?.key || null };
  }

  const ctrlM = lang === 'en' ? s.match(CTRL_EN) : s.match(CTRL_RU);
  if (ctrlM || (lang !== 'en' && s.match(CTRL_EN))) {
    const m = ctrlM || s.match(CTRL_EN);
    const action = parseControlAction(s);
    const hit = parseControlTarget(m[1], cycles, projects, lang);
    if (!hit) return null;
    const { lanes } = hit;
    if (lanes.length === 1) return { kind: 'cycle-control', action, cycle: lanes[0] };
    if (lanes.length > 1) {
      return {
        kind: 'cycle-control',
        action,
        candidates: lanes.slice(0, 5).map((c) => ({ n: c.n, project: c.project, lane: c.lane })),
      };
    }
    return null;
  }
  return null;
}

function agePhrase(min, lang) {
  if (min == null) return '';
  const en = lang === 'en';
  if (min < 2) return en ? 'just now' : 'только что';
  if (min < 60) return en ? `${min} min ago` : `${min} мин назад`;
  const h = Math.round(min / 60);
  return en ? `${h} h ago` : `${h} ч назад`;
}

export function formatCycleStatusReply(cycle, lang = 'ru') {
  const en = lang === 'en';
  const task = cycle.task?.item || cycle.task?.title || cycle.task?.label || '';
  const state = cycle.state || cycle.power || 'unknown';
  const note = cycle.note || '';
  const last = cycle.lastResult;
  const lastBit = last
    ? (en ? `Last: ${last.type || ''} ${last.item || ''} ${agePhrase(cycle.logAgeMin, lang)}.` : `Последний результат: ${last.type || ''} ${last.item || ''}, ${agePhrase(cycle.logAgeMin, lang)}.`)
    : '';
  const alert = (cycle.alerts || []).find((a) => a.level !== 'gray');
  const alertBit = alert
    ? (en ? `Alert: ${alert.text}.` : `Тревога: ${alert.text}.`)
    : '';
  const line1 = en
    ? `Cycle ${cycle.n} — ${cycle.project} · ${cycle.lane}: ${state}${note ? ', ' + note : ''}.`
    : `Цикл ${cycle.n} — ${cycle.project} · ${cycle.lane}: ${state}${note ? ', ' + note : ''}.`;
  const line2 = task ? (en ? `Working on ${task}.` : `В работе: ${task}.`) : '';
  const reply = [line1, line2, lastBit, alertBit].filter(Boolean).join(' ');
  const speak = en ? `Cycle ${cycle.n}, ${state}.` : `Цикл ${cycle.n}, ${state}.`;
  return { reply, speak, mood: alert ? 'alert' : 'calm' };
}

export function formatCyclesOverviewReply(cycles, projects, lang = 'ru', projectFilter = null) {
  const en = lang === 'en';
  let list = cycles;
  if (projectFilter) list = list.filter((c) => c.key === projectFilter);
  const byKey = new Map();
  for (const c of list) {
    const g = byKey.get(c.key) || { name: c.project, working: 0, idle: 0, stopped: 0, hold: 0, attention: 0 };
    if (c.state === 'working' || c.state === 'stuck') g.working++;
    else if (c.state === 'hold' || c.power === 'hold') g.hold++;
    else if (c.state === 'stopped' || c.power === 'off') g.stopped++;
    else g.idle++;
    if ((c.alerts || []).some((a) => a.level === 'red' || a.level === 'orange')) g.attention++;
    byKey.set(c.key, g);
  }
  const parts = [];
  let sentences = 0;
  for (const [, g] of byKey) {
    if (sentences >= 6) break;
    parts.push(
      en
        ? `${g.name}: ${g.working} working, ${g.idle} idle, ${g.stopped} stopped, ${g.hold} on hold${g.attention ? `, ${g.attention} need attention` : ''}.`
        : `${g.name}: работают ${g.working}, ждут ${g.idle}, стоят ${g.stopped}, на HOLD ${g.hold}${g.attention ? `, внимания нужно ${g.attention}` : ''}.`,
    );
    sentences++;
  }
  if (!parts.length) {
    return {
      reply: en ? 'No cycles in scope.' : 'Циклов в зоне нет.',
      speak: en ? 'No cycles.' : 'Циклов нет.',
      mood: 'calm',
    };
  }
  return { reply: parts.join(' '), speak: parts[0], mood: 'calm' };
}

export function pendingKey(body) {
  const id = body.chatId || body.sessionId || body.thread || body.project;
  if (!id) return null;
  return [body.project || '', body.thread || '', body.chatId || body.sessionId || ''].join('|');
}

export function clearOwnerCommandPending(body, pending) {
  const key = pendingKey(body);
  if (key != null) pending.delete(key);
}

export function resolveOwnerChatMessage(ctx) {
  const {
    text,
    lang,
    body,
    cycles = [],
    projects = [],
    now,
    pending,
    runCycleControl,
    logOwnerCycleAction,
    source = 'chat',
  } = ctx;
  const parsed = parseOwnerCommand(text, { lang, cycles, projects });
  const key = pendingKey(body);
  const pend = key != null ? pending.get(key) : null;

  if (pend && now() > pend.expiresAt) pending.delete(key);

  if (parsed?.kind === 'confirm') {
    const live = key != null ? pending.get(key) : null;
    if (!live) return { proceed: true };
    pending.delete(key);
    const results = runCycleControl({ action: live.action, lane: live.cycle.n });
    const line = Array.isArray(results) ? results.join(' ') : String(results || '');
    if (logOwnerCycleAction) logOwnerCycleAction(live.cycle.key, `${live.action} cycle ${live.cycle.n} via ${source}: ${line}`);
    const en = lang === 'en';
    return {
      ok: true,
      source: 'local',
      reply: line,
      speak: oneLineSpeak(line, en),
      mood: /HOLD|ошибка|error/i.test(line) ? 'thinking' : 'happy',
    };
  }

  if (parsed?.kind === 'cancel') {
    if (key != null && pending.has(key)) {
      pending.delete(key);
      const en = lang === 'en';
      return {
        ok: true,
        source: 'local',
        reply: en ? 'Cancelled.' : 'Отменено.',
        speak: en ? 'Cancelled.' : 'Отменено.',
        mood: 'calm',
      };
    }
    return { proceed: true };
  }

  if (parsed) {
    if (key != null && pending.has(key)) pending.delete(key);
  } else if (pend) {
    pending.delete(key);
    return { proceed: true };
  } else {
    return { proceed: true };
  }

  const en = lang === 'en';
  if (parsed.kind === 'refuse-bulk') {
    const reply = en
      ? 'Start or stop all cycles from the board button — I only handle one cycle at a time.'
      : 'Запуск и остановку всех циклов делай кнопкой на табло — я управляю только одним циклом за раз.';
    return { ok: true, source: 'local', reply, speak: reply, mood: 'thinking' };
  }
  if (parsed.kind === 'cycle-status-unknown') {
    const nums = cycles.map((c) => c.n).sort((a, b) => a - b);
    const reply = en
      ? `No cycle ${parsed.cycleN}. Existing: ${nums.slice(0, 12).join(', ')}.`
      : `Цикла ${parsed.cycleN} нет. Есть: ${nums.slice(0, 12).join(', ')}.`;
    return { ok: true, source: 'local', reply, speak: reply, mood: 'thinking' };
  }
  if (parsed.kind === 'cycle-status') {
    const loc = formatCycleStatusReply(parsed.cycle, lang);
    return { ok: true, source: 'local', ...loc };
  }
  if (parsed.kind === 'cycles-overview') {
    const loc = formatCyclesOverviewReply(cycles, projects, lang, parsed.projectFilter);
    return { ok: true, source: 'local', ...loc };
  }
  if (parsed.kind === 'cycle-control') {
    if (parsed.candidates?.length) {
      const names = parsed.candidates.map((c) => `${c.n} · ${c.project} · ${c.lane}`).join('; ');
      const reply = en
        ? `Several cycles match: ${names}. Say the number.`
        : `Подходят несколько циклов: ${names}. Назови номер.`;
      return { ok: true, source: 'local', reply, speak: reply, mood: 'attention' };
    }
    const c = parsed.cycle;
    if (key == null) {
      const reply = en
        ? 'Cycle commands need an open project chat.'
        : 'Команды цикла работают только в открытом чате проекта.';
      return { ok: true, source: 'local', reply, speak: reply, mood: 'thinking' };
    }
    pending.set(key, { action: parsed.action, cycle: c, expiresAt: now() + OWNER_COMMAND_PENDING_MS });
    const verb = { start: en ? 'Start' : 'Запустить', stop: en ? 'Stop' : 'Остановить', restart: en ? 'Restart' : 'Перезапустить' }[parsed.action];
    const reply = en
      ? `${verb} cycle ${c.n} — ${c.project} · ${c.lane}? Say «yes» or «no».`
      : `${verb} цикл ${c.n} — ${c.project} · ${c.lane}? Скажи «да» или «нет».`;
    return { ok: true, source: 'local', reply, speak: reply, mood: 'attention' };
  }
  return { proceed: true };
}

function oneLineSpeak(s, en) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > 220 ? t.slice(0, 220) : t;
}