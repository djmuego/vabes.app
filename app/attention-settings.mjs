import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const MIN_MINUTES = 5, MAX_MINUTES = 1440;
const DELEGATABLE = Object.freeze(['SCOPE', 'GO', 'CONFLICT', 'ARCH', 'CHECK']);
const OWNER_ONLY = Object.freeze(['MONEY', 'ACCESS', 'PROD', 'DATA']);
const MODES = Object.freeze(['manual', 'after-delay', 'architect']);
const INCIDENT_KINDS = Object.freeze(['ALERT', 'GUARD']);
const TEXT = {
  ru: { saved: 'Режим решений сохранён.', 'invalid-settings': 'Проверь формат настройки.', 'invalid-enabled': 'Укажи, включена ли передача архитектору.', 'invalid-mode': 'Выбери ручной режим, передачу по таймеру или архитектора.', 'invalid-timeout': 'Укажи целое число минут от 5 до 1440.', 'settings-read-error': 'Не удалось прочитать настройку ожидания.', 'settings-write-error': 'Не удалось сохранить настройку ожидания.' },
  en: { saved: 'Decision mode saved.', 'invalid-settings': 'Check the settings format.', 'invalid-enabled': 'Specify whether architect handoff is enabled.', 'invalid-mode': 'Choose manual, delayed handoff, or architect mode.', 'invalid-timeout': 'Enter a whole number of minutes from 5 to 1440.', 'settings-read-error': 'Could not read the waiting policy.', 'settings-write-error': 'Could not save the waiting policy.' },
};
const validIso = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const error = code => Object.assign(new Error(code), { code });

