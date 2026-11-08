import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createOwlBrain, parseCommands, localAnswer, explicitForward, boardDigest, parseGeminiReply, coalesceGeminiReplyText, resolveProject, maskOwlSecrets } from './owl-brain.mjs';
import { setPlanningArchitectCliSpawnForTests } from './lib/planning-architect-cli.mjs';

after(() => setPlanningArchitectCliSpawnForTests(null));

const FAKE_GEMINI = 'AIza' + 'x'.repeat(35);
const FAKE_ELEVEN = 'sk_' + 'a1'.repeat(24);
const PROJECTS = [{ key: 'luna', name: 'Луна' }, { key: 'webmoon', name: 'WebMoon' }, { key: 'redhub', name: 'Red Hub' }, { key: 'vabes', name: 'Vabes' }];
const STATUS = {
  now: Date.UTC(2026, 10, 1, 0, 0), summary: { working: 2, idle: 1, cap: 0, stopped: 0, stuck: 0, releasesToday: 3, blockedToday: 1, unitsToday: 40 },
  machine: { ramFreeGB: 3.1, ramTotalGB: 24, cpu: 20 },
  lanes: [{ n: 1000, project: 'Vabes', lane: 'Codex', vendor: 'codex', state: 'working', note: 'итерация 4 мин', task: { item: 'W1-4', label: 'Код', title: 'детектор' } }, { n: 2, project: 'Луна', lane: 'Cursor B', vendor: 'cursor', state: 'working', task: { item: 'I1-F1', label: 'Исправление' } }, { n: 1001, project: 'Vabes', lane: 'Sonnet', state: 'idle' }],
  decisions: [{ id: 'RH-P0-4', project: 'Red Hub', what: 'Назови время живого теста бота', recommendation: 'Сейчас' }],
  attention: [{ level: 'red', who: 'Компьютер', text: 'память: свободно 2.7 ГБ' }],
  bottlenecks: [{ text: 'Память: свободно 2.7 ГБ из 24' }], releasesToday: [{ t: Date.UTC(2026, 10, 1), project: 'WebMoon', item: 'B4-S1', text: 'выпустил релиз' }], blockedToday: [], feed: [],
};

function setup(extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'owl-'));
  if (extra.licenseActive) {
    fs.writeFileSync(
      path.join(dir, 'owl.json'),
      JSON.stringify({
        licenseActive: true,
        planning: { architectChannel: 'cursor' },
        reasoning: {
          channel: 'cursor',
          enabled: { cursor: true, codex: true, claude: true, gemini: false, deepseek: false },
        },
      }),
    );
  }
  const forwarded = []; const calls = [];
  const responses = extra.responses || [];
  const fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const r = responses.shift();
    if (!r) throw new Error('unexpected fetch ' + url);
    return typeof r === 'function' ? r(url, init) : r;
  };
  const brain = createOwlBrain({
    dir, fetch, env: extra.env || {}, getStatus: () => STATUS, projects: () => PROJECTS,
    forward: (key, text, via) => { const f = { id: 'CMD-TEST-' + forwarded.length, key, name: PROJECTS.find((p) => p.key === key).name, text, via }; forwarded.push(f); return f; },
    readCommands: () => [], log: () => {},
  });
  return { dir, brain, forwarded, calls, responses };
}
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });
const geminiText = (obj) => json({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] }, finishReason: 'STOP' }] });

test('без ключей: статус без секретов, локальный доклад по табло', async () => {
  const { brain } = setup();
  const st = (await brain.handle({ op: 'status' })).data;
  assert.equal(st.owl.gemini.configured, false); assert.equal(st.owl.eleven.configured, false);
  const r = (await brain.handle({ op: 'chat', text: 'что происходит?', lang: 'ru' })).data;
  assert.equal(r.source, 'local'); assert.match(r.reply, /работают 2 цикла/); assert.match(r.reply, /Ждут тебя: 1 решение/);
});

