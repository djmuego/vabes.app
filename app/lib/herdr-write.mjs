// HERDR-2: send a prompt to the agent in the Herdr pane bound to a lane, then confirm by reading its state back.
// Spec: Obsidian/50 Спеки/HERDR-2 — промпт агенту из табло.md. Sends only agent.list, agent.prompt and agent.get.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { herdrRequest, normalizeAgents, herdrRuleMatches } from './herdr-adapter.mjs';

export const HERDR_PROMPT_MAX = 3000;
const LIMITS = { repeatMs: 10 * 60000, minGapMs: 10000, perHour: 20 };
const HOUR = 3600000;

export const HERDR_PROMPT_RU = {
  disabled: 'Отправка в Herdr выключена (lanes.json → herdr.write)',
  'no-binding': 'Цикл не привязан к вкладке Herdr',
  'pane-required': 'Для отправки нужна привязка к конкретной вкладке: lanes[].herdr.pane',
  stopped: 'Цикл остановлен (STOP) — промпт не отправлен',
  hold: 'HOLD — ждёт решения владельца, промпт не отправлен',
  'duplicate-process': 'Цикл запущен несколько раз — сначала убери лишние копии',
  empty: 'Пустой текст — нечего отправлять',
  'too-long': `Слишком длинный текст: больше ${HERDR_PROMPT_MAX} знаков`,
  'control-chars': 'В тексте есть управляющие символы — не отправляю',
  secret: 'В тексте похоже на секрет — не отправляю. Ключи и токены вводятся только в настройках',
  journal: 'Журнал отправок недоступен для записи — промпт не отправлен',
  unavailable: 'Нет связи с Herdr — промпт не отправлен',
  absent: 'Вкладка не найдена в Herdr — проверь привязку цикла',
  ambiguous: 'Под привязку подходит несколько вкладок — не отправляю',
  'busy-working': 'Агент занят — дождись, пока он закончит',
  blocked: 'Агент ждёт ответа во вкладке — ответь там',
  'not-ready': 'Состояние агента не определено — не отправляю',
  'in-flight': 'В эту вкладку уже идёт отправка',
  repeat: 'Этот же текст уже отправлен в эту вкладку меньше 10 минут назад',
  'too-soon': 'Слишком часто: между отправками в одну вкладку нужно 10 секунд',
  'hourly-limit': 'Лимит: не больше 20 промптов в час в одну вкладку',
  delivered: 'Доставлено, агент работает',
  unconfirmed: 'Отправлено, но агент не начал работу — проверь вкладку',
};
const HERDR_ERR_RU = {
  agent_blocked: 'агент ждёт ответа во вкладке — ответь там',
  agent_not_found: 'агент во вкладке не найден',
  agent_not_ready: 'агент ещё не готов принять промпт',
  'not-running': 'Herdr не запущен',
};

// Herdr's own error code for herdr-error, otherwise our transport code (timeout, closed, not-running, io, malformed).
const errCode = (e) => (e?.code === 'herdr-error' ? e.detail : e?.code) || 'io';
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const readAgent = (r) => (r?.type === 'agent_info' && r.agent ? normalizeAgents({ type: 'agent_list', agents: [r.agent] })[0] || null : null);

// enabled / stopText / dup may be values or (async) functions; functions are called again right before agent.prompt.
// stopText: null/undefined = no STOP file; any string, even '', = STOP exists (fail closed).
const val = async (v) => (typeof v === 'function' ? v() : v);
const isStop = (s) => s !== null && s !== undefined && s !== false;

