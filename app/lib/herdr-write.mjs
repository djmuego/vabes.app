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
  unavailable: 'Нет связи с Herdr — промпт не отправлен',
  absent: 'Вкладка не найдена в Herdr — проверь привязку цикла',
  ambiguous: 'Под привязку подходит несколько вкладок — не отправляю',
  'busy-working': 'Агент занят — дождись, пока он закончит',
  blocked: 'Агент ждёт ответа во вкладке — ответь там',
  'not-ready': 'Состояние агента не определено — не отправляю',
  'in-flight': 'В эту вкладку уже идёт отправка',
  'journal-error': 'Журнал отправок недоступен — промпт не отправлен',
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

export function createHerdrPrompter({ endpoint, auditFile, isSecret = () => false, request = herdrRequest, now = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), readbackMs = 6000, pollMs = 250, limits = LIMITS } = {}) {
  const inFlight = new Set();
  let history = null; // prompts that may have reached a pane: { id, at, pane, sha }

  // Journal phases per attempt id: 'refused' (nothing typed), 'sending' (written BEFORE agent.prompt), then 'sent' or 'failed'.
  // Rebuilt from 'sending' and 'sent'; only a 'failed' with sent:false (Herdr refused, nothing typed) voids the attempt.
  // shortcut: reads the whole journal once per process; rotate the file if it ever grows past a few MB.
  const loadHistory = () => {
    let raw = '';
    try { raw = fs.readFileSync(auditFile, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') return false; }
    const byId = new Map();
    for (const line of raw.split('\n')) {
      let e; try { e = JSON.parse(line); } catch { continue; }
      if (!e || typeof e.id !== 'string' || typeof e.pane !== 'string') continue;
      if ((e.phase === 'sending' || e.phase === 'sent') && !byId.has(e.id)) byId.set(e.id, { id: e.id, at: Date.parse(e.at), pane: e.pane, sha: e.textSha256 });
      else if (e.phase === 'failed' && e.sent === false) byId.delete(e.id);
    }
    history = [...byId.values()];
    return true;
  };
  const audit = (entry) => {
    try { fs.mkdirSync(path.dirname(auditFile), { recursive: true }); fs.appendFileSync(auditFile, JSON.stringify(entry) + '\n'); return true; } catch { return false; }
  };
  // Re-evaluated at the start and again right before typing: lanes.json herdr.write, STOP by existence, duplicate processes.
  const gate = (g) => (!g?.enabled ? 'disabled' : g.stop ? (g.hold ? 'hold' : 'stopped') : g.dup > 1 ? 'duplicate-process' : null);

  async function send({ lane, text, guard = () => ({}) } = {}) {
    const t0 = now(), id = crypto.randomUUID(), rule = lane?.herdr;
    const body = typeof text === 'string' ? text.replace(/\r\n?/g, '\n').trim() : '';
    const secret = !!body && isSecret(body);
    const sha = body && !secret ? sha256(body) : null;
    let pane = typeof rule?.pane === 'string' && rule.pane ? rule.pane : null, agent = null, herdrError = null, sent = false, reserved = false;
    // The actor is fixed on the server: /api/control is the board page, never a client-supplied name.
    const entry = (phase, extra = {}) => ({ at: new Date(now()).toISOString(), id, phase, by: 'табло', lane: lane?.n ?? null, pane, agent, action: 'agent.prompt', textSha256: sha, textChars: body.length, ...extra });

    const done = (result) => {
      const ok = result === 'delivered' || result === 'unconfirmed';
      const logged = audit(entry(!reserved ? 'refused' : ok ? 'sent' : 'failed', { result, herdrError, sent }));
      if (reserved && !sent) history = history.filter((h) => h.id !== id);
      const msg = result !== 'herdr-error' ? HERDR_PROMPT_RU[result]
        : 'Herdr: ' + (HERDR_ERR_RU[herdrError] || (sent ? `нет подтверждения (${herdrError}) — промпт мог дойти, проверь вкладку; повторно не отправляю` : `ошибка ${herdrError}`));
      return { ok, result, message: msg + (logged ? '' : ' (журнал не записан)'), pane, agent, herdrError };
    };

    const g0 = guard();
    if (!g0?.enabled) return done('disabled');
    if (!rule) return done('no-binding');
    if (!pane) return done('pane-required');
    const why = gate(g0); if (why) return done(why);
    if (!body) return done('empty');
    if (body.length > HERDR_PROMPT_MAX) return done('too-long');
    if (/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/.test(body)) return done('control-chars');
    if (secret) return done('secret');
    if (!history && !loadHistory()) return done('journal-error');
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
      const late = gate(guard()); if (late) return done(late);

      // Durable reservation before anything is typed: a restart mid-send still sees this prompt; no journal, no send.
      if (!audit(entry('sending'))) return done('journal-error');
      reserved = true; history.push({ id, at: t0, pane, sha });
      try {
        const r = await request(endpoint, 'agent.prompt', { target: pane, text: body }, { timeoutMs: 10000 });
        if (r?.type !== 'agent_prompted') throw Object.assign(new Error('malformed'), { code: 'malformed' });
      } catch (e) {
        // An explicit Herdr error or a failed connect means nothing was typed; anything else may have reached the pane.
        sent = !['herdr-error', 'not-running'].includes(e.code); herdrError = errCode(e);
        return done('herdr-error');
      }
      sent = true;
      // No automatic resend: per Herdr docs a missing confirmation does not prove the prompt was lost.
      const end = now() + readbackMs;
      for (let i = Math.ceil(readbackMs / pollMs); i > 0 && now() < end; i--) {
        await sleep(pollMs);
        let a = null; try { a = readAgent(await request(endpoint, 'agent.get', { target: pane }, { timeoutMs: Math.max(50, Math.min(2000, end - now())) })); } catch {}
        if (a && (a.state === 'working' || a.state === 'blocked' || (before.state === 'idle' && a.state === 'done'))) return done('delivered');
      }
      return done('unconfirmed');
    } finally { inFlight.delete(pane); }
  }

  return { send };
}