test('чат совы + Cursor CLI: без ключа Gemini идёт через подписку', async () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (cmd === 'where.exe' || cmd === 'agent') {
      if (args?.[0] === '--version') return { status: 0, stdout: '1.0', stderr: '' };
      if (Array.isArray(args) && args.includes('-p')) {
        return { status: 0, stdout: 'На табло 2 цикла.', stderr: '' };
      }
      return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
    }
    return { status: 0, stdout: '', stderr: '' };
  });
  const { brain, calls } = setup({ licenseActive: true });
  const r = (await brain.handle({
    op: 'chat',
    text: 'Перечисли три гипотезы по задаче W161 для лейна O',
    lang: 'ru',
    project: 'vabes',
    architectProvider: 'cursor',
  })).data;
  assert.equal(r.source, 'cursor');
  assert.match(r.reply, /цикл|W161|план|гипотез/i);
  assert.equal(calls.length, 0, 'Gemini fetch не должен вызываться');
  setPlanningArchitectCliSpawnForTests(null);
});

test('чат совы: CLI недоступен — маршрут не настроен, без Gemini', async () => {
  setPlanningArchitectCliSpawnForTests(() => ({ status: 1, error: { code: 'ENOENT' }, stdout: '', stderr: '' }));
  const { brain, calls } = setup({ licenseActive: true });
  const r = (await brain.handle({
    op: 'chat',
    text: 'Перечисли три гипотезы по задаче W161 для лейна O',
    lang: 'ru',
    project: 'vabes',
    architectProvider: 'cursor',
  })).data;
  assert.equal(r.source, 'local');
  assert.match(r.reply, /маршрут не настроен/i);
  assert.ok(!String(r.reply).match(/ключ Gemini/i));
  assert.equal(calls.length, 0, 'Gemini fetch не должен вызываться');
  setPlanningArchitectCliSpawnForTests(null);
});

test('планирование + Cursor CLI: без ключа Gemini не просит Gemini', async () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (cmd === 'where.exe' || cmd === 'agent') {
      if (args?.[0] === '--version') return { status: 0, stdout: '1.0', stderr: '' };
      if (Array.isArray(args) && args.includes('-p')) {
        return { status: 0, stdout: 'Шаг 1: релиз.', stderr: '' };
      }
      return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
    }
    return { status: 0, stdout: '', stderr: '' };
  });
  const { brain, calls } = setup({ licenseActive: true });
  const r = (
    await brain.handle({
      op: 'chat',
      context: 'planning',
      architectProvider: 'cursor',
      text: 'что дальше по релизу?',
      project: 'vabes',
      lang: 'ru',
    })
  ).data;
  assert.equal(r.source, 'cursor');
  assert.match(r.reply, /Шаг 1/);
  assert.ok(!String(r.reply).match(/ключ Gemini/i));
  assert.equal(calls.length, 0, 'Gemini fetch не должен вызываться');
  setPlanningArchitectCliSpawnForTests(null);
});

test('явное «передай архитектору» без Gemini уходит слово в слово в выбранный проект', async () => {
  const { brain, forwarded } = setup();
  const r = (await brain.handle({ op: 'chat', text: 'Передай архитектору: подними приоритет мобильного пульта', project: 'vabes', lang: 'ru' })).data;
  assert.equal(forwarded.length, 1); assert.equal(forwarded[0].key, 'vabes'); assert.equal(forwarded[0].text, 'подними приоритет мобильного пульта');
  assert.ok(r.forwarded && r.forwarded.id);
});

test('ключ сохраняется в файл, наружу не отдаётся; неверный формат отклоняется', async () => {
  const { brain, dir } = setup();
  const bad = await brain.handle({ op: 'save', geminiKey: 'short key' });
  assert.equal(bad.code, 400);
  const ok = (await brain.handle({ op: 'save', geminiKey: FAKE_GEMINI, elevenKey: FAKE_ELEVEN, voice: { voiceRu: 'D5RRIJYa9pFwxiSpbGbR', speed: 1.05 } })).data;
  assert.equal(ok.ok, true); assert.equal(ok.owl.gemini.configured, true); assert.equal(ok.owl.eleven.configured, true);
  const dump = JSON.stringify(ok);
  assert.ok(!dump.includes(FAKE_GEMINI) && !dump.includes(FAKE_ELEVEN), 'ключ не должен попадать в ответ');
  assert.equal(fs.readFileSync(path.join(dir, 'secrets', 'gemini.key'), 'utf8').trim(), FAKE_GEMINI);
  assert.equal(ok.owl.voice.speed, 1.05);
});