export function createHerdrPrompter({ endpoint, auditFile, isSecret = () => false, request = herdrRequest, now = Date.now, mono = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), readbackMs = 6000, pollMs = 250, limits = LIMITS } = {}) {
  const inFlight = new Set();
  let history = null; // prompts that may have reached a pane: { at, pane, sha }

  // Journal phases: 'reserve' (written before agent.prompt, counts), 'void' (reserve that provably sent nothing), 'result' (outcome, informational). Lines without a phase are the old format.
  // shortcut: reads the whole journal once per process; rotate the file if it ever grows past a few MB.
  const loadHistory = () => {
    history = [];
    let raw = ''; try { raw = fs.readFileSync(auditFile, 'utf8'); } catch { return; }
    for (const line of raw.split('\n')) {
      try {
        const e = JSON.parse(line); if (!e || typeof e.pane !== 'string') continue;
        if (e.phase === 'void') history = history.filter((h) => !(h.pane === e.pane && h.at === Date.parse(e.reserveAt)));
        else if (e.sent && e.phase !== 'result') history.push({ at: Date.parse(e.at), pane: e.pane, sha: e.textSha256 });
      } catch {}
    }
  };
  const audit = (entry) => {
    try { fs.mkdirSync(path.dirname(auditFile), { recursive: true }); fs.appendFileSync(auditFile, JSON.stringify(entry) + '\n'); return true; } catch { return false; }
  };

  async function send({ lane, text, enabled = false, stopText = null, dup = 1 } = {}) {
    if (!history) loadHistory();
    const t0 = now(), rule = lane?.herdr;
    const body = typeof text === 'string' ? text.replace(/\r\n?/g, '\n').trim() : '';
    let sha = null; // set only after the secret check passes, so refused text is never hashed
    let pane = typeof rule?.pane === 'string' && rule.pane ? rule.pane : null, agent = null, herdrError = null, sent = false;

    const done = (result) => {
      const ok = result === 'delivered' || result === 'unconfirmed';
      // actor is fixed on the server: the caller-supplied `by` never reaches the journal
      const logged = audit({ at: new Date(t0).toISOString(), by: 'табло', lane: lane?.n ?? null, pane, agent, action: 'agent.prompt', phase: 'result', result, herdrError, sent, textSha256: sha, textChars: body.length });
      const msg = result !== 'herdr-error' ? HERDR_PROMPT_RU[result]
        : 'Herdr: ' + (HERDR_ERR_RU[herdrError] || (sent ? `нет подтверждения (${herdrError}) — промпт мог дойти, проверь вкладку; повторно не отправляю` : `ошибка ${herdrError}`));
      return { ok, result, message: msg + (logged ? '' : ' (журнал не записан)'), pane, agent, herdrError };
    };

    // null when sending is allowed, otherwise the refusal; read fresh each time (kill switch, STOP/HOLD and duplicates change while we wait)
    const gate = async () => {
      if (!(await val(enabled))) return 'disabled';
      const st = await val(stopText); if (isStop(st)) return /HOLD/.test(String(st)) ? 'hold' : 'stopped';
      if ((await val(dup)) > 1) return 'duplicate-process';
      return null;
    };
    if (!(await val(enabled))) return done('disabled');
    if (!rule) return done('no-binding');
    if (!pane) return done('pane-required');
    { const g = await gate(); if (g) return done(g); }
    if (!body) return done('empty');
    if (body.length > HERDR_PROMPT_MAX) return done('too-long');
    if (/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/.test(body)) return done('control-chars');
    if (isSecret(body)) return done('secret');
    sha = sha256(body);
    if (inFlight.has(pane)) return done('in-flight');
    const recent = history.filter((h) => h.pane === pane && t0 - h.at < HOUR);
    if (recent.some((h) => h.sha === sha && t0 - h.at < limits.repeatMs)) return done('repeat');
    if (recent.some((h) => t0 - h.at < limits.minGapMs)) return done('too-soon');
    if (recent.length >= limits.perHour) return done('hourly-limit');

    inFlight.add(pane);
    try {
      let list;
      try { list = normalizeAgents(await request(endpoint, 'agent.list', {})); } catch (e) { herdrError = errCode(e); return done('unavailable'); }
      const hits = list.filter((a) => herdrRuleMatches(rule, a));
      if (hits.length !== 1) return done(hits.length ? 'ambiguous' : 'absent');
      const before = hits[0]; agent = before.agent;
      if (before.state === 'working') return done('busy-working');
      if (before.state === 'blocked') return done('blocked');
      if (before.state !== 'idle' && before.state !== 'done') return done('not-ready');

      // STOP/HOLD, duplicates and the kill switch may have changed during agent.list: check again right before typing.
      { const g = await gate(); if (g) return done(g); }
      // Reserve first: the journal line is durable before the prompt can leave; if it cannot be written, nothing is sent.
      if (!audit({ at: new Date(t0).toISOString(), by: 'табло', lane: lane?.n ?? null, pane, agent, action: 'agent.prompt', phase: 'reserve', sent: true, textSha256: sha, textChars: body.length })) return done('journal');
      history.push({ at: t0, pane, sha });
      try {
        const r = await request(endpoint, 'agent.prompt', { target: pane, text: body }, { timeoutMs: 10000 });
        if (r?.type !== 'agent_prompted') throw Object.assign(new Error('malformed'), { code: 'malformed' });
      } catch (e) {
        // An explicit Herdr error or a failed connect means nothing was typed (release the reservation); anything else may have reached the pane.
        sent = !['herdr-error', 'not-running'].includes(e.code); herdrError = errCode(e);
        if (!sent) { history = history.filter((h) => !(h.at === t0 && h.pane === pane)); audit({ at: new Date(now()).toISOString(), phase: 'void', reserveAt: new Date(t0).toISOString(), pane }); }
        return done('herdr-error');
      }
      sent = true;
      // No automatic resend: per Herdr docs a missing confirmation does not prove the prompt was lost.
      const deadline = mono() + readbackMs; // wall-clock bound: a hung agent.get must not stretch this past readbackMs plus one request timeout
      for (let i = Math.ceil(readbackMs / pollMs); i > 0 && mono() < deadline; i--) {
        await sleep(pollMs);
        let a = null; try { a = readAgent(await request(endpoint, 'agent.get', { target: pane })); } catch {}
        if (a && (a.state === 'working' || a.state === 'blocked' || (before.state === 'idle' && a.state === 'done'))) return done('delivered');
      }
      return done('unconfirmed');
    } finally { inFlight.delete(pane); }
  }

  return { send };
}
