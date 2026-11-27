// Vabes · мозг и голос совы (W77/W78).
// Gemini отвечает владельцу по живому табло и передаёт поручения оркестратору (архитектор, лейн O);
// ElevenLabs озвучивает ответы. Ключи вводит только владелец в Настройках: они лежат в
// %LOCALAPPDATA%\Vabes\secrets\*.key, наружу (в браузер, логи, доски, Gemini) не уходят никогда.
// Без ключей сова работает локально: доклад по табло + передача команд + голос браузера.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeSpeakEventsMode } from './lib/owl-event-announce-scope.mjs';
import {
  PLANNING_ARCHITECT_CHANNELS,
  PLANNING_DEFAULT_ARCHITECT_CHANNEL,
  evaluatePlanningBillingRoute,
  isCliArchitectChannel,
  isApiArchitectChannel,
  resolveProjectPlanningHeroId,
} from './lib/planning-compose-options.mjs';
import { isMcpPlanningConnector, resolveCliChannelForPlanningConnector, resolveMcpServerId } from './lib/vabes-mcp-connector-id.mjs';
import { runMcpPrimaryWithFailover } from './lib/vabes-connector-executor.mjs';
import {
  createArchitectProviderHealthStore,
  DEFAULT_FAILOVER_ORDER,
  normalizeFailoverOrder,
} from './lib/architect-provider-health.mjs';
import { createClaudeChatSessionBridge } from './lib/claude-chat-session.mjs';
import { planningArchitectVariant } from './lib/meta-architect-authority.mjs';
import { gateArchitectSubscriptionRoute } from './lib/architect-subscription-gate.mjs';
import {
  effectiveLicenseActive,
  licenseDevMarkVisible,
  normalizeLicenseEnforcement,
} from './lib/license/license-observe.mjs';
import { normalizeWebmoonBaseUrl } from './lib/license/webmoon-bridge-adapter.mjs';
import { architectScopePromptLines, resolveArchitectProjectScope } from './lib/planning-architect-scope.mjs';
import { CHIEF_ARCHITECT_THREAD, architectChatProjects, chatThreadIsCanonical, projectFolderUnavailable } from './lib/architect-mcp-env.mjs';
import {
  PLANNING_ROUTE_NOT_CONFIGURED,
  probePlanningArchitectCli,
  runPlanningArchitectCliAsync,
} from './lib/planning-architect-cli.mjs';
import { normalizeArchitectMode } from './lib/architect-cli-mode.mjs';
import { clearOwnerCommandPending, resolveOwnerChatMessage } from './lib/owner-command-router.mjs';
import {
  mergeArchitectProviderProfiles,
  projectProviderProfilesPublic,
  resolveArchitectModelRequest,
  sanitizeProviderProfilesPatch,
} from './lib/architect-provider-models.mjs';
import {
  DEFAULT_REASONING,
  normalizeReasoningSettings,
  reasoningSubscriptionReady,
} from './lib/owl-reasoning-route.mjs';
import crypto from 'node:crypto';
import { normalizeWorkspaceSettings, normalizeHiddenNames, validateProjectsRoot, projectsRootMessage, projectsRootStatus } from './lib/projects-root.mjs';

export const OWL_VERSION = '1.0.0';
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const ELEVEN_BASE = 'https://api.elevenlabs.io';
const DEEPSEEK_BASE = 'https://api.deepseek.com';
// Голоса из каталога Луны (тот же аккаунт ElevenLabs): тёплый женский — по умолчанию для совы.
export const LUNA_VOICES = Object.freeze([
  { id: 'D5RRIJYa9pFwxiSpbGbR', name: 'Victoria — Warm & Cinematic', gender: 'female', language: 'ru', note: 'тёплый, мягкий — голос Луны' },
  { id: 'TzllPtJJYh5Tk7hO9UOX', name: 'Dubai Luxury Narrator — Russian', gender: 'female', language: 'ru', note: 'премиальный рассказчик' },
  { id: 'HO0xRRVNKM5KFlpsrNit', name: 'Kuchka — Cheerful and Inviting', gender: 'male', language: 'ru', note: 'весёлый' },
  { id: 'Vl27Cllkuw8BhyPqus2n', name: 'VASKO — Deep, Warm and Pleasant', gender: 'male', language: 'ru', note: 'глубокий тёплый' },
  { id: 'TUQNWEvVPBLzMBSVDPUA', name: 'Alex Bell — Deep and Confident', gender: 'male', language: 'ru', note: 'уверенный' },
]);
export const ELEVEN_MODELS = Object.freeze([
  { id: 'eleven_flash_v2_5', name: 'Flash v2.5 — быстро и дёшево (≈0,1 с)' },
  { id: 'eleven_v4_turbo', name: 'v4 Turbo — новое поколение, быстро' },
  { id: 'eleven_v4', name: 'v4 — лучшее качество, медленнее' },
  { id: 'eleven_multilingual_v2', name: 'Multilingual v2 — классика' },
]);
const DEFAULTS = Object.freeze({
  gemini: { model: 'gemini-flash-latest', temperature: 0.6, apiEnabled: false },
  deepseek: { model: 'deepseek-chat', balanceManual: '', balance: null },
  voice: {
    provider: 'auto', // auto: ElevenLabs при ключе, иначе голос браузера · elevenlabs · browser · local · off
    model: 'eleven_flash_v2_5', voiceRu: 'D5RRIJYa9pFwxiSpbGbR', voiceEn: 'D5RRIJYa9pFwxiSpbGbR',
    speed: 1.0, stability: 0.45, similarity: 0.8, style: 0.15,
    speakReplies: true, speakEvents: true, speakEventsMode: 'important', dailyChars: 20000,
  },
  forwardDefault: 'vabes',
  licenseActive: false,
  license: { enforcement: 'off', webmoonBaseUrl: null },
  account: { localPassword: false },
  mcp: { enabled: true, privacy: false, primaryConnector: false },
  planning: {
    architectChannel: PLANNING_DEFAULT_ARCHITECT_CHANNEL,
    defaultHero: '01-vabes',
    failover: true,
    failoverOrder: [...DEFAULT_FAILOVER_ORDER],
    providerProfiles: {},
  },
  reasoning: { ...DEFAULT_REASONING, enabled: { ...DEFAULT_REASONING.enabled } },
  ownerCommands: true,
});
const SECRET_RX = /\b\d{8,10}:[A-Za-z0-9_-]{30,}\b|\bsk-[A-Za-z0-9_-]{20,}\b|\bsk_[A-Za-z0-9]{30,}\b|\bAIza[0-9A-Za-z_-]{30,}\b|\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bAKIA[0-9A-Z]{16}\b|\bxox[baprs]-[A-Za-z0-9-]{20,}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----/g;
export const maskOwlSecrets = (s) => String(s ?? '').replace(SECRET_RX, '[SECRET]');
const KEY_RX = /^[A-Za-z0-9_\-.]{20,200}$/;
const VOICE_RX = /^[A-Za-z0-9]{8,40}$/;
const MODEL_RX = /^[A-Za-z0-9._\-]{3,80}$/;
const clamp = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
const oneLine = (s, n = 300) => maskOwlSecrets(String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, n);

/** Preserve paragraphs for planning architect replies; speak path still uses oneLine. */
export function chatText(s, max = 60_000) {
  let t = String(s ?? '');
  t = t.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  t = t.replace(/[\u0000-\u0008\u000b-\u000c\u000e-\u001f]/g, '');
  t = t.replace(/\n{3,}/g, '\n\n').trim();
  t = maskOwlSecrets(t);
  return t.length > max ? t.slice(0, max) : t;
}

export class OwlError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}

const TEXT = {
  ru: {
    noGeminiKey: 'Ключ Gemini не сохранён — отвечаю по табло без нейросети.',
    geminiAuth: 'Gemini отклонил ключ. Проверь его в Настройках → Голос и мозг совы.',
    geminiQuota: 'Gemini упёрся в лимит запросов. Попробуй через минуту.',
    geminiModel: 'Модель Gemini не найдена — выбери другую в настройках.',
    geminiDown: 'Gemini сейчас не отвечает.',
    elevenAuth: 'ElevenLabs отклонил ключ. Проверь его в настройках.',
    elevenQuota: 'На ElevenLabs закончились символы тарифа.',
    elevenVoice: 'Голос не найден в аккаунте ElevenLabs — выбери другой.',
    elevenDown: 'ElevenLabs сейчас не отвечает.',
    dailyLimit: 'Дневной лимит символов озвучки исчерпан — говорю голосом браузера.',
    noElevenKey: 'Ключ ElevenLabs не сохранён.',
    noDeepseekKey: 'Ключ DeepSeek не сохранён.',
    deepseekAuth: 'DeepSeek отклонил ключ. Проверь его в настройках.',
    deepseekDown: 'DeepSeek сейчас не отвечает.',
    saved: 'Сохранено.',
  },
  en: {
    noGeminiKey: 'No Gemini key saved — answering from the board without AI.',
    geminiAuth: 'Gemini rejected the key. Check it in Settings → Owl voice & brain.',
    geminiQuota: 'Gemini hit its rate limit. Try again in a minute.',
    geminiModel: 'Gemini model not found — pick another one in settings.',
    geminiDown: 'Gemini is not responding right now.',
    elevenAuth: 'ElevenLabs rejected the key. Check it in settings.',
    elevenQuota: 'Your ElevenLabs character quota is used up.',
    elevenVoice: 'Voice not found in the ElevenLabs account — pick another one.',
    elevenDown: 'ElevenLabs is not responding right now.',
    dailyLimit: 'Daily voice character limit reached — using the browser voice.',
    noElevenKey: 'No ElevenLabs key saved.',
    noDeepseekKey: 'No DeepSeek key saved.',
    deepseekAuth: 'DeepSeek rejected the key. Check it in settings.',
    deepseekDown: 'DeepSeek is not responding right now.',
    saved: 'Saved.',
  },
};
const tr = (lang, key) => (TEXT[lang] || TEXT.ru)[key] || TEXT.ru[key] || key;

// ---------- доклад по табло (без нейросети) ----------
const PROJECT_ALIASES = [
  [/(^|[^\p{L}])лун(а|е|у|ы|ой|ою)?($|[^\p{L}])|\bluna\b/iu, 'luna'],
  [/web\s*moon|вебмун|веб\s*мун/iu, 'webmoon'],
  [/red\s*hub|ред\s*хаб|редхаб|redhub/iu, 'redhub'],
  [/vabes|vibes|вайб[еи]?с|вабес/iu, 'vabes'],
];
export function resolveProject(value, projects, fallback) {
  const keys = new Set(projects.map((p) => p.key));
  const v = String(value || '').trim();
  if (keys.has(v)) return v;
  const byName = projects.find((p) => v && String(p.name || '').toLowerCase() === v.toLowerCase());
  if (byName) return byName.key;
  for (const [rx, key] of PROJECT_ALIASES) if (rx.test(v) && keys.has(key)) return key;
  if (keys.has(fallback)) return fallback;
  return projects[0] ? projects[0].key : null;
}