test('Gemini: запрос с ключом в заголовке, табло в systemInstruction, секреты маскируются, команда уходит в проект из ответа', async () => {
  const ctx = setup({ responses: [geminiText({ reply: 'Передала архитектору WebMoon: ускорить биллинг.', speak: 'Передала архитектору.', forward: true, project: 'webmoon', command: 'Ускорить биллинг кабинета', mood: 'happy' })] });
  await ctx.brain.handle({ op: 'save', geminiKey: FAKE_GEMINI });
  const secretInText = 'sk_' + 'z9'.repeat(20);
  const r = (await ctx.brain.handle({ op: 'chat', text: 'скажи вебмуну ускорить биллинг, вот ключ ' + secretInText, lang: 'ru', architectProvider: 'gemini', history: [{ role: 'owl', text: 'Привет' }, { role: 'user', text: 'как дела' }, { role: 'owl', text: 'Норм' }] })).data;
  assert.equal(r.source, 'gemini'); assert.equal(r.mood, 'happy');
  const call = ctx.calls[0];
  assert.match(call.url, /models\/gemini-flash-latest:generateContent$/);
  assert.equal(call.init.headers['x-goog-api-key'], FAKE_GEMINI);
  assert.ok(!call.url.includes(FAKE_GEMINI), 'ключ не в URL');
  const body = JSON.parse(call.init.body);
  assert.match(body.systemInstruction.parts[0].text, /№1000 Vabes · Codex \(codex\): working/);
  assert.equal(body.contents[0].role, 'user', 'история начинается с user');
  assert.ok(!call.init.body.includes(secretInText), 'секрет владельца не уходит в Gemini');
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  assert.equal(ctx.forwarded.length, 1); assert.equal(ctx.forwarded[0].key, 'webmoon'); assert.equal(ctx.forwarded[0].text, 'Ускорить биллинг кабинета');
});

test('Gemini 404 → список моделей → лучшая flash → повтор', async () => {
  const ctx = setup({ responses: [json({ error: { message: 'models/x is not found' } }, 404), json({ models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }, { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] }, { name: 'models/gemini-3.1-flash-live-preview', supportedGenerationMethods: ['bidiGenerateContent'] }] }), geminiText({ reply: 'Всё спокойно.', forward: false })] });
  await ctx.brain.handle({ op: 'save', geminiKey: FAKE_GEMINI });
  const r = (await ctx.brain.handle({ op: 'chat', text: 'как дела', lang: 'ru', architectProvider: 'gemini' })).data;
  assert.equal(r.reply, 'Всё спокойно.'); assert.equal(r.model, 'gemini-3.8-flash');
  assert.match(ctx.calls[2].url, /gemini-3\.8-flash:generateContent/);
});

test('Gemini отклонил ключ → локальный ответ с предупреждением', async () => {
  const ctx = setup({ responses: [json({ error: { message: 'API key not valid. Please pass a valid API key.' } }, 400)] });
  await ctx.brain.handle({ op: 'save', geminiKey: FAKE_GEMINI });
  const r = (await ctx.brain.handle({ op: 'chat', text: 'что происходит', lang: 'ru', architectProvider: 'gemini' })).data;
  assert.equal(r.source, 'local'); assert.match(r.warning, /отклонил ключ/);
  const st = (await ctx.brain.handle({ op: 'status' })).data.owl;
  assert.equal(st.gemini.lastError.code, 'gemini-auth');
});