export function createAttentionSettings({ file, defaultEnabled, defaultAfterMinutes = 240, now = () => Date.now() }) {
  const legacyMinutes = Number(defaultAfterMinutes) > 0 && Number.isFinite(Number(defaultAfterMinutes)) ? Math.round(Number(defaultAfterMinutes)) : 240;
  const defaults = { mode: defaultEnabled === true ? 'after-delay' : 'manual', enabled: defaultEnabled === true, afterMinutes: legacyMinutes, source: 'legacy', activatedAt: null, savedAt: null };
  const read = () => {
    let parsed;
    try { parsed = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); }
    catch (e) { if (e.code === 'ENOENT') return { ...defaults }; throw error('settings-read-error'); }
    if (!parsed || typeof parsed.enabled !== 'boolean' || !Number.isInteger(parsed.afterMinutes) || parsed.afterMinutes < MIN_MINUTES || parsed.afterMinutes > MAX_MINUTES || !validIso(parsed.savedAt) || (parsed.enabled && !validIso(parsed.activatedAt))) throw error('settings-read-error');
    const mode = parsed.mode ?? (parsed.enabled ? 'after-delay' : 'manual');
    if (!MODES.includes(mode) || (mode !== 'manual') !== parsed.enabled) throw error('settings-read-error');
    return { mode, enabled: parsed.enabled, afterMinutes: parsed.afterMinutes, source: 'saved', activatedAt: parsed.enabled ? parsed.activatedAt : null, savedAt: parsed.savedAt };
  };
  const publicStatus = () => {
    let current, lastErrorCode = null;
    try { current = read(); } catch { current = { ...defaults, mode: 'manual', enabled: false }; lastErrorCode = 'settings-read-error'; }
    return { ...current, graceUntil: current.mode === 'after-delay' && current.activatedAt ? new Date(Date.parse(current.activatedAt) + current.afterMinutes * 60_000).toISOString() : null, minMinutes: MIN_MINUTES, maxMinutes: MAX_MINUTES, modes: [...MODES], delegatableKinds: [...DELEGATABLE], incidentKinds: [...INCIDENT_KINDS], ownerOnlyKinds: [...OWNER_ONLY], lastErrorCode };
  };
  const configure = input => {
    const language = input?.language === 'en' ? 'en' : 'ru';
    try {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw error('invalid-settings');
      if (input.mode === undefined && typeof input.enabled !== 'boolean') throw error('invalid-enabled');
      const mode = input.mode ?? (input.enabled ? 'after-delay' : 'manual');
      if (!MODES.includes(mode)) throw error('invalid-mode');
      const enabled = mode !== 'manual';
      if (!Number.isInteger(input.afterMinutes) || input.afterMinutes < MIN_MINUTES || input.afterMinutes > MAX_MINUTES) throw error('invalid-timeout');
      const before = read(), timestamp = new Date(now()).toISOString();
      const activate = enabled && (before.source !== 'saved' || !before.enabled || before.mode !== mode || before.afterMinutes !== input.afterMinutes);
      const next = { version: 2, mode, enabled, afterMinutes: input.afterMinutes, activatedAt: enabled ? activate ? timestamp : before.activatedAt : null, savedAt: timestamp };
      const temp = `${file}.${process.pid}.${crypto.randomBytes(5).toString('hex')}.tmp`;
      try {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(temp, JSON.stringify(next, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
        fs.renameSync(temp, file);
      } catch { try { fs.unlinkSync(temp); } catch {} throw error('settings-write-error'); }
      return { ok: true, attentionPolicy: publicStatus(), message: TEXT[language].saved };
    } catch (e) { const errorCode = TEXT.ru[e.code] ? e.code : 'settings-write-error'; return { ok: false, errorCode, message: TEXT[language][errorCode], attentionPolicy: publicStatus() }; }
  };
  return { publicStatus, configure };
}

export function attentionDecisionEligible(policy, decision, now = Date.now()) {
  const mode = policy.mode ?? (policy.enabled ? 'after-delay' : 'manual');
  const kinds = mode === 'architect' ? [...DELEGATABLE, ...OWNER_ONLY, ...INCIDENT_KINDS] : [...DELEGATABLE, ...INCIDENT_KINDS];
  if (!policy.enabled || mode === 'manual' || policy.lastErrorCode || !kinds.includes(decision?.kind) || typeof decision.id !== 'string' || !/^[\w./-]{1,120}$/.test(decision.id)) return false;
  const since = Date.parse(decision.since);
  if (!Number.isFinite(since)) return false;
  const activation = policy.activatedAt ? Date.parse(policy.activatedAt) : 0;
  return now - Math.max(since, activation) >= (mode === 'architect' ? 0 : policy.afterMinutes * 60_000);
}

// Persist incident identity so a restart or repeated poll does not create a new handoff.
export function createAttentionIncidents({ file, now = () => Date.now() }) {
  let incidents;
  try { incidents = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw error('incident-state-read-error'); incidents = {}; }
  if (!incidents || Array.isArray(incidents) || typeof incidents !== 'object') throw error('incident-state-read-error');
  return lanes => {
    const at = now(), active = new Set(), output = [];
    for (const lane of lanes) {
      const issues = [];
      if (lane.guard) issues.push(['GUARD', 'guard', String(lane.guard)]);
      if (lane.dup > 1) issues.push(['GUARD', 'duplicates', `Lane ${lane.n}: duplicate cycle processes (${lane.dup})`]);
      if (lane.power === 'down') issues.push(['ALERT', 'down', `Lane ${lane.n}: cycle stopped unexpectedly`]);
      else if (lane.state === 'stuck') issues.push(['ALERT', 'stuck', `Lane ${lane.n}: cycle is unresponsive`]);
      for (const [kind, type, what] of issues) {
        const key = `${lane.key}/${lane.n}/${type}`, hash = crypto.createHash('sha256').update(key).digest('hex').slice(0, 16);
        active.add(key);
        let item = incidents[key];
        if (!item || !validIso(item.since) || item.clearedAt && at - item.clearedAt >= 30_000) item = { since: new Date(at).toISOString() };
        item.clearedAt = null; incidents[key] = item;
        output.push({ key: lane.key, id: `VABES-${type.toUpperCase()}-${hash}`, kind, since: item.since, what, recommendation: 'Read the cycle log, diagnose the cause, and choose an allowed recovery without bypassing protections.' });
      }
    }
    for (const [key, item] of Object.entries(incidents)) if (!active.has(key)) {
      if (!item.clearedAt) item.clearedAt = at;
      if (at - item.clearedAt > 7 * 86400_000) delete incidents[key];
    }
    const text = JSON.stringify(incidents, null, 2) + '\n';
    let before = null; try { before = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    if (before !== text && (before !== null || output.length)) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const temp = `${file}.${process.pid}.tmp`;
      fs.writeFileSync(temp, text, { mode: 0o600 }); fs.renameSync(temp, file);
    }
    return output;
  };
}

function appendDurably(file, text) {
  const fd = fs.openSync(file, 'a');
  try { fs.writeFileSync(fd, text, 'utf8'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}

export function appendAttentionHandoff({ key, decision, questionsFile, answersFile, afterMinutes, mode = 'after-delay', stamp, cleanText = value => String(value || '').replace(/[\r\n]+/g, ' ').trim() }, append = appendDurably) {
  const kinds = mode === 'architect' ? [...DELEGATABLE, ...OWNER_ONLY, ...INCIDENT_KINDS] : [...DELEGATABLE, ...INCIDENT_KINDS];
  if (mode === 'manual' || !kinds.includes(decision.kind) || typeof decision.id !== 'string' || !/^[\w./-]{1,120}$/.test(decision.id) || !questionsFile || !answersFile || !fs.existsSync(questionsFile) || !fs.statSync(questionsFile).isFile()) return { handedOff: false, reason: 'no-eligible-target' };
  const marker = `[VABES-OWNER-TIMEOUT:${crypto.createHash('sha256').update(`${key}\0${decision.id}\0${decision.since}`).digest('hex').slice(0, 24)}]`;
  const questions = fs.readFileSync(questionsFile, 'utf8');
  const answers = fs.existsSync(answersFile) ? fs.readFileSync(answersFile, 'utf8') : '';
  const completed = text => text.includes(marker + '\n') || text.includes(marker + '\r\n');
  if (completed(answers)) return { handedOff: true, already: true };
  let recovered = false;
  if (questions.endsWith(marker)) {
    append(questionsFile, '\n');
    recovered = true;
  } else if (!completed(questions)) {
    const prompt = `ASK ARCHITECT · OWNER-TIMEOUT · Read only when this full line ends with a VABES-OWNER-TIMEOUT completion marker. MONEY/ACCESS/PROD/DATA always remain owner decisions. Never invent an owner answer or expand permissions. Triage under the existing ESCALATION rules. CHECK: act only when an allowed workaround exists; otherwise keep waiting for the owner. ALERT/GUARD: diagnose and choose an allowed recovery within your role; do not remove safety checks or spend money. SCOPE/GO/CONFLICT/ARCH: decide within your existing role, append «- <date> · ОТВЕТ АРХИТЕКТОРА · ${decision.id} · <decision>» to .dispatch/OWNER-ANSWERS.md, and update status.json. Owner-sensitive items require your recommendation, not fabricated owner consent. Task: ${decision.id} · ${decision.kind} · ${cleanText(decision.what).slice(0, 160)} · recommendation: ${cleanText(decision.recommendation).slice(0, 160)} · ${mode === 'architect' ? 'architect mode: immediate handoff' : `owner silent > ${afterMinutes} min`} (${stamp}) ${marker}`;
    append(questionsFile, `\n${prompt}\n`);
  } else recovered = true;
  fs.mkdirSync(path.dirname(answersFile), { recursive: true });
  if (answers.endsWith(marker)) { append(answersFile, '\n'); return { handedOff: true, recovered: true }; }
  append(answersFile, `${answers && !answers.endsWith('\n') ? '\n' : ''}- ${stamp} · ТАБЛО: решение ${decision.id} передано архитектору — ${mode === 'architect' ? 'режим архитектора' : `владелец не ответил ${afterMinutes} мин`} (${decision.kind}: ${cleanText(decision.what).slice(0, 120)}) ${marker}\n`);
  return { handedOff: true, recovered };
}
