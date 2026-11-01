// Vabes · мозг и голос совы (W77/W78).
// Gemini отвечает владельцу по живому табло и передаёт поручения оркестратору (архитектор, лейн O);
// ElevenLabs озвучивает ответы. Ключи вводит только владелец в Настройках: они лежат в
// %LOCALAPPDATA%\Vabes\secrets\*.key, наружу (в браузер, логи, доски, Gemini) не уходят никогда.
// Без ключей сова работает локально: доклад по табло + передача команд + голос браузера.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const OWL_VERSION = '1.0.0';
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const ELEVEN_BASE = 'https://api.elevenlabs.io';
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
  gemini: { model: 'gemini-flash-latest', temperature: 0.6 },
  voice: {
    provider: 'auto', // auto: ElevenLabs при ключе, иначе голос браузера · elevenlabs · browser · off
    model: 'eleven_flash_v2_5', voiceRu: 'D5RRIJYa9pFwxiSpbGbR', voiceEn: 'D5RRIJYa9pFwxiSpbGbR',
    speed: 1.0, stability: 0.45, similarity: 0.8, style: 0.15,
    speakReplies: true, speakEvents: true, dailyChars: 20000,
  },
  forwardDefault: 'vabes',
});
const SECRET_RX = /\b\d{8,10}:[A-Za-z0-9_-]{30,}\b|\bsk-[A-Za-z0-9_-]{20,}\b|\bsk_[A-Za-z0-9]{30,}\b|\bAIza[0-9A-Za-z_-]{30,}\b|\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bAKIA[0-9A-Z]{16}\b|\bxox[baprs]-[A-Za-z0-9-]{20,}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----/g;
export const maskOwlSecrets = (s) => String(s ?? '').replace(SECRET_RX, '[SECRET]');
const KEY_RX = /^[A-Za-z0-9_\-.]{20,200}$/;
const VOICE_RX = /^[A-Za-z0-9]{8,40}$/;
const MODEL_RX = /^[A-Za-z0-9._\-]{3,80}$/;
const clamp = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
const oneLine = (s, n = 300) => maskOwlSecrets(String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, n);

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
    reply = en ? 'Without Gemini I only understand status questions. If this is an instruction, start with «Tell the architect:» — I will pass it on word for word.' : 'Без Gemini я понимаю только вопросы о состоянии. Если это поручение — начни с «Передай архитектору:», передам слово в слово.';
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
export function systemPrompt(lang, projects, digest) {
  const list = projects.map((p) => `${p.key} (${p.name})`).join(', ');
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
  return {
    reply: oneLine(out.reply || out.speak || '', 1200),
    speak: oneLine(out.speak || out.reply || '', 400),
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
  const fetchImpl = options.fetch || globalThis.fetch;
  const env = options.env || process.env;
  const now = options.now || (() => Date.now());
  const SETFILE = path.join(dir, 'owl.json');
  const USAGEFILE = path.join(dir, 'owl-usage.json');
  const SECDIR = path.join(dir, 'secrets');
  const KEYFILE = { gemini: path.join(SECDIR, 'gemini.key'), eleven: path.join(SECDIR, 'elevenlabs.key') };
  const cache = new Map(); let cacheBytes = 0;
  let voicesCache = null; let modelsCache = null; let resolvedModel = null; let lastError = { gemini: null, eleven: null };

  const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
  const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(v, null, 2)); fs.renameSync(tmp, f); };
  function settings() {
    const raw = readJson(SETFILE, {}) || {};
    return {
      gemini: { ...DEFAULTS.gemini, ...(raw.gemini || {}) },
      voice: { ...DEFAULTS.voice, ...(raw.voice || {}) },
      forwardDefault: raw.forwardDefault || DEFAULTS.forwardDefault,
    };
  }
  function keyOf(kind) {
    try { const k = fs.readFileSync(KEYFILE[kind], 'utf8').trim(); if (KEY_RX.test(k)) return { key: k, source: 'file', at: fs.statSync(KEYFILE[kind]).mtimeMs }; } catch {}
    const e = kind === 'gemini' ? (env.GEMINI_API_KEY || env.GOOGLE_API_KEY || env.GOOGLE_GENERATIVE_AI_API_KEY) : (env.ELEVENLABS_API_KEY || env.XI_API_KEY);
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
  function commands(limit = 8) { try { return (readCommands && readCommands(limit)) || []; } catch { return []; } }

  function publicStatus() {
    const s = settings(); const g = keyOf('gemini'); const e = keyOf('eleven'); const u = usage();
    return {
      version: OWL_VERSION,
      gemini: { configured: !!g, source: g ? g.source : null, savedAt: g && g.at ? g.at : null, model: s.gemini.model, activeModel: resolvedModel || s.gemini.model, lastError: lastError.gemini },
      eleven: { configured: !!e, source: e ? e.source : null, savedAt: e && e.at ? e.at : null, lastError: lastError.eleven },
      voice: { ...s.voice },
      forwardDefault: s.forwardDefault,
      usage: { day: u.day, ttsChars: u.ttsChars || 0, ttsCalls: u.ttsCalls || 0, geminiCalls: u.geminiCalls || 0 },
      lunaVoices: LUNA_VOICES, elevenModels: ELEVEN_MODELS,
      projects: projectList(),
      commands: commands(8),
    };
  }

  function save(body) {
    const cur = readJson(SETFILE, {}) || {};
    const next = { gemini: { ...(cur.gemini || {}) }, voice: { ...(cur.voice || {}) }, forwardDefault: cur.forwardDefault };
    const lang = body.lang === 'en' ? 'en' : 'ru';
    for (const [field, kind] of [['geminiKey', 'gemini'], ['elevenKey', 'eleven']]) {
      if (body[field] == null || body[field] === '') continue;
      const k = String(body[field]).trim();
      if (!KEY_RX.test(k)) throw new OwlError('invalid-key', lang === 'en' ? 'The key format looks wrong — paste the whole key without spaces.' : 'Формат ключа не похож на ключ — вставь его целиком, без пробелов.');
      fs.mkdirSync(SECDIR, { recursive: true });
      fs.writeFileSync(KEYFILE[kind], k + '\n', { mode: 0o600 });
      lastError[kind] = null;
      if (kind === 'gemini') { resolvedModel = null; modelsCache = null; } else { voicesCache = null; }
      log(`owl: ${kind} key saved (${k.length} chars)`);
    }
    for (const [flag, kind] of [['clearGemini', 'gemini'], ['clearEleven', 'eleven']]) {
      if (body[flag] === true) { try { fs.renameSync(KEYFILE[kind], KEYFILE[kind] + '.removed-' + new Date(now()).toISOString().replace(/[:.]/g, '-')); } catch {} lastError[kind] = null; log(`owl: ${kind} key removed by owner`); }
    }
    const g = body.gemini || {}; const v = body.voice || {};
    if (g.model != null) { const m = String(g.model).trim(); if (!MODEL_RX.test(m)) throw new OwlError('invalid-model', lang === 'en' ? 'Invalid Gemini model id.' : 'Неверное имя модели Gemini.'); next.gemini.model = m; resolvedModel = null; }
    if (g.temperature != null) next.gemini.temperature = clamp(g.temperature, 0, 1.5, DEFAULTS.gemini.temperature);
    if (v.provider != null) { if (!['auto', 'elevenlabs', 'browser', 'off'].includes(v.provider)) throw new OwlError('invalid-provider', 'provider'); next.voice.provider = v.provider; }
    if (v.model != null) { const m = String(v.model).trim(); if (!MODEL_RX.test(m)) throw new OwlError('invalid-model', lang === 'en' ? 'Invalid voice model id.' : 'Неверное имя модели голоса.'); next.voice.model = m; }
    for (const f of ['voiceRu', 'voiceEn']) if (v[f] != null) { const id = String(v[f]).trim(); if (!VOICE_RX.test(id)) throw new OwlError('invalid-voice', lang === 'en' ? 'Invalid voice id.' : 'Неверный ID голоса.'); next.voice[f] = id; }
    if (v.speed != null) next.voice.speed = clamp(v.speed, 0.7, 1.2, 1);
    if (v.stability != null) next.voice.stability = clamp(v.stability, 0, 1, DEFAULTS.voice.stability);
    if (v.similarity != null) next.voice.similarity = clamp(v.similarity, 0, 1, DEFAULTS.voice.similarity);
    if (v.style != null) next.voice.style = clamp(v.style, 0, 1, DEFAULTS.voice.style);
    if (v.dailyChars != null) next.voice.dailyChars = Math.round(clamp(v.dailyChars, 0, 1000000, DEFAULTS.voice.dailyChars));
    for (const f of ['speakReplies', 'speakEvents']) if (v[f] != null) next.voice[f] = v[f] === true;
    if (body.forwardDefault != null) next.forwardDefault = resolveProject(body.forwardDefault, projectList(), DEFAULTS.forwardDefault);
    writeJson(SETFILE, next);
    return { ok: true, message: tr(lang, 'saved'), owl: publicStatus() };
  }

  async function http(url, init, timeoutMs) {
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

  async function askGemini({ text, lang, history, S, cmds }) {
    const k = keyOf('gemini'); if (!k) return null;
    const s = settings(); const projs = projectList();
    const digest = boardDigest(S, lang, cmds);
    const contents = [];
    for (const h of (Array.isArray(history) ? history : []).slice(-10)) {
      const t = oneLine(h && h.text, 700); if (!t) continue;
      contents.push({ role: h.role === 'owl' ? 'model' : 'user', parts: [{ text: t }] });
    }
    while (contents.length && contents[0].role !== 'user') contents.shift();
    contents.push({ role: 'user', parts: [{ text: oneLine(text, 2000) }] });
    const body = {
      systemInstruction: { parts: [{ text: systemPrompt(lang, projs, digest) }] },
      contents,
      generationConfig: { temperature: s.gemini.temperature, maxOutputTokens: 2048, responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA },
    };
    const call = async (model) => http(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': k.key }, body: JSON.stringify(body) }, 30000);
    let model = resolvedModel || s.gemini.model;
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
    const text = String(body.text || '').slice(0, 4000);
    if (!text.trim()) throw new OwlError('empty', lang === 'en' ? 'Say something to the owl.' : 'Скажи сове что-нибудь.');
    let S = null; try { S = getStatus(); } catch (e) { log('owl: status failed ' + e.message); }
    const cmds = commands(8); const projs = projectList(); const s = settings();
    const uiProject = resolveProject(body.project, projs, s.forwardDefault);
    // Явное «передай архитектору: …» уходит без нейросети, слово в слово.
    const direct = explicitForward(text);
    if (direct && !keyOf('gemini')) {
      const fwd = forward(uiProject, direct, 'сова');
      const reply = lang === 'en' ? `Sent to the architect (${fwd.name}): «${oneLine(direct, 160)}». The reply will appear here.` : `Передала архитектору (${fwd.name}): «${oneLine(direct, 160)}». Ответ появится здесь.`;
      return { ok: true, source: 'local', reply, speak: lang === 'en' ? 'Sent to the architect.' : 'Передала архитектору.', mood: 'happy', forwarded: fwd };
    }
    let answer = null; let source = 'local'; let warning = null;
    if (keyOf('gemini')) {
      try { answer = await askGemini({ text, lang, history: body.history, S, cmds }); source = 'gemini'; }
      catch (e) { warning = e instanceof OwlError ? tr(lang, e.code === 'gemini-auth' ? 'geminiAuth' : e.code === 'gemini-quota' ? 'geminiQuota' : e.code === 'gemini-model' ? 'geminiModel' : 'geminiDown') : tr(lang, 'geminiDown'); }
      if (answer && answer.empty) { answer = null; warning = tr(lang, 'geminiDown'); }
    }
    if (!answer) {
      const loc = localAnswer(text, S, lang, cmds);
      if (direct) {
        const fwd = forward(uiProject, direct, 'сова');
        return { ok: true, source: 'local', warning, reply: (lang === 'en' ? `Sent to the architect (${fwd.name}).` : `Передала архитектору (${fwd.name}).`), speak: lang === 'en' ? 'Sent to the architect.' : 'Передала архитектору.', mood: 'happy', forwarded: fwd };
      }
      return { ok: true, source: 'local', warning: warning || (keyOf('gemini') ? null : tr(lang, 'noGeminiKey')), ...loc };
    }
    let forwarded = null;
    if (answer.forward && answer.command) {
      const key = resolveProject(answer.project, projs, uiProject);
      forwarded = forward(key, answer.command, 'сова');
    }
    return { ok: true, source, model: answer.model, reply: answer.reply || (lang === 'en' ? 'Done.' : 'Готово.'), speak: answer.speak || answer.reply, mood: answer.mood, forwarded, truncated: answer.truncated || false };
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
    if (s.provider === 'off' || s.provider === 'browser') throw new OwlError('provider-browser', 'browser voice selected', 409);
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

  async function test(body) {
    const lang = body.lang === 'en' ? 'en' : 'ru'; const out = { ok: true };
    if (body.target !== 'eleven') {
      if (!keyOf('gemini')) out.gemini = { ok: false, message: tr(lang, 'noGeminiKey') };
      else {
        try { const list = await geminiModels(true); const want = settings().gemini.model; const has = list.some((m) => m.id === want) || /latest$/.test(want); out.gemini = { ok: true, models: list.slice(0, 40), modelOk: has, suggested: has ? want : pickFlash(list), message: lang === 'en' ? `Key works. Models available: ${list.length}.` : `Ключ работает. Доступно моделей: ${list.length}.` }; }
        catch (e) { out.gemini = { ok: false, message: e.code === 'gemini-auth' ? tr(lang, 'geminiAuth') : `${tr(lang, 'geminiDown')} ${e.message || ''}`.trim() }; }
      }
    }
    if (body.target !== 'gemini') {
      if (!keyOf('eleven')) out.eleven = { ok: false, message: tr(lang, 'noElevenKey') };
      else {
        try { const v = await voices({ lang, force: true }); out.eleven = { ok: true, voices: v.voices.length, subscription: v.subscription, message: lang === 'en' ? `Key works. Voices in the account: ${v.voices.length}.` : `Ключ работает. Голосов в аккаунте: ${v.voices.length}.` }; }
        catch (e) { out.eleven = { ok: false, message: e.message }; }
      }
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