test('TTS: голос по языку, language_code для flash, кэш и дневной лимит', async () => {
  const audio = () => new Response(new Uint8Array([0x49, 0x44, 0x33, 1, 2, 3]), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
  const ctx = setup({ responses: [audio, audio] });
  await ctx.brain.handle({ op: 'save', elevenKey: FAKE_ELEVEN, voice: { voiceEn: 'pFZP5JQG7iQjIQuC4Bku', dailyChars: 30 } });
  const a = await ctx.brain.handle({ op: 'tts', text: 'Привет, Алекс', lang: 'ru' });
  assert.equal(a.type, 'audio'); assert.equal(a.cached, false); assert.equal(a.buffer.length, 6);
  const c0 = ctx.calls[0]; const p0 = JSON.parse(c0.init.body);
  assert.match(c0.url, /text-to-speech\/D5RRIJYa9pFwxiSpbGbR\?output_format=mp3_44100_64$/);
  assert.equal(c0.init.headers['xi-api-key'], FAKE_ELEVEN); assert.equal(p0.model_id, 'eleven_flash_v2_5'); assert.equal(p0.language_code, 'ru');
  const again = await ctx.brain.handle({ op: 'tts', text: 'Привет, Алекс', lang: 'ru' });
  assert.equal(again.cached, true); assert.equal(ctx.calls.length, 1);
  const en = await ctx.brain.handle({ op: 'tts', text: 'Hello', lang: 'en' });
  assert.match(ctx.calls[1].url, /pFZP5JQG7iQjIQuC4Bku/); assert.equal(en.type, 'audio');
  const over = await ctx.brain.handle({ op: 'tts', text: 'Очень длинная фраза больше лимита', lang: 'ru' });
  assert.equal(over.code, 429); assert.equal(over.data.error, 'daily-limit');
});

test('голоса: женские тёплые и голоса Луны выше, превью только https', async () => {
  const ctx = setup({ responses: [json({ voices: [{ voice_id: 'aaaaaaaaaaaaaaaaaaaa', name: 'Deep Man', labels: { gender: 'male' }, preview_url: 'http://x' }, { voice_id: 'D5RRIJYa9pFwxiSpbGbR', name: 'Victoria', labels: { gender: 'female', descriptive: 'gentle', age: 'middle_aged' }, preview_url: 'https://storage.googleapis.com/v.mp3' }] }), json({ tier: 'creator', character_count: 1000, character_limit: 290000 })] });
  await ctx.brain.handle({ op: 'save', elevenKey: FAKE_ELEVEN });
  const v = (await ctx.brain.handle({ op: 'voices', lang: 'ru' })).data;
  assert.equal(v.voices[0].id, 'D5RRIJYa9pFwxiSpbGbR'); assert.equal(v.voices[1].preview, null); assert.equal(v.subscription.limit, 290000);
});

test('разбор команд и ответов архитектора', () => {
  const t = ['# Ответы', '- 2026-11-01 04:30 · КОМАНДА ВЛАДЕЛЬЦА · CMD-1101-0430-ab12 · подними приоритет', '- 2026-11-01 04:31 · ОТВЕТ ВЛАДЕЛЬЦА · D1 · да', '- 2026-11-01 04:52 · ОТВЕТ АРХИТЕКТОРА · CMD-1101-0430-ab12 · поставил MOB-1 в очередь лейна O'].join('\n');
  const list = parseCommands(t, 'vabes', 'Vabes');
  assert.equal(list.length, 1); assert.equal(list[0].reply.text, 'поставил MOB-1 в очередь лейна O');
});

test('утилиты: проекты по псевдонимам, явная передача, маскирование, разбор ответа Gemini', () => {
  assert.equal(resolveProject('вебмун', PROJECTS, 'vabes'), 'webmoon');
  assert.equal(resolveProject('Red Hub', PROJECTS, 'vabes'), 'redhub');
  assert.equal(resolveProject('???', PROJECTS, 'vabes'), 'vabes');
  assert.equal(explicitForward('Передай архитектору: проверь RAM'), 'проверь RAM');
  assert.equal(explicitForward('что происходит?'), null);
  assert.equal(explicitForward('Скажи, что происходит?'), null);
  assert.equal(explicitForward('архитектору: смержи W1-4'), 'смержи W1-4');
  assert.equal(resolveProject('луне', PROJECTS, 'vabes'), 'luna');
  assert.equal(maskOwlSecrets('ключ ' + FAKE_GEMINI), 'ключ [SECRET]');
  assert.match(boardDigest(STATUS, 'ru'), /РЕШЕНИЯ ЖДУТ ВЛАДЕЛЬЦА: 1/);
  const parsed = parseGeminiReply({ candidates: [{ content: { parts: [{ text: 'думаю', thought: true }, { text: '{"reply":"Ок","forward":false}' }] } }] });
  assert.equal(parsed.reply, 'Ок');
  const rawJson = '{"project":"pulsatoria","forward":false,"mood":"calm"}';
  assert.equal(coalesceGeminiReplyText({ forward: false }, rawJson), '');
  assert.equal(
    parseGeminiReply({
      candidates: [{ content: { parts: [{ text: '{"reply":"Текст","project":"vabes","forward":false}' }] }, finishReason: 'STOP' }],
    }).reply,
    'Текст',
  );
  assert.equal(localAnswer('что ждёт меня', STATUS, 'ru').mood, 'attention');
});