const hhmm = (t, lang) => { try { return new Date(t).toLocaleTimeString(lang === 'en' ? 'en-GB' : 'ru-RU', { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
const plural = (n, one, few, many) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? many : b > 1 && b < 5 ? few : b === 1 ? one : many; };

export function boardDigest(S, lang = 'ru', commands = []) {
  if (!S) return lang === 'en' ? 'Board data is unavailable.' : 'Данные табло недоступны.';
  const en = lang === 'en'; const L = [];
  const s = S.summary || {}; const m = S.machine || {};
  L.push(`${en ? 'Now' : 'Сейчас'}: ${hhmm(S.now || Date.now(), lang)}. ${en ? 'Cycles' : 'Циклы'}: ${en ? 'working' : 'работают'} ${s.working || 0}, ${en ? 'idle' : 'ждут задач'} ${s.idle || 0}, ${en ? 'daily cap' : 'на дневном лимите'} ${s.cap || 0}, ${en ? 'stopped' : 'остановлены'} ${s.stopped || 0}, ${en ? 'stuck' : 'зависли'} ${s.stuck || 0}.`);
  if (m.ramFreeGB != null) L.push(`${en ? 'Computer' : 'Компьютер'}: RAM ${m.ramFreeGB}/${m.ramTotalGB} GB ${en ? 'free' : 'свободно'}, CPU ${m.cpu ?? '?'}%.`);
  if (s.releasesToday != null) L.push(`${en ? 'Today' : 'Сегодня'}: ${en ? 'releases' : 'выпусков'} ${s.releasesToday}, ${en ? 'blocks' : 'блоков'} ${s.blockedToday || 0}, ${en ? 'work units' : 'единиц работы'} ${s.unitsToday || 0}.`);
  L.push(en ? 'LANES:' : 'ЦИКЛЫ:');
  for (const l of (S.lanes || []).slice(0, 40)) {
    const task = l.task ? `${l.task.item || l.task.block || ''} ${l.task.label || ''}${l.task.title ? ' — ' + l.task.title : ''}`.trim() : '';
    const last = l.lastResult ? `${l.lastResult.label || l.lastResult.type || ''} ${l.lastResult.item || ''} (${hhmm(l.lastResult.t, lang)})` : '';
    L.push(`- №${l.n} ${l.project} · ${l.lane}${l.vendor ? ' (' + l.vendor + ')' : ''}: ${l.state}${l.note ? ', ' + l.note : ''}${task ? ' · ' + (en ? 'task' : 'задача') + ': ' + task : ''}${last ? ' · ' + (en ? 'last' : 'последнее') + ': ' + last : ''}`);
  }
  const open = (S.decisions || []).filter((d) => !d.answered);
  L.push(`${en ? 'DECISIONS WAITING FOR THE OWNER' : 'РЕШЕНИЯ ЖДУТ ВЛАДЕЛЬЦА'}: ${open.length}`);
  for (const d of open.slice(0, 8)) L.push(`- [${d.project}] ${d.id}: ${String(d.what || d.text || '').slice(0, 220)}${d.recommendation ? ' · ' + (en ? 'recommendation' : 'рекомендация') + ': ' + String(d.recommendation).slice(0, 140) : ''}`);
  const att = S.attention || [];
  if (att.length) { L.push(`${en ? 'ALERTS' : 'ТРЕВОГИ'}: ${att.length}`); for (const a of att.slice(0, 6)) L.push(`- ${a.level} · ${a.who}: ${String(a.text || '').slice(0, 160)}`); }
  const neck = S.bottlenecks || [];
  if (neck.length) { L.push(en ? 'BOTTLENECKS:' : 'УЗКИЕ МЕСТА:'); for (const b of neck.slice(0, 5)) L.push(`- ${String(b.text || '').slice(0, 180)}`); }
  const rel = S.releasesToday || [];
  if (rel.length) { L.push(en ? 'LATEST RELEASES:' : 'ПОСЛЕДНИЕ ВЫПУСКИ:'); for (const r of rel.slice(0, 5)) L.push(`- ${hhmm(r.t, lang)} ${r.project} · ${r.item || ''} ${String(r.text || '').slice(0, 100)}`); }
  const blk = S.blockedToday || [];
  if (blk.length) { L.push(en ? 'LATEST BLOCKS:' : 'ПОСЛЕДНИЕ БЛОКИ:'); for (const r of blk.slice(0, 3)) L.push(`- ${hhmm(r.t, lang)} ${r.project} · ${r.item || ''} ${String(r.text || '').slice(0, 100)}`); }
  const feed = S.feed || [];
  if (feed.length) { L.push(en ? 'RECENT EVENTS:' : 'ПОСЛЕДНИЕ СОБЫТИЯ:'); for (const r of feed.slice(0, 10)) L.push(`- ${hhmm(r.t, lang)} №${r.n} ${r.project} ${r.lane}: ${r.label || r.type} ${r.item || ''} ${String(r.text || '').slice(0, 90)}`); }
  if (commands.length) {
    L.push(en ? 'OWNER COMMANDS TO THE ARCHITECT:' : 'КОМАНДЫ ВЛАДЕЛЬЦА АРХИТЕКТОРУ:');
    for (const c of commands.slice(0, 6)) L.push(`- ${c.at} ${c.id} [${c.project}] «${String(c.text).slice(0, 140)}» → ${c.reply ? (en ? 'architect replied: ' : 'ответ архитектора: ') + String(c.reply.text).slice(0, 160) : (en ? 'waiting for the architect' : 'ждёт архитектора')}`);
  }
  return maskOwlSecrets(L.join('\n')).slice(0, 12000);
}

const STATUS_Q = /что\s+(происходит|нового|там|сейчас|по\s+циклам|случилось)|статус|как\s+(дела|идёт|идет|там)|доклад|доложи|отч[её]т|обстановк|сводк|what'?s\s+(up|new|happening|going on)|status|report|how\s+(is|are)\s+(it|things)|update me/i;
const DECISION_Q = /ждёт\s+меня|ждет\s+меня|решени|вопрос[ыа]?\s+(ко\s+мне|для\s+меня)|мои\s+вопросы|what\s+do\s+you\s+need|waiting\s+for\s+me|decisions?/i;
const ALERT_Q = /слома|ошибк|трево|проблем|упал|завис|красн|alert|broken|error|problem|stuck|fail/i;
const RELEASE_Q = /выпуск|релиз|выпустил|release|shipped/i;
// Без нейросети передаём только явное обращение: «передай архитектору: …», «архитектору: …», «команда: …».
const FORWARD_Q = /^\s*(?:(?:передай|перешли|скажи|сообщи|поручи|напиши)\s+(?:архитектору|оркестратору|агенту|циклам)|архитектору|оркестратору|команда|поручение|задача\s+архитектору)(?=$|[^\p{L}])[\s,:—-]*/iu;
const FORWARD_Q_EN = /^\s*(?:(?:tell|forward\s+to|ask|instruct)\s+(?:the\s+)?(?:architect|orchestrator)|command|to\s+the\s+architect)\b[\s,:—-]*/i;

const endDot = (s) => { const x = String(s || '').trim(); return !x || /[.!?…»)]$/.test(x) ? x : x + '.'; };
export function localAnswer(text, S, lang = 'ru', commands = []) {
  const en = lang === 'en'; const q = String(text || '');
  const s = (S && S.summary) || {};
  const open = ((S && S.decisions) || []).filter((d) => !d.answered);
  const working = ((S && S.lanes) || []).filter((l) => l.state === 'working');
  const byProject = new Map();
  for (const l of working) { const name = l.letter === 'O' || /все проекты|all projects/i.test(String(l.project)) ? (en ? 'architect' : 'архитектор') : l.project; const g = byProject.get(name) || { n: 0, items: [] }; g.n++; const it = l.task && (l.task.item || l.task.block); if (it && g.items.length < 2) g.items.push(it); byProject.set(name, g); }
  const workLine = [...byProject.entries()].map(([name, g]) => `${name} ×${g.n}${g.items.length ? ' (' + g.items.join(', ') + ')' : ''}`).join(', ');
  const workSpeak = [...byProject.entries()].map(([name, g]) => `${name} — ${g.n}`).join(', ');
  const first = open[0] ? String(open[0].what || open[0].text || open[0].id).slice(0, 140) : '';
  const decLine = open.length ? (en ? `${open.length} decision${open.length > 1 ? 's' : ''} wait for you; first: ${first}` : `Ждут тебя: ${open.length} ${plural(open.length, 'решение', 'решения', 'решений')}; первое — ${first}`) : (en ? 'Nothing waits for you.' : 'Тебя ничего не ждёт.');
  const decSpeak = open.length ? (en ? `${open.length} decision${open.length > 1 ? 's' : ''} wait for you.` : `Тебя ждут ${open.length} ${plural(open.length, 'решение', 'решения', 'решений')}.`) : (en ? 'Nothing waits for you.' : 'Тебя ничего не ждёт.');
  const att = (S && S.attention) || [];
  const attLine = att.length ? (en ? `Alerts: ${att.length}; top — ${att[0].who}: ${String(att[0].text).slice(0, 120)}` : `Тревог: ${att.length}; главная — ${att[0].who}: ${String(att[0].text).slice(0, 120)}`) : (en ? 'No alerts.' : 'Тревог нет.');
  const attSpeak = att.length ? (en ? `Alerts: ${att.length}, the main one — ${String(att[0].text).split(/[—:]/)[0].trim()}.` : `Тревог ${att.length}, главная — ${String(att[0].text).split(/[—:]/)[0].trim()}.`) : (en ? 'No alerts.' : 'Тревог нет.');
  const relN = s.releasesToday || 0;
  let reply; let speak; let mood = 'calm';
  if (!S) { reply = en ? 'The board is not responding — I cannot see the cycles right now.' : 'Табло не отвечает — сейчас не вижу циклы.'; mood = 'thinking'; }
  else if (DECISION_Q.test(q)) { reply = endDot(decLine) + (open.length > 1 ? (en ? ' Open «Decisions» to answer.' : ' Ответить можно в разделе «Решения».') : ''); speak = decSpeak; mood = open.length ? 'attention' : 'happy'; }
  else if (ALERT_Q.test(q)) { reply = endDot(attLine) + ((S.bottlenecks || [])[0] ? ' ' + endDot(String(S.bottlenecks[0].text).slice(0, 160)) : ''); speak = attSpeak; mood = att.length ? 'alert' : 'happy'; }
  else if (RELEASE_Q.test(q)) { const last = (S.releasesToday || [])[0]; reply = en ? `Releases today: ${relN}${last ? `; latest — ${last.project} ${last.item || ''} at ${hhmm(last.t, lang)}` : ''}.` : `Выпусков сегодня: ${relN}${last ? `; последний — ${last.project} ${last.item || ''} в ${hhmm(last.t, lang)}` : ''}.`; speak = en ? `Releases today: ${relN}.` : `Выпусков сегодня: ${relN}.`; mood = relN ? 'happy' : 'calm'; }
  else if (STATUS_Q.test(q) || !q.trim()) {
    reply = en
      ? `Working now: ${s.working || 0} cycles${workLine ? ' — ' + workLine : ''}. ${endDot(decLine)} ${endDot(attLine)} Releases today: ${relN}.`
      : `Сейчас работают ${s.working || 0} ${plural(s.working || 0, 'цикл', 'цикла', 'циклов')}${workLine ? ': ' + workLine : ''}. ${endDot(decLine)} ${endDot(attLine)} Выпусков сегодня: ${relN}.`;
    speak = en ? `${s.working || 0} cycles are working${workSpeak ? ': ' + workSpeak : ''}. ${decSpeak} ${attSpeak} Releases today: ${relN}.` : `Работают ${s.working || 0} ${plural(s.working || 0, 'цикл', 'цикла', 'циклов')}${workSpeak ? ': ' + workSpeak : ''}. ${decSpeak} ${attSpeak} Выпусков сегодня: ${relN}.`;
    mood = att.some((a) => a.level === 'red') ? 'alert' : open.length ? 'attention' : 'calm';
  } else {
    reply = en
      ? 'With the subscription route I understand status questions and explicit commands. For an instruction, start with «Tell the architect:» — I will pass it on word for word.'
      : 'При маршруте подписки я понимаю вопросы о состоянии и явные команды. Для поручения — начни с «Передай архитектору:», передам слово в слово.';
    return { reply, speak: reply, mood: 'thinking', forwardSuggested: true };
  }
  const pending = commands.filter((c) => !c.reply).length;
  if (pending && STATUS_Q.test(q)) { const add = en ? ` Commands waiting for the architect: ${pending}.` : ` Команд у архитектора в работе: ${pending}.`; reply += add; speak = (speak || '') + add; }
  return { reply: maskOwlSecrets(reply), speak: maskOwlSecrets(speak || reply), mood };
}

export function explicitForward(text) {
  const q = String(text || '');
  const m = q.match(FORWARD_Q) || q.match(FORWARD_Q_EN);
  if (!m) return null;
  const rest = q.slice(m[0].length).trim();
  return rest.length >= 3 ? rest : null;
}

// ---------- системная инструкция Gemini ----------
const PLANNING_ARCHITECT_ADDENDUM = {
  ru: [
    'РЕЖИМ ПЛАНИРОВАНИЯ ПРОЕКТА: ты выступаешь как архитектор-консультант в чате «Планирование».',
    'Отвечай развёрнуто по идеям, модулям, рискам и границам; не ограничивайся сводкой табло.',
    'forward=false, если владелец просто обсуждает, уточняет план или прислал документ для разбора.',
    'forward=true только при явной просьбе передать поручение архитектору-агенту (лейн O) или сформулировать команду на исполнение.',
  ].join('\n'),
  en: [
    'PROJECT PLANNING MODE: you act as the architect advisor in the Planning chat.',
    'Answer substantively about ideas, modules, risks, and scope — not only board status.',
    'forward=false when the owner is brainstorming or sent a document for review.',
    'forward=true only when they explicitly ask to pass a command to architect lane O.',
  ].join('\n'),
};

export function systemPrompt(lang, projects, digest, { planning = false, focusProject = null, architectScopeLines = [], projectSystemPrompt = '' } = {}) {
  const list = projects.map((p) => `${p.key} (${p.name})`).join(', ');
  const focusKey = focusProject ? String(focusProject).trim() : '';
  return [
    'Ты — Сова, голос и глаза платформы Vabes. Владелец — Алекс. Ты следишь за циклами AI-разработки (Codex, Claude, Cursor) во всех его проектах и докладываешь ему.',
    'Характер: тёплая, внимательная, спокойная, с лёгким юмором; говоришь коротко и по делу, как живой ассистент. Обращаешься на «ты».',
    `Отвечай на языке последнего сообщения владельца (сейчас интерфейс: ${lang === 'en' ? 'English' : 'русский'}).`,
    'Опирайся ТОЛЬКО на данные табло ниже. Нет данных — так и скажи, ничего не выдумывай: ни задач, ни чисел, ни сроков.',
    'Ты сама ничего не запускаешь и не меняешь. Если владелец даёт поручение, информацию для команды, просит что-то сделать, изменить, проверить, ускорить или передать — это команда оркестратору (архитектор-агент): поставь forward=true, project — ключ проекта, command — чёткая самодостаточная формулировка поручения для архитектора (сохрани смысл, имена, цифры и сроки владельца; без секретов). В reply подтверди, что передала, и коротко повтори суть.',
    'Вопросы «что происходит», «что ждёт меня», «что сломалось» и т.п. — это не команды: forward=false, ответь по табло.',
    `Проекты (ключи): ${list}. Если проект неясен — выбери самый подходящий по смыслу; про сову, табло и Vabes — vabes.`,
    'reply — 1–4 предложения для экрана, можно номера циклов и задач. speak — то же короче (до 2 предложений) для озвучки: без номеров коммитов, ссылок, эмодзи и скобок.',
    'mood: calm — всё спокойно; happy — хорошие новости; thinking — не хватает данных; attention — ждут решения владельца; alert — тревоги/поломки.',
    'Никогда не повторяй ключи, токены и пароли, даже если владелец их прислал.',
    '',
  ...(planning ? ['', lang === 'en' ? PLANNING_ARCHITECT_ADDENDUM.en : PLANNING_ARCHITECT_ADDENDUM.ru] : []),
    ...(planning && architectScopeLines.length ? ['', ...architectScopeLines] : []),
    ...(planning && focusKey
      ? [
          '',
          lang === 'en'
            ? `PLANNING UI PROJECT: ${focusKey}. JSON field "project" must be ${focusKey} unless the owner explicitly names another project in this message.`
            : `ПРОЕКТ В ИНТЕРФЕЙСЕ ПЛАНИРОВАНИЯ: ${focusKey}. Поле JSON "project" — ${focusKey}, если владелец в этом сообщении явно не назвал другой проект.`,
        ]
      : []),
    ...(String(projectSystemPrompt || '').trim()
      ? [
          '',
          lang === 'en' ? 'PROJECT RULES (owner-configured):' : 'ПРАВИЛА ПРОЕКТА (настроены владельцем):',
          String(projectSystemPrompt).trim().slice(0, 12000),
        ]
      : []),
    '',
    'ДАННЫЕ ТАБЛО (живые, только факты):',
    digest,
  ].join('\n');
}
const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    speak: { type: 'STRING' },
    forward: { type: 'BOOLEAN' },
    project: { type: 'STRING' },
    command: { type: 'STRING' },
    mood: { type: 'STRING', enum: ['calm', 'happy', 'thinking', 'attention', 'alert'] },
  },
  required: ['reply', 'forward'],
};

/** Pull a string field from truncated or raw Gemini JSON text when full parse failed. */
export function extractJsonStringField(text, field) {
  const f = String(field || '').trim();
  const raw = String(text || '');
  if (!f || !raw.includes(`"${f}"`)) return '';
  const rx = new RegExp(`"${f}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`);
  const m = raw.match(rx);
  if (!m) return '';
  try {
    return JSON.parse(`"${m[1]}"`);
  } catch {
    return m[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').trim();
  }
}

export function coalesceGeminiReplyText(parsed, rawText) {
  let reply = oneLine(parsed?.reply || parsed?.speak || '', 1200);
  if (!reply.trim()) reply = oneLine(extractJsonStringField(rawText, 'reply') || extractJsonStringField(rawText, 'speak'), 1200);
  const raw = String(rawText || '').trim();
  if (!reply.trim() && raw.startsWith('{')) {
    try {
      const o = JSON.parse(raw);
      if (o && typeof o === 'object') reply = oneLine(o.reply || o.speak || '', 1200);
    } catch {
      if (/"reply"\s*:/.test(raw)) reply = oneLine(extractJsonStringField(raw, 'reply') || extractJsonStringField(raw, 'speak'), 1200);
    }
  }
  if (!reply.trim() && raw.startsWith('{') && /"project"\s*:/.test(raw)) return '';
  return reply;
}

export function parseGeminiReply(json) {
  const cand = json && Array.isArray(json.candidates) ? json.candidates[0] : null;
  if (!cand) {
    const block = json && json.promptFeedback && json.promptFeedback.blockReason;
    return { reply: block ? 'Не могу ответить на это.' : '', forward: false, empty: !block };
  }
  const parts = (cand.content && cand.content.parts) || [];
  const text = parts.filter((p) => p && !p.thought && typeof p.text === 'string').map((p) => p.text).join('').trim();
  let out = null;
  try { out = JSON.parse(text); } catch {
    const m = text.match(/\{[\s\S]*\}/); if (m) { try { out = JSON.parse(m[0]); } catch {} }
  }
  if (!out || typeof out !== 'object') out = { reply: text, forward: false };
  const reply = coalesceGeminiReplyText(out, text);
  const speak = oneLine(out.speak || out.reply || reply || '', 400);
  return {
    reply: reply || speak,
    speak,
    forward: out.forward === true && !!String(out.command || '').trim(),
    project: oneLine(out.project, 40),
    command: oneLine(out.command, 800),
    mood: ['calm', 'happy', 'thinking', 'attention', 'alert'].includes(out.mood) ? out.mood : 'calm',
    truncated: cand.finishReason === 'MAX_TOKENS',
  };
}

// ---------- сама «сова» ----------
export function createOwlBrain(options) {
  const { dir, getStatus, projects, forward, readCommands, log = () => {} } = options;
  const projectFolders = typeof options.projectFolders === 'function' ? options.projectFolders : () => [];
  const claudeChatSessions = options.claudeChatBridge
    || createClaudeChatSessionBridge(dir, fs, { externalOpen: options.externalOpen });
  const fetchImpl = options.fetch || globalThis.fetch;
  const env = options.env || process.env;
  const now = options.now || (() => Date.now());
  const providerHealth = createArchitectProviderHealthStore({ owlDir: dir, now });
  const SETFILE = path.join(dir, 'owl.json');
  const USAGEFILE = path.join(dir, 'owl-usage.json');
  const SECDIR = path.join(dir, 'secrets');
  const KEYFILE = {
    gemini: path.join(SECDIR, 'gemini.key'),
    eleven: path.join(SECDIR, 'elevenlabs.key'),
    deepseek: path.join(SECDIR, 'deepseek.key'),
  };
  const cache = new Map(); let cacheBytes = 0;
  const ownerCommandPending = new Map();
  let voicesCache = null; let modelsCache = null; let deepseekBalanceCache = null;
  let resolvedModel = null; let lastError = { gemini: null, eleven: null, deepseek: null };

  const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
  const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(v, null, 2)); fs.renameSync(tmp, f); };
  function settings() {
    const raw = readJson(SETFILE, {}) || {};
    const voice = { ...DEFAULTS.voice, ...(raw.voice || {}) };
    voice.speakEventsMode = normalizeSpeakEventsMode(voice);
    voice.speakEvents = voice.speakEventsMode !== 'off';
    const architectChannel = String(raw.planning?.architectChannel || DEFAULTS.planning.architectChannel).toLowerCase();
    const allowedChannel = PLANNING_ARCHITECT_CHANNELS.some((c) => c.id === architectChannel);
    const failoverOrder = normalizeFailoverOrder(raw.planning?.failoverOrder || DEFAULTS.planning.failoverOrder);
    const providerProfiles = mergeArchitectProviderProfiles(
      raw.planning?.providerProfiles && typeof raw.planning.providerProfiles === 'object'
        ? raw.planning.providerProfiles
        : DEFAULTS.planning.providerProfiles,
    );
    const planning = {
      architectChannel: allowedChannel ? architectChannel : DEFAULTS.planning.architectChannel,
      defaultHero: String(raw.planning?.defaultHero || DEFAULTS.planning.defaultHero).trim() || DEFAULTS.planning.defaultHero,
      failover: raw.planning?.failover !== false,
      failoverOrder,
      providerProfiles,
    };
    const reasoning = normalizeReasoningSettings({
      ...(raw.reasoning || {}),
      channel: planning.architectChannel,
    });
    const mcpRaw = raw.mcp && typeof raw.mcp === 'object' ? raw.mcp : {};
    return {
      gemini: { ...DEFAULTS.gemini, ...(raw.gemini || {}), apiEnabled: raw.gemini?.apiEnabled === true },
      deepseek: { ...DEFAULTS.deepseek, ...(raw.deepseek || {}) },
      voice,
      forwardDefault: raw.forwardDefault || DEFAULTS.forwardDefault,
      licenseActive: raw.licenseActive === true,
      license: {
        enforcement: normalizeLicenseEnforcement(raw.license?.enforcement),
        webmoonBaseUrl: normalizeWebmoonBaseUrl(raw.license?.webmoonBaseUrl),
      },
      mcp: {
        enabled: mcpRaw.enabled !== false,
        privacy: mcpRaw.privacy === true,
        primaryConnector: mcpRaw.primaryConnector === true,
      },
      planning,
      reasoning,
      workspace: normalizeWorkspaceSettings(raw.workspace),
      chat: { serviceV2: raw.chat?.serviceV2 === true },
      account: { localPassword: raw.account?.localPassword === true },
      ownerCommands: raw.ownerCommands !== false,
    };
  }
  function keyOf(kind) {
    try { const k = fs.readFileSync(KEYFILE[kind], 'utf8').trim(); if (KEY_RX.test(k)) return { key: k, source: 'file', at: fs.statSync(KEYFILE[kind]).mtimeMs }; } catch {}
    let e = null;
    if (kind === 'gemini') e = env.GEMINI_API_KEY || env.GOOGLE_API_KEY || env.GOOGLE_GENERATIVE_AI_API_KEY;
    else if (kind === 'eleven') e = env.ELEVENLABS_API_KEY || env.XI_API_KEY;
    else if (kind === 'deepseek') e = env.DEEPSEEK_API_KEY;
    if (e && KEY_RX.test(String(e).trim())) return { key: String(e).trim(), source: 'env', at: null };
    return null;
  }
  function usage() {
    const day = new Date(now()).toISOString().slice(0, 10);
    const u = readJson(USAGEFILE, {}) || {};
    return u.day === day ? u : { day, ttsChars: 0, ttsCalls: 0, geminiCalls: 0 };
  }
  function bump(field, n = 1) { try { const u = usage(); u[field] = (u[field] || 0) + n; writeJson(USAGEFILE, u); } catch {} }
  function projectList() { try { return (projects() || []).map((p) => ({ key: p.key, name: p.name || p.key })); } catch { return []; } }
  function projectRecord(key) {
    const k = String(key || '').trim();
    return (projects() || []).find((p) => p.key === k) || null;
  }
  function commands(limit = 8) { try { return (readCommands && readCommands(limit)) || []; } catch { return []; } }

  function publicStatus() {
    const s = settings(); const g = keyOf('gemini'); const e = keyOf('eleven'); const d = keyOf('deepseek'); const u = usage();
    return {
      version: OWL_VERSION,
      gemini: { configured: !!g, apiEnabled: s.gemini.apiEnabled, source: g ? g.source : null, savedAt: g && g.at ? g.at : null, model: s.gemini.model, activeModel: resolvedModel || s.gemini.model, lastError: lastError.gemini },
      deepseek: {
        configured: !!d,
        source: d ? d.source : null,
        savedAt: d && d.at ? d.at : null,
        model: s.deepseek.model,
        balance: s.deepseek.balance || null,
        balanceManual: oneLine(s.deepseek.balanceManual || '', 80) || null,
        lastError: lastError.deepseek,
      },
      eleven: { configured: !!e, source: e ? e.source : null, savedAt: e && e.at ? e.at : null, lastError: lastError.eleven },
      voice: { ...s.voice },
      forwardDefault: s.forwardDefault,
      licenseActive: effectiveLicenseActive(s),
      license: { ...s.license },
      licenseDevMark: licenseDevMarkVisible(s),
      mcp: { ...s.mcp },
      planning: {
        architectChannel: s.planning.architectChannel,
        defaultHero: s.planning.defaultHero,
        failover: s.planning.failover !== false,
        failoverOrder: [...s.planning.failoverOrder],
        providerProfiles: projectProviderProfilesPublic(s.planning.providerProfiles),
      },
      providers: providerHealth.publicProjection().providers,
      reasoning: {
        ...s.reasoning,
        subscriptionReady: reasoningSubscriptionReady(s.reasoning, s.reasoning.lastProbe),
      },
      usage: { day: u.day, ttsChars: u.ttsChars || 0, ttsCalls: u.ttsCalls || 0, geminiCalls: u.geminiCalls || 0 },
      lunaVoices: LUNA_VOICES, elevenModels: ELEVEN_MODELS,
      projects: projectList(),
      workspace: (() => { try { return projectsRootStatus(s.workspace, projectFolders()); } catch { return projectsRootStatus(s.workspace, []); } })(),
      commands: commands(8),
    };
  }

  function save(body) {
    const cur = readJson(SETFILE, {}) || {};
    const next = {
      gemini: { ...(cur.gemini || {}) },
      deepseek: { ...(cur.deepseek || {}) },
      voice: { ...(cur.voice || {}) },
      forwardDefault: cur.forwardDefault,
      licenseActive: cur.licenseActive === true,
      license: {
        enforcement: normalizeLicenseEnforcement(cur.license?.enforcement ?? DEFAULTS.license.enforcement),
      },
      mcp: { ...DEFAULTS.mcp, ...(cur.mcp || {}) },
      planning: { ...DEFAULTS.planning, ...(cur.planning || {}) },
      reasoning: normalizeReasoningSettings({ ...DEFAULT_REASONING, ...(cur.reasoning || {}) }),
      workspace: normalizeWorkspaceSettings(cur.workspace),
    };
    const lang = body.lang === 'en' ? 'en' : 'ru';
    for (const [field, kind] of [['geminiKey', 'gemini'], ['elevenKey', 'eleven'], ['deepseekKey', 'deepseek']]) {
      if (body[field] == null || body[field] === '') continue;
      const k = String(body[field]).trim();
      if (!KEY_RX.test(k)) throw new OwlError('invalid-key', lang === 'en' ? 'The key format looks wrong — paste the whole key without spaces.' : 'Формат ключа не похож на ключ — вставь его целиком, без пробелов.');
      fs.mkdirSync(SECDIR, { recursive: true });
      fs.writeFileSync(KEYFILE[kind], k + '\n', { mode: 0o600 });
      lastError[kind] = null;
      if (kind === 'gemini') { resolvedModel = null; modelsCache = null; } else if (kind === 'eleven') { voicesCache = null; } else { deepseekBalanceCache = null; }
      log(`owl: ${kind} key saved (${k.length} chars)`);
    }
    for (const [flag, kind] of [['clearGemini', 'gemini'], ['clearEleven', 'eleven'], ['clearDeepseek', 'deepseek']]) {
      if (body[flag] === true) {
        try { fs.renameSync(KEYFILE[kind], KEYFILE[kind] + '.removed-' + new Date(now()).toISOString().replace(/[:.]/g, '-')); } catch {}
        lastError[kind] = null;
        if (kind === 'deepseek') next.deepseek.balance = null;
        log(`owl: ${kind} key removed by owner`);
      }
    }
    const g = body.gemini || {}; const ds = body.deepseek || {}; const v = body.voice || {};
    if (g.apiEnabled != null) next.gemini.apiEnabled = g.apiEnabled === true;
    if (g.model != null) { const m = String(g.model).trim(); if (!MODEL_RX.test(m)) throw new OwlError('invalid-model', lang === 'en' ? 'Invalid Gemini model id.' : 'Неверное имя модели Gemini.'); next.gemini.model = m; resolvedModel = null; }
    if (g.temperature != null) next.gemini.temperature = clamp(g.temperature, 0, 1.5, DEFAULTS.gemini.temperature);
    if (ds.model != null) {
      const m = String(ds.model).trim();
      if (!MODEL_RX.test(m)) throw new OwlError('invalid-model', lang === 'en' ? 'Invalid DeepSeek model id.' : 'Неверное имя модели DeepSeek.');
      next.deepseek.model = m;
    }
    if (ds.balanceManual != null) next.deepseek.balanceManual = oneLine(ds.balanceManual, 80);
    if (v.provider != null) { if (!['auto', 'elevenlabs', 'browser', 'local', 'off'].includes(v.provider)) throw new OwlError('invalid-provider', 'provider'); next.voice.provider = v.provider; }
    if (v.model != null) { const m = String(v.model).trim(); if (!MODEL_RX.test(m)) throw new OwlError('invalid-model', lang === 'en' ? 'Invalid voice model id.' : 'Неверное имя модели голоса.'); next.voice.model = m; }
    for (const f of ['voiceRu', 'voiceEn']) if (v[f] != null) { const id = String(v[f]).trim(); if (!VOICE_RX.test(id)) throw new OwlError('invalid-voice', lang === 'en' ? 'Invalid voice id.' : 'Неверный ID голоса.'); next.voice[f] = id; }
    if (v.speed != null) next.voice.speed = clamp(v.speed, 0.7, 1.2, 1);
    if (v.stability != null) next.voice.stability = clamp(v.stability, 0, 1, DEFAULTS.voice.stability);
    if (v.similarity != null) next.voice.similarity = clamp(v.similarity, 0, 1, DEFAULTS.voice.similarity);
    if (v.style != null) next.voice.style = clamp(v.style, 0, 1, DEFAULTS.voice.style);
    if (v.dailyChars != null) next.voice.dailyChars = Math.round(clamp(v.dailyChars, 0, 1000000, DEFAULTS.voice.dailyChars));
    for (const f of ['speakReplies', 'speakEvents']) if (v[f] != null) next.voice[f] = v[f] === true;
    if (v.speakEventsMode != null) {
      const m = String(v.speakEventsMode);
      if (!['off', 'important', 'all'].includes(m)) {
        throw new OwlError('invalid-speak-events', lang === 'en' ? 'Invalid event voice mode.' : 'Неверный режим озвучки событий.');
      }
      next.voice.speakEventsMode = m;
      next.voice.speakEvents = m !== 'off';
    }
    if (body.forwardDefault != null) next.forwardDefault = resolveProject(body.forwardDefault, projectList(), DEFAULTS.forwardDefault);
    if (body.licenseActive != null) next.licenseActive = body.licenseActive === true;
    if (body.license && typeof body.license === 'object' && body.license.enforcement != null) {
      next.license = { ...next.license, enforcement: normalizeLicenseEnforcement(body.license.enforcement) };
    }
    if (body.mcp && typeof body.mcp === 'object') {
      const m = body.mcp;
      next.mcp = {
        ...next.mcp,
        ...(m.enabled != null ? { enabled: m.enabled === true } : {}),
        ...(m.privacy != null ? { privacy: m.privacy === true } : {}),
        ...(m.primaryConnector != null ? { primaryConnector: m.primaryConnector === true } : {}),
      };
    }
    if (body.planning && body.planning.architectChannel != null) {
      const ch = String(body.planning.architectChannel).trim().toLowerCase();
      if (!PLANNING_ARCHITECT_CHANNELS.some((c) => c.id === ch)) {
        throw new OwlError('invalid-channel', lang === 'en' ? 'Unknown architect channel.' : 'Неизвестный канал архитектора.');
      }
      next.planning = { ...(next.planning || {}), architectChannel: ch };
      next.reasoning = { ...normalizeReasoningSettings(next.reasoning), channel: ch };
    }
    if (body.planning && body.planning.defaultHero != null) {
      const hero = String(body.planning.defaultHero).trim();
      if (!/^[0-9]{2}-[a-z]+$/.test(hero)) {
        throw new OwlError('invalid-hero', lang === 'en' ? 'Invalid planning hero id.' : 'Неверный id персонажа.');
      }
      next.planning = { ...(next.planning || {}), defaultHero: hero };
    }
    if (body.planning && body.planning.failover != null) {
      next.planning = { ...(next.planning || {}), failover: body.planning.failover !== false };
    }
    if (body.planning && body.planning.failoverOrder != null) {
      next.planning = { ...(next.planning || {}), failoverOrder: normalizeFailoverOrder(body.planning.failoverOrder) };
    }
    if (body.planning && body.planning.providerProfiles != null) {
      const sanitized = sanitizeProviderProfilesPatch(body.planning.providerProfiles, lang);
      if (!sanitized.ok) throw new OwlError('invalid-provider-models', sanitized.message);
      if (sanitized.profiles) {
        next.planning = { ...(next.planning || {}), providerProfiles: sanitized.profiles };
      }
    }
    if (body.reasoning && typeof body.reasoning === 'object') {
      const r = body.reasoning;
      const merged = normalizeReasoningSettings({
        ...next.reasoning,
        ...r,
        enabled: { ...next.reasoning.enabled, ...(r.enabled || {}) },
      });
      if (r.channel != null) {
        const ch2 = String(r.channel).trim().toLowerCase();
        if (!PLANNING_ARCHITECT_CHANNELS.some((c) => c.id === ch2)) {
          throw new OwlError('invalid-channel', lang === 'en' ? 'Unknown architect channel.' : 'Неизвестный канал архитектора.');
        }
        merged.channel = ch2;
        next.planning = { ...(next.planning || {}), architectChannel: ch2 };
      }
      next.reasoning = merged;
    }
    if (body.workspace && typeof body.workspace === 'object') {
      const w = body.workspace;
      if (w.projectsRoot != null) {
        const checked = validateProjectsRoot(w.projectsRoot);
        if (!checked.ok) throw new OwlError('invalid-projects-root', projectsRootMessage(checked.error, lang));
        next.workspace.projectsRoot = checked.path;
      }
      if (w.hidden != null) next.workspace.hidden = normalizeHiddenNames(w.hidden);
      log(`owl: projects folder ${next.workspace.projectsRoot ? 'set' : 'cleared'}`);
    }
    writeJson(SETFILE, next);
    return { ok: true, message: tr(lang, 'saved'), owl: publicStatus() };
  }

  async function http(url, init, timeoutMs) {
    if (String(url).startsWith(`${GEMINI_BASE}/`) && settings().gemini.apiEnabled !== true) {
      throw new OwlError('gemini-disabled', 'Gemini API is disabled in Vabes settings.');
    }
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeoutMs || 20000);
    try { return await fetchImpl(url, { ...init, signal: ctl.signal }); }
    finally { clearTimeout(timer); }
  }
  const providerMessage = async (res) => { try { const t = await res.text(); try { const j = JSON.parse(t); return oneLine((j.error && (j.error.message || j.error.status)) || (j.detail && (j.detail.message || j.detail.status || j.detail)) || t, 220); } catch { return oneLine(t, 220); } } catch { return ''; } };

  async function geminiModels(force) {
    const k = keyOf('gemini'); if (!k) throw new OwlError('no-key', tr('ru', 'noGeminiKey'));
    if (!force && modelsCache && now() - modelsCache.at < 30 * 60000) return modelsCache.list;
    const res = await http(`${GEMINI_BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': k.key } }, 15000);
    if (!res.ok) { const msg = await providerMessage(res); throw new OwlError(res.status === 400 || res.status === 401 || res.status === 403 ? 'gemini-auth' : 'gemini-down', msg || `HTTP ${res.status}`, res.status); }
    const j = await res.json();
    const list = (j.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => ({ id: String(m.name || '').replace(/^models\//, ''), name: m.displayName || m.name }))
      .filter((m) => /gemini/i.test(m.id) && !/(tts|image|live|audio|embedding|vision|robotics|computer-use|native)/i.test(m.id));
    modelsCache = { at: now(), list };
    return list;
  }
  function pickFlash(list) {
    const score = (id) => { const v = id.match(/gemini-(\d+(?:\.\d+)?)/); const ver = v ? Number(v[1]) : 0; return (/flash/.test(id) ? 1000 : 0) + (/lite/.test(id) ? -300 : 0) + (/preview|exp/.test(id) ? -50 : 0) + ver * 10; };
    const flash = list.filter((m) => /flash/.test(m.id)).sort((a, b) => score(b.id) - score(a.id));
    return flash[0] ? flash[0].id : (list[0] && list[0].id) || null;
  }

  async function askGemini({
    text,
    lang,
    history,
    S,
    cmds,
    planning = false,
    modelOverride = null,
    maxInput = 2000,
    focusProject = null,
    architectScopeLines = [],
    projectSystemPrompt = '',
  }) {
    const k = keyOf('gemini'); if (!k) return null;
    const s = settings(); const projs = projectList();
    const digest = boardDigest(S, lang, cmds);
    const contents = [];
    for (const h of (Array.isArray(history) ? history : []).slice(-10)) {
      const t = oneLine(h && h.text, planning ? 1200 : 700); if (!t) continue;
      contents.push({ role: h.role === 'owl' ? 'model' : 'user', parts: [{ text: t }] });
    }
    while (contents.length && contents[0].role !== 'user') contents.shift();
    contents.push({ role: 'user', parts: [{ text: oneLine(text, maxInput) }] });
    const body = {
      systemInstruction: {
        parts: [{ text: systemPrompt(lang, projs, digest, { planning, focusProject, architectScopeLines, projectSystemPrompt }) }],
      },
      contents,
      generationConfig: { temperature: s.gemini.temperature, maxOutputTokens: planning ? 4096 : 2048, responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA },
    };
    const call = async (model) => http(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': k.key }, body: JSON.stringify(body) }, planning ? 90000 : 30000);
    const pickModel = () => {
      const want = String(modelOverride || '').trim();
      if (want && MODEL_RX.test(want)) return want;
      return resolvedModel || s.gemini.model;
    };
    let model = pickModel();
    let res = await call(model);
    if (res.status === 404) {
      try { const picked = pickFlash(await geminiModels(true)); if (picked && picked !== model) { model = picked; resolvedModel = picked; log(`owl: gemini model fallback → ${picked}`); res = await call(model); } } catch (e) { log('owl: gemini models list failed: ' + e.message); }
    }
    bump('geminiCalls');
    if (!res.ok) {
      const msg = await providerMessage(res);
      const code = res.status === 400 && /api key|API_KEY/i.test(msg) ? 'gemini-auth' : res.status === 401 || res.status === 403 ? 'gemini-auth' : res.status === 429 ? 'gemini-quota' : res.status === 404 ? 'gemini-model' : 'gemini-down';
      lastError.gemini = { at: now(), code, status: res.status, message: msg };
      log(`owl: gemini ${res.status} ${code} ${msg}`);
      throw new OwlError(code, msg || `HTTP ${res.status}`, res.status);
    }
    lastError.gemini = null;
    const out = parseGeminiReply(await res.json());
    out.model = model;
    return out;
  }

  async function chat(body) {
    const lang = body.lang === 'en' ? 'en' : 'ru';
    const planning =
      body.context === 'planning' || body.context === 'meta-architect' || body.fromPlanning === true;
    const text = String(body.text || '').slice(0, planning ? 28000 : 4000);
    if (!text.trim()) throw new OwlError('empty', lang === 'en' ? 'Say something to the owl.' : 'Скажи сове что-нибудь.');
    let S = null; try { S = getStatus(); } catch (e) { log('owl: status failed ' + e.message); }
    const cmds = commands(8); const projs = projectList(); const s = settings();
    // A planning chat names its thread exactly or not at all. Later code trims, folds case and
    // converts to string in places (the Claude session bridge does); a thread that needs that to
    // look like one must not reach another chat's session or scope.
    if (planning && !chatThreadIsCanonical(body.thread)) {
      return { ok: false, error: 'bad-thread', message: lang === 'en' ? 'Unknown chat thread.' : 'Неизвестный поток чата.' };
    }
    const uiProject = resolveProject(body.project, projs, s.forwardDefault);
    const projectLabel = projs.find((p) => p.key === uiProject)?.name || uiProject;
    // Owner ruling 2026-11-19: only the chief chat (thread `architect`) spans projects; any other
    // architect chat is its own project. Keys are exact registry keys; a selection that names
    // nothing known never moves the chat to another project.
    const chatProjects = planning
      ? architectChatProjects({
          thread: body.thread,
          // The chat's own project as the page sent it. `uiProject` is a general fallback (names,
          // aliases, a global default) and is not an identity: a project chat without a key is refused.
          project: typeof body.project === 'string' ? body.project : undefined,
          selectedKeys: Array.isArray(body.architectProjectKeys)
            ? body.architectProjectKeys
            : body.context === 'meta-architect' ? projs.map((p) => p.key) : [uiProject],
          registryKeys: projs.map((p) => p.key),
        })
      : null;
    const projectRefusal = () => ({
      ok: false,
      error: chatProjects.error,
      message: lang === 'en' ? 'This project is not available to this chat.' : 'Этот проект недоступен этому чату.',
    });
    // A project that was named and is not an exact registry key is refused on every route.
    if (chatProjects && !chatProjects.ok && typeof body.project === 'string' && body.project !== '') return projectRefusal();
    // A chat with no project identity at all is refused below, before any CLI route is entered.
    // Routes that start no CLI and no MCP server keep their old prompt-only fallback.
    const architectScope = chatProjects
      ? resolveArchitectProjectScope(chatProjects.ok ? chatProjects.keys : [uiProject], projs)
      : null;
    const scopeLines =
      architectScope && planning ? architectScopePromptLines(lang, architectScope) : [];
    const focusForGemini = architectScope?.mode === 'single' ? architectScope.keys[0] : null;
    const planningFocusKey = planning ? focusForGemini || uiProject : null;
    const planningFocusRecord = planningFocusKey ? projectRecord(planningFocusKey) : null;
    const resolvedPlanningHero = planning
      ? resolveProjectPlanningHeroId({
          projectKey: planningFocusKey,
          project: planningFocusRecord,
          preferredHeroId: body.planningHero,
        })
      : null;
    const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const resolvePlanningCliWorkdir = (scopeKey, threadId) => {
      const orchestrator = threadId === CHIEF_ARCHITECT_THREAD;
      if (orchestrator) return { workdir: repoRoot };
      const folder = projectFolders().find((row) => row.key === scopeKey)?.folder;
      if (!folder || typeof folder !== 'string') {
        return {
          error: lang === 'en'
            ? `Project folder is not configured for «${scopeKey}».`
            : `Папка проекта «${scopeKey}» не настроена.`,
        };
      }
      if (!fs.existsSync(folder)) {
        return {
          error: lang === 'en'
            ? `Project folder does not exist: ${folder}`
            : `Папки проекта нет: ${folder}`,
        };
      }
      return { workdir: folder };
    };
  // Явное «передай архитектору: …» уходит без нейросети, слово в слово.
    const direct = explicitForward(text);
    if (direct) {
      if (s.ownerCommands !== false) clearOwnerCommandPending(body, ownerCommandPending);
      const fwd = forward(uiProject, direct, 'сова');
      const reply = lang === 'en' ? `Sent to the architect (${fwd.name}): «${oneLine(direct, 160)}». The reply will appear here.` : `Передала архитектору (${fwd.name}): «${oneLine(direct, 160)}». Ответ появится здесь.`;
      return { ok: true, source: 'local', reply, speak: lang === 'en' ? 'Sent to the architect.' : 'Передала архитектору.', mood: 'happy', forwarded: fwd };
    }
    if (s.ownerCommands !== false && typeof options.runCycleControl === 'function') {
      const ownerHandled = resolveOwnerChatMessage({
        text,
        lang,
        body,
        cycles: (S && S.lanes) || [],
        projects: projs,
        now,
        pending: ownerCommandPending,
        runCycleControl: options.runCycleControl,
        logOwnerCycleAction: options.logOwnerCycleAction,
        source: body.voice === true || body.via === 'voice' ? 'voice' : 'chat',
      });
      if (ownerHandled && !ownerHandled.proceed) return ownerHandled;
    }
    const settingsChannel = s.planning.architectChannel || PLANNING_DEFAULT_ARCHITECT_CHANNEL;
    const routeExplicit = body.architectProvider != null && String(body.architectProvider).trim() !== '';
    const failoverOrder = s.planning.failoverOrder || [...DEFAULT_FAILOVER_ORDER];
    const failoverEnabled = s.planning.failover !== false;
    const requestedChannel = routeExplicit
      ? String(body.architectProvider).trim().toLowerCase()
      : planning && failoverEnabled
        ? failoverOrder[0]
        : settingsChannel;
    if (!planning && isCliArchitectChannel(requestedChannel)) {
      const locEarly = localAnswer(text, S, lang, cmds);
      if (!locEarly.forwardSuggested) {
        return { ok: true, source: 'local', ...locEarly };
      }
    }
    const geminiModelReq = planning && body.geminiModel ? String(body.geminiModel).trim() : '';

    const reasoning = s.reasoning || normalizeReasoningSettings({});
    if (isCliArchitectChannel(requestedChannel) || isMcpPlanningConnector(requestedChannel)) {
      if (chatProjects && !chatProjects.ok) return { ...projectRefusal(), architectProvider: requestedChannel };
      const mcpSnapshot =
        typeof options.mcpSnapshot === 'function' ? options.mcpSnapshot() : options.mcpSnapshot || null;
      const gate = gateArchitectSubscriptionRoute({
        channel: requestedChannel,
        lang,
        reasoning,
        licenseActive: effectiveLicenseActive(s),
        fromPlanning: planning,
        architectProvider: requestedChannel,
        mcp: s.mcp,
        mcpSnapshot,
        skipProbe: true,
        probeResult: { ok: true },
      });
      if (!gate.allowed) {
        const off = gate.message;
        return {
          ok: true,
          source: 'local',
          reply: off,
          speak: oneLine(off, 400),
          mood: 'thinking',
          architectProvider: requestedChannel,
          subscriptionGate: gate.code,
        };
      }
      const digest = !planning ? boardDigest(S, lang, cmds) : '';
      const scopeWorkKey =
        architectScope?.mode === 'single' && architectScope.keys[0]
          ? architectScope.keys[0]
          : architectScope?.keys?.[0] || uiProject;
      const workdirResolved = planning ? resolvePlanningCliWorkdir(scopeWorkKey, body.thread) : null;
      if (planning && workdirResolved?.error) {
        return {
          ok: false,
          error: 'missing-folder',
          message: workdirResolved.error,
          architectProvider: requestedChannel,
        };
      }
      const scopeRecord = planning ? projectRecord(scopeWorkKey) : null;
      const projectSystemPrompt = scopeRecord?.systemPrompt || planningFocusRecord?.systemPrompt || '';
      const cliChannel = resolveCliChannelForPlanningConnector(requestedChannel);
      const mcpHost = typeof options.getMcpHost === 'function' ? options.getMcpHost() : options.mcpHost;
      const cliVariant = planning ? planningArchitectVariant(body.context, body.fromPlanning === true) : 'owl';
      let passportContext;
      let passportWarning;
      if (planning && body.chatId) {
        if (body.passportReady === true && typeof options.loadPlanningPassport === 'function') {
          try {
            const checkpoint = await options.loadPlanningPassport(
              { projectKey: body.thread === 'architect' ? 'vabes' : uiProject, thread: body.thread, chatId: body.chatId },
              { maxChars: cliChannel === 'codex' ? 4000 : 1200 },
            );
            passportContext = checkpoint?.text;
          } catch (error) {
            log('owl: planning passport unavailable ' + String(error?.code || error?.message || 'unknown'));
            passportWarning = lang === 'en' ? 'Conversation checkpoint unavailable; reply used recent chat only.' : 'Паспорт беседы недоступен; ответ основан только на недавнем чате.';
          }
        } else passportWarning = lang === 'en' ? 'Conversation checkpoint not synced; reply used recent chat only.' : 'Паспорт беседы не синхронизирован; ответ основан только на недавнем чате.';
      }
      const modelResolve = resolveArchitectModelRequest({
        channel: cliChannel,
        modelId: body.architectModel,
        profiles: s.planning.providerProfiles,
        lang,
      });
      if (!modelResolve.ok) {
        return {
          ok: false,
          error: 'invalid-model',
          message: modelResolve.message,
          architectProvider: requestedChannel,
        };
      }
      const cliInput = {
        channel: cliChannel,
        text,
        history: body.history,
        lang,
        projectLabel,
        workdir: planning ? workdirResolved.workdir : repoRoot,
        projectKey: scopeWorkKey,
        variant: cliVariant,
        boardDigest: digest,
        projectSystemPrompt,
        architectScope: architectScope || undefined,
        architectThread: body.thread,
        architectMode: normalizeArchitectMode(body.architectMode),
        architectModel: modelResolve.modelId || undefined,
        owlDir: options.dir,
        passportContext,
      };
      const invokeCli = (input) => planning && mcpHost
        ? runMcpPrimaryWithFailover({
            ...input,
            connectorId: requestedChannel,
            requestedProvider: routeExplicit ? requestedChannel : 'auto',
            failover: failoverEnabled,
            failoverOrder,
            mcpServerId: resolveMcpServerId(requestedChannel),
            licenseActive: effectiveLicenseActive(s),
            mcp: s.mcp,
            reasoning,
            mcpSnapshot,
            healthStore: providerHealth,
            now,
          }, { mcpHost, healthStore: providerHealth, now })
        : runPlanningArchitectCliAsync(input);
      if (planning && projectFolderUnavailable({ thread: body.thread, projectKey: scopeWorkKey, workdir: cliInput.workdir })) {
        return {
          ok: false,
          error: 'missing-folder',
          message: lang === 'en' ? 'The project folder is no longer available.' : 'Папка проекта больше недоступна.',
          architectProvider: requestedChannel,
        };
      }
      const cli = planning && cliChannel === 'claude' && body.chatId
        ? await claudeChatSessions.run(
            { project: uiProject, thread: body.thread, chatId: body.chatId },
            cliInput,
            invokeCli,
          )
        : await invokeCli(cliInput);
      const planningRoute = planning
        ? evaluatePlanningBillingRoute({ requestedChannel, actualSource: cli.ok ? requestedChannel : 'local' })
        : null;
      if (cli.ok) {
        const replyText = planning ? chatText(cli.reply, 60_000) : oneLine(cli.reply, 1200);
        const failoverWarning = cli.failoverWarning || null;
        const base = {
          ok: true,
          source: cli.source || requestedChannel,
          reply: replyText,
          speak: oneLine(replyText, 400),
          mood: 'thinking',
          architectProvider: requestedChannel,
          answeredBy: cli.answeredBy || cli.source || requestedChannel,
          model: cli.model || 'default',
          failoverFrom: cli.failoverFrom || null,
          connectorRoute: cli.route || null,
          mcpServerId: cli.mcpServerId || null,
          warning: [passportWarning, failoverWarning].filter(Boolean).join(' · ') || null,
        };
        if (planning) {
          return {
            ...base,
            planningRoute,
            executorPower: body.executorPower ? String(body.executorPower).trim() : null,
            architectModel: modelResolve.modelId || null,
            planningHero: resolvedPlanningHero,
            ...(cli.voiceTiming ? { voiceTiming: cli.voiceTiming } : {}),
          };
        }
        return base;
      }
      const fail =
        cli.message || (lang === 'en' ? PLANNING_ROUTE_NOT_CONFIGURED.en : PLANNING_ROUTE_NOT_CONFIGURED.ru);
      log(
        `architect-channel ${cli.source || requestedChannel} ${cli.class || 'fail'} exit=${cli.exitCode ?? 'null'} ms=${cli.ms ?? 'null'}`,
      );
      if (planning || body.context === 'meta-architect') {
        return {
          ok: false,
          error: cli.class || 'cli-failed',
          message: fail,
          retryAt: cli.retryAt || null,
          architectProvider: requestedChannel,
          warning: passportWarning || null,
          planningRoute,
          ...(cli.voiceTiming ? { voiceTiming: cli.voiceTiming } : {}),
        };
      }
      const failOut = {
        ok: true,
        source: 'local',
        reply: fail,
        speak: oneLine(fail, 400),
        mood: 'thinking',
        architectProvider: requestedChannel,
        warning: passportWarning || null,
      };
      return failOut;
    }

    if (isApiArchitectChannel(requestedChannel)) {
      if (requestedChannel === 'gemini' && s.gemini.apiEnabled !== true) {
        const msg = lang === 'en'
          ? 'Gemini API is disabled. Choose a subscription CLI route, or explicitly enable Gemini API in settings.'
          : 'Gemini API отключён. Выбери маршрут через CLI-подписку или явно включи Gemini API в настройках.';
        return { ok: true, source: 'local', reply: msg, speak: msg, mood: 'thinking', architectProvider: requestedChannel };
      }
      const needKey = requestedChannel === 'gemini' ? 'gemini' : 'deepseek';
      if (!keyOf(needKey)) {
        const msg =
          lang === 'en'
            ? `Paid API (${requestedChannel}) is selected but no key is saved. Planning uses subscription CLI (Cursor) by default — switch the channel selector. Gemini is for voice/TTS only unless you explicitly pick Gemini API here.`
            : `Выбран платный API (${requestedChannel}), но ключ не сохранён. По умолчанию планирование идёт через подписку (Cursor CLI). Gemini в настройках — для озвучки, если явно не выбран канал Gemini API.`;
        return { ok: true, source: 'local', reply: msg, speak: oneLine(msg, 400), mood: 'thinking', architectProvider: requestedChannel };
      }
    }

    let answer = null;
    let source = 'local';
    let warning = null;
    const useGemini = requestedChannel === 'gemini' && keyOf('gemini');
    if (useGemini) {
      try {
        const geminiFocus = planning ? focusForGemini || uiProject : null;
        const geminiRecord = geminiFocus ? projectRecord(geminiFocus) : null;
        answer = await askGemini({
          text,
          lang,
          history: body.history,
          S,
          cmds,
          planning,
          modelOverride: geminiModelReq || null,
          maxInput: planning ? 12000 : 2000,
          focusProject: geminiFocus,
          architectScopeLines: planning ? scopeLines : [],
          projectSystemPrompt: geminiRecord?.systemPrompt || '',
        });
        source = 'gemini';
      } catch (e) {
        warning = e instanceof OwlError ? tr(lang, e.code === 'gemini-auth' ? 'geminiAuth' : e.code === 'gemini-quota' ? 'geminiQuota' : e.code === 'gemini-model' ? 'geminiModel' : 'geminiDown') : tr(lang, 'geminiDown');
      }
      if (answer && answer.empty) {
        answer = null;
        warning = warning || tr(lang, 'geminiDown');
      }
    }
    if (!answer) {
      if (planning && requestedChannel === 'gemini' && keyOf('gemini')) {
        const fallback =
          lang === 'en'
            ? 'Gemini API did not return text. Check the model or switch to Cursor (subscription) in the channel selector.'
            : 'Gemini API не вернул текст. Проверь модель или выбери Cursor (подписка) в селекторе канала.';
        return { ok: true, source: 'local', warning: warning || fallback, reply: fallback, speak: fallback, mood: 'thinking', architectProvider: requestedChannel };
      }
      const loc = localAnswer(text, S, lang, cmds);
      if (planning) {
        const hint =
          lang === 'en'
            ? 'Planning uses subscription CLI (Cursor/Codex/Claude). Pick a channel in the selector or «Tell the architect:» for a board command without AI.'
            : 'Планирование идёт через подписку (CLI Cursor/Codex/Claude). Выбери канал в селекторе или «Передай архитектору:» без нейросети.';
        return { ok: true, source: 'local', warning: warning || null, reply: loc.reply ? `${loc.reply}\n\n${hint}` : hint, speak: oneLine(loc.speak || hint, 400), mood: loc.mood || 'thinking', architectProvider: requestedChannel };
      }
      const legacyGeminiWarn =
        requestedChannel === 'gemini' && !keyOf('gemini') ? tr(lang, 'noGeminiKey') : null;
      return { ok: true, source: 'local', warning: warning || legacyGeminiWarn, ...loc };
    }
    let forwarded = null;
    if (answer.forward && answer.command) {
      const key = resolveProject(answer.project, projs, uiProject);
      forwarded = forward(key, answer.command, 'сова');
    }
    const replyText = (planning ? chatText(answer.reply || answer.speak || '', 60_000) : oneLine(answer.reply || answer.speak || '', 1200))
      || (lang === 'en' ? 'Done.' : 'Готово.');
    const planningRoute = planning
      ? evaluatePlanningBillingRoute({ requestedChannel, actualSource: source })
      : null;
  const billingWarning =
      planningRoute?.apiFallback
        ? (lang === 'en'
          ? `Paid API (${planningRoute.actualSource}) was used instead of ${planningRoute.requestedChannel} CLI — subscription route not wired yet.`
          : `Ответ через платный API (${planningRoute.actualSource}) вместо ${planningRoute.requestedChannel} CLI — маршрут подписки ещё не подключён.`)
        : null;
    return {
      ok: true,
      source,
      model: answer.model || geminiModelReq || null,
      reply: replyText,
      speak: oneLine(answer.speak || answer.reply || '', 400) || replyText,
      mood: answer.mood,
      forwarded,
      truncated: answer.truncated || false,
      warning: [warning, billingWarning].filter(Boolean).join(' · ') || null,
      planningRoute,
      architectProvider: requestedChannel,
      executorPower: planning && body.executorPower ? String(body.executorPower).trim() : null,
      planningHero:
        planning && resolvedPlanningHero
          ? resolvedPlanningHero
          : planning && body.planningHero
            ? String(body.planningHero).trim()
            : null,
    };
  }

  function command(body) {
    const lang = body.lang === 'en' ? 'en' : 'ru';
    const text = String(body.text || '').trim();
    if (text.length < 2) throw new OwlError('empty', lang === 'en' ? 'Empty command.' : 'Пустая команда.');
    const key = resolveProject(body.project, projectList(), settings().forwardDefault);
    const fwd = forward(key, text, body.source === 'board' ? 'табло' : 'сова');
    return { ok: true, forwarded: fwd, reply: lang === 'en' ? `Sent to the architect (${fwd.name}) as ${fwd.id}.` : `Передала архитектору (${fwd.name}) как ${fwd.id}.` };
  }

  async function tts(body) {
    const lang = body.lang === 'en' ? 'en' : 'ru';
    const text = oneLine(body.text, 900);
    if (!text) throw new OwlError('empty', 'empty');
    const s = settings().voice;
    if (s.provider === 'off' || s.provider === 'browser' || s.provider === 'local') throw new OwlError('provider-browser', 'browser voice selected', 409);
    const k = keyOf('eleven'); if (!k) throw new OwlError('no-key', tr(lang, 'noElevenKey'), 409);
    const voiceId = VOICE_RX.test(String(body.voice || '')) ? String(body.voice) : (lang === 'en' ? s.voiceEn : s.voiceRu) || DEFAULTS.voice.voiceRu;
    const model = MODEL_RX.test(String(body.model || '')) ? String(body.model) : s.model || DEFAULTS.voice.model;
    const speed = clamp(body.speed ?? s.speed, 0.7, 1.2, 1);
    const ckey = crypto.createHash('sha1').update([voiceId, model, speed, s.stability, s.similarity, s.style, lang, text].join('\u0000')).digest('hex');
    if (cache.has(ckey)) { const buf = cache.get(ckey); cache.delete(ckey); cache.set(ckey, buf); return { type: 'audio', buffer: buf, contentType: 'audio/mpeg', cached: true }; }
    const u = usage();
    if (s.dailyChars > 0 && (u.ttsChars || 0) + text.length > s.dailyChars && body.preview !== true) throw new OwlError('daily-limit', tr(lang, 'dailyLimit'), 429);
    const payload = { text, model_id: model, voice_settings: { stability: s.stability, similarity_boost: s.similarity, style: s.style, use_speaker_boost: true } };
    if (Math.abs(speed - 1) > 0.001) payload.voice_settings.speed = speed;
    if (/flash_v2_5|turbo_v2_5/.test(model)) payload.language_code = lang === 'en' ? 'en' : 'ru';
    const res = await http(`${ELEVEN_BASE}/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_64`, { method: 'POST', headers: { 'xi-api-key': k.key, 'content-type': 'application/json', accept: 'audio/mpeg' }, body: JSON.stringify(payload) }, 30000);
    if (!res.ok) {
      const msg = await providerMessage(res);
      const code = res.status === 401 ? (/quota|credit|character/i.test(msg) ? 'eleven-quota' : 'eleven-auth') : res.status === 402 || /quota_exceeded|insufficient/i.test(msg) ? 'eleven-quota' : res.status === 404 || /voice_not_found/i.test(msg) ? 'eleven-voice' : res.status === 429 ? 'eleven-down' : 'eleven-down';
      lastError.eleven = { at: now(), code, status: res.status, message: msg };
      log(`owl: elevenlabs ${res.status} ${code} ${msg}`);
      throw new OwlError(code, tr(lang, code === 'eleven-auth' ? 'elevenAuth' : code === 'eleven-quota' ? 'elevenQuota' : code === 'eleven-voice' ? 'elevenVoice' : 'elevenDown') + (msg ? ` (${msg})` : ''), 502);
    }
    lastError.eleven = null;
    const buf = Buffer.from(await res.arrayBuffer());
    bump('ttsChars', text.length); bump('ttsCalls');
    cache.set(ckey, buf); cacheBytes += buf.length;
    while (cache.size > 60 || cacheBytes > 12 * 1024 * 1024) { const [first, b] = cache.entries().next().value; cache.delete(first); cacheBytes -= b.length; }
    return { type: 'audio', buffer: buf, contentType: res.headers.get('content-type') || 'audio/mpeg', cached: false };
  }

  async function voices(body) {
    const lang = body.lang === 'en' ? 'en' : 'ru';
    const k = keyOf('eleven');
    if (!k) return { ok: true, configured: false, voices: LUNA_VOICES.map((v) => ({ ...v, category: 'luna', preview: null })), message: tr(lang, 'noElevenKey') };
    if (!body.force && voicesCache && now() - voicesCache.at < 10 * 60000) return voicesCache.data;
    let res = await http(`${ELEVEN_BASE}/v2/voices?page_size=100`, { headers: { 'xi-api-key': k.key } }, 15000);
    if (res.status === 404 || res.status === 405) res = await http(`${ELEVEN_BASE}/v1/voices`, { headers: { 'xi-api-key': k.key } }, 15000);
    if (!res.ok) {
      const msg = await providerMessage(res); const code = res.status === 401 ? 'eleven-auth' : 'eleven-down';
      lastError.eleven = { at: now(), code, status: res.status, message: msg };
      throw new OwlError(code, tr(lang, code === 'eleven-auth' ? 'elevenAuth' : 'elevenDown') + (msg ? ` (${msg})` : ''), 502);
    }
    lastError.eleven = null;
    const j = await res.json();
    const list = (j.voices || []).map((v) => {
      const l = v.labels || {};
      return { id: v.voice_id, name: oneLine(v.name, 80), category: v.category || '', gender: l.gender || '', age: l.age || '', accent: l.accent || '', language: l.language || '', descriptive: l.descriptive || l.description || '', useCase: l.use_case || '', preview: typeof v.preview_url === 'string' && /^https:\/\//.test(v.preview_url) ? v.preview_url : null };
    }).filter((v) => VOICE_RX.test(v.id));
    const owlScore = (v) => (v.gender === 'female' ? 3 : 0) + (/warm|gentle|soft|calm|wise|friendly|pleasant|sweet|velvet/i.test(`${v.descriptive} ${v.name}`) ? 2 : 0) + (/middle|old/.test(v.age) ? 1 : 0) + (LUNA_VOICES.some((x) => x.id === v.id) ? 2 : 0);
    list.sort((a, b) => owlScore(b) - owlScore(a) || a.name.localeCompare(b.name));
    let sub = null;
    try {
      const r2 = await http(`${ELEVEN_BASE}/v1/user/subscription`, { headers: { 'xi-api-key': k.key } }, 10000);
      if (r2.ok) { const sj = await r2.json(); sub = { tier: sj.tier || null, used: sj.character_count ?? null, limit: sj.character_limit ?? null, resetAt: sj.next_character_count_reset_unix ? sj.next_character_count_reset_unix * 1000 : null }; }
    } catch {}
    const data = { ok: true, configured: true, voices: list, subscription: sub };
    voicesCache = { at: now(), data };
    return data;
  }

  function normalizeDeepseekBalance(j) {
    const list = Array.isArray(j?.balance_infos) ? j.balance_infos : [];
    const primary = list.find((x) => x && x.currency) || list[0] || null;
    if (!primary) return { currency: null, total: null, granted: null, toppedUp: null, isAvailable: j?.is_available === true };
    return {
      currency: oneLine(primary.currency, 8) || null,
      total: primary.total_balance != null ? String(primary.total_balance) : null,
      granted: primary.granted_balance != null ? String(primary.granted_balance) : null,
      toppedUp: primary.topped_up_balance != null ? String(primary.topped_up_balance) : null,
      isAvailable: j?.is_available === true,
    };
  }

  function persistDeepseekBalance(balance) {
    if (!balance) return;
    const cur = readJson(SETFILE, {}) || {};
    const next = { ...(cur.deepseek || {}), balance: { ...balance, at: now() } };
    writeJson(SETFILE, { ...cur, deepseek: next });
  }

  async function deepseekBalance({ lang, force = false } = {}) {
    const k = keyOf('deepseek');
    if (!k) throw new OwlError('no-key', tr(lang, 'noDeepseekKey'));
    if (!force && deepseekBalanceCache && now() - deepseekBalanceCache.at < 5 * 60000) return deepseekBalanceCache.data;
    const res = await http(`${DEEPSEEK_BASE}/user/balance`, { headers: { Authorization: `Bearer ${k.key}` } }, 15000);
    if (res.status === 401 || res.status === 403) {
      const msg = await providerMessage(res);
      lastError.deepseek = { at: now(), code: 'deepseek-auth', status: res.status, message: msg };
      throw new OwlError('deepseek-auth', tr(lang, 'deepseekAuth') + (msg ? ` (${msg})` : ''), 502);
    }
    if (!res.ok) {
      const msg = await providerMessage(res);
      lastError.deepseek = { at: now(), code: 'deepseek-down', status: res.status, message: msg };
      throw new OwlError('deepseek-down', `${tr(lang, 'deepseekDown')} ${msg || ''}`.trim(), 502);
    }
    lastError.deepseek = null;
    const j = await res.json();
    const data = normalizeDeepseekBalance(j);
    deepseekBalanceCache = { at: now(), data };
    persistDeepseekBalance(data);
    return data;
  }

  async function test(body) {
    const lang = body.lang === 'en' ? 'en' : 'ru';
    const target = body.target ? String(body.target) : 'all';
    const want = (name) => target === 'all' || target === name;
    const out = { ok: true };
    if (want('gemini')) {
      if (settings().gemini.apiEnabled !== true) out.gemini = { ok: false, message: lang === 'en' ? 'Gemini API is disabled in Vabes settings.' : 'Gemini API отключён в настройках Vabes.' };
      else if (!keyOf('gemini')) out.gemini = { ok: false, message: tr(lang, 'noGeminiKey') };
      else {
        try { const list = await geminiModels(true); const modelWant = settings().gemini.model; const has = list.some((m) => m.id === modelWant) || /latest$/.test(modelWant); out.gemini = { ok: true, models: list.slice(0, 40), modelOk: has, suggested: has ? modelWant : pickFlash(list), message: lang === 'en' ? `Key works. Models available: ${list.length}.` : `Ключ работает. Доступно моделей: ${list.length}.` }; }
        catch (e) { out.gemini = { ok: false, message: e.code === 'gemini-auth' ? tr(lang, 'geminiAuth') : `${tr(lang, 'geminiDown')} ${e.message || ''}`.trim() }; }
      }
    }
    if (want('eleven')) {
      if (!keyOf('eleven')) out.eleven = { ok: false, message: tr(lang, 'noElevenKey') };
      else {
        try { const v = await voices({ lang, force: true }); out.eleven = { ok: true, voices: v.voices.length, subscription: v.subscription, message: lang === 'en' ? `Key works. Voices in the account: ${v.voices.length}.` : `Ключ работает. Голосов в аккаунте: ${v.voices.length}.` }; }
        catch (e) { out.eleven = { ok: false, message: e.message }; }
      }
    }
    if (want('deepseek')) {
      if (!keyOf('deepseek')) out.deepseek = { ok: false, message: tr(lang, 'noDeepseekKey') };
      else {
        try {
          const balance = await deepseekBalance({ lang, force: true });
          const parts = [];
          if (balance.total != null) parts.push(`${balance.total}${balance.currency ? ' ' + balance.currency : ''}`);
          const hint = parts.length
            ? (lang === 'en' ? `Key works. Balance: ${parts.join(' · ')}.` : `Ключ работает. Баланс: ${parts.join(' · ')}.`)
            : (lang === 'en' ? 'Key works. Balance endpoint answered.' : 'Ключ работает. Баланс получен.');
          out.deepseek = { ok: true, balance, message: hint };
        } catch (e) {
          out.deepseek = { ok: false, message: e.code === 'deepseek-auth' ? tr(lang, 'deepseekAuth') : `${e.message || tr(lang, 'deepseekDown')}`.trim() };
        }
      }
    }
    const cliTargets = ['reasoning', 'cursor', 'codex', 'claude'].filter((name) => want(name));
    if (cliTargets.length) {
      const sNow = settings();
      const channels = cliTargets.includes('reasoning')
        ? ['cursor', 'codex', 'claude'].filter((id) => sNow.reasoning.enabled?.[id] !== false)
        : cliTargets;
      const probes = {};
      const lines = [];
      for (const ch of channels) {
        const p = probePlanningArchitectCli(ch, lang);
        probes[ch] = { ok: p.ok, configured: p.configured, message: p.message };
        lines.push(`${ch}: ${p.ok ? (lang === 'en' ? 'CLI found' : 'CLI найден') : p.message}`);
      }
      const cur = readJson(SETFILE, {}) || {};
      cur.reasoning = {
        ...normalizeReasoningSettings(cur.reasoning),
        lastProbe: { ...(cur.reasoning?.lastProbe || {}), ...Object.fromEntries(Object.entries(probes).map(([k, v]) => [k, { ok: v.ok, at: now() }])) },
      };
      writeJson(SETFILE, cur);
      out.reasoning = {
        ok: Object.values(probes).some((p) => p.ok),
        probes,
        message: lines.join(' · '),
      };
    }
    return out;
  }

  async function handle(body) {
    const op = String((body && body.op) || '');
    try {
      switch (op) {
        case 'status': return { type: 'json', data: { ok: true, owl: publicStatus() } };
        case 'save': return { type: 'json', data: save(body) };
        case 'chat': return { type: 'json', data: await chat(body) };
        case 'command': return { type: 'json', data: command(body) };
        case 'tts': return await tts(body);
        case 'voices': return { type: 'json', data: await voices(body) };
        case 'test': return { type: 'json', data: await test(body) };
        default: return { type: 'json', code: 400, data: { ok: false, error: 'bad-op' } };
      }
    } catch (e) {
      if (e instanceof OwlError) return { type: 'json', code: e.status >= 400 && e.status < 600 ? e.status : 400, data: { ok: false, error: e.code, message: maskOwlSecrets(e.message) } };
      if (e && e.name === 'AbortError') return { type: 'json', code: 504, data: { ok: false, error: 'timeout', message: body && body.lang === 'en' ? 'The provider did not answer in time.' : 'Провайдер не ответил вовремя.' } };
      log('owl: ' + (e && e.stack || e));
      return { type: 'json', code: 500, data: { ok: false, error: 'internal', message: maskOwlSecrets(e && e.message || String(e)) } };
    }
  }

  return { handle, publicStatus, settings, keyConfigured: (kind) => !!keyOf(kind) };
}

// ---------- команды владельца в доске проекта (W70) ----------
// Строки: «- YYYY-MM-DD HH:MM · КОМАНДА ВЛАДЕЛЬЦА · CMD-… · текст» и ответ «- … · ОТВЕТ АРХИТЕКТОРА · CMD-… · текст».
const CMD_RX = /^- (\d{4}-\d{2}-\d{2} \d{2}:\d{2}(?::\d{2})?) · КОМАНДА ВЛАДЕЛЬЦА · (CMD-[\w-]+) · (.*)$/;
const REPLY_RX = /^- (\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2})?)\S* · ОТВЕТ АРХИТЕКТОРА · (CMD-[\w-]+) · (.*)$/;
export function parseCommands(text, key, name) {
  const cmds = new Map();
  for (const line of String(text || '').split(/\r?\n/)) {
    let m = line.match(CMD_RX);
    if (m) { cmds.set(m[2], { id: m[2], key, project: name || key, at: m[1], text: m[3].slice(0, 500), reply: null }); continue; }
    m = line.match(REPLY_RX);
    if (m && cmds.has(m[2])) cmds.get(m[2]).reply = { at: m[1].replace('T', ' '), text: m[3].slice(0, 700) };
  }
  return [...cmds.values()];
}
export function newCommandId(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `CMD-${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}-${crypto.randomBytes(2).toString('hex')}`;
}
