import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createOwlBrain,
  parseCommands,
  localAnswer,
  explicitForward,
  boardDigest,
  parseGeminiReply,
  coalesceGeminiReplyText,
  resolveProject,
  maskOwlSecrets,
  chatText,
} from './owl-brain.mjs';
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
  const logFn = extra.log || (() => {});
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'owl-'));
  const projectFolders = PROJECTS.map((p) => {
    const folder = path.join(dir, 'repos', p.key);
    fs.mkdirSync(folder, { recursive: true });
    return { key: p.key, folder };
  });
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
  const controlCalls = [];
  const brain = createOwlBrain({
    dir, fetch, env: extra.env || {}, getStatus: () => STATUS, projects: () => PROJECTS,
    projectFolders: () => projectFolders,
    loadPlanningPassport: extra.loadPlanningPassport,
    forward: (key, text, via) => { const f = { id: 'CMD-TEST-' + forwarded.length, key, name: PROJECTS.find((p) => p.key === key).name, text, via }; forwarded.push(f); return f; },
    readCommands: () => [], log: logFn,
    runCycleControl: extra.runCycleControl || ((p) => { controlCalls.push(p); return [`lane ${p.lane}: queued`]; }),
    logOwnerCycleAction: extra.logOwnerCycleAction || (() => {}),
  });
  return { dir, brain, forwarded, calls, responses, controlCalls };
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

test('chatText keeps paragraph breaks and allows long planning replies', () => {
  assert.equal(chatText('a\r\n\r\n- b\n- c'), 'a\n\n- b\n- c');
  const long = 'x'.repeat(20_000);
  assert.equal(chatText(long).length, 20_000);
});

test('planning architect CLI failure logs architect-channel line on main thread', async () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\codex.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    if (args?.[0] === 'exec') {
      return {
        status: 2,
        stderr: "error: the argument '--sandbox <SANDBOX_MODE>' cannot be used with '--approve-for-me'",
      };
    }
    return { status: 0, stdout: 'C:\\bin\\codex.exe', stderr: '' };
  });
  const logs = [];
  try {
    const { brain } = setup({ licenseActive: true, log: (line) => logs.push(line) });
    await brain.handle({
      op: 'chat',
      context: 'planning',
      architectProvider: 'codex',
      text: 'ping',
      project: 'vabes',
      lang: 'ru',
    });
    assert.equal(logs.length, 1);
    assert.match(logs[0], /architect-channel codex usage exit=2/);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
  }
});

test('planning rejects invalid architectModel before any CLI spawn', async () => {
  let spawns = 0;
  setPlanningArchitectCliSpawnForTests((cmd) => {
    spawns += 1;
    return { status: 0, stdout: 'ok', stderr: '' };
  });
  try {
    const { brain } = setup({ licenseActive: true });
    const unknown = (await brain.handle({
      op: 'chat',
      context: 'planning',
      architectProvider: 'claude',
      architectModel: 'gpt-99',
      text: 'ping',
      project: 'vabes',
      lang: 'ru',
    })).data;
    assert.equal(unknown.ok, false);
    assert.equal(unknown.error, 'invalid-model');
    const forbidden = (await brain.handle({
      op: 'chat',
      context: 'planning',
      architectProvider: 'claude',
      architectModel: 'op us',
      text: 'ping',
      project: 'vabes',
      lang: 'ru',
    })).data;
    assert.equal(forbidden.ok, false);
    assert.equal(forbidden.error, 'invalid-model');
    assert.equal(spawns, 0);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
  }
});

test('planning architect CLI failure returns ok:false with error class', async () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\codex.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    if (args?.[0] === 'exec') {
      return {
        status: 2,
        stderr: "error: the argument '--sandbox <SANDBOX_MODE>' cannot be used with '--approve-for-me'",
      };
    }
    return { status: 0, stdout: 'C:\\bin\\codex.exe', stderr: '' };
  });
  try {
    const { brain } = setup({ licenseActive: true });
    const r = (
      await brain.handle({
        op: 'chat',
        context: 'planning',
        architectProvider: 'codex',
        text: 'ping',
        project: 'vabes',
        lang: 'ru',
      })
    ).data;
    assert.equal(r.ok, false);
    assert.equal(r.error, 'usage');
    assert.match(r.message, /неверными параметрами/i);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
  }
});

test('planning chat passes its scoped checkpoint to the selected CLI route', async () => {
  const chatId = '4a56f846-8435-4f3a-813a-6e46daecbe2a';
  const checkpoint = 'BEGIN VABES CONVERSATION PASSPORT\n| Goal: Module-A [message:p-100]\nEND VABES CONVERSATION PASSPORT';
  const loads = [];
  let cliPrompt = '';
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\agent.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    cliPrompt = args.at(-1);
    return { status: 0, stdout: 'Checkpoint seen.', stderr: '' };
  });
  try {
    const { brain } = setup({ licenseActive: true, loadPlanningPassport: async (identity, options) => {
      loads.push({ identity, options });
      return { revision: 1, text: checkpoint };
    } });
    const result = (await brain.handle({ op: 'chat', context: 'planning', architectProvider: 'cursor',
      text: 'What next?', project: 'luna', thread: 'project-architect', chatId, passportReady: true, lang: 'ru' })).data;
    assert.equal(result.source, 'cursor');
    assert.deepEqual(loads[0].identity, { projectKey: 'luna', thread: 'project-architect', chatId });
    assert.equal(loads[0].options.maxChars, 1200);
    assert.match(cliPrompt, /Goal: Module-A \[message:p-100\]/);
  } finally { setPlanningArchitectCliSpawnForTests(null); }
});

test('чат совы + Cursor CLI: без ключа Gemini идёт через подписку', async () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (cmd === 'where.exe' || /(?:^|[\\/])agent(?:\.cmd|\.exe)?$/i.test(String(cmd))) {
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
  assert.equal(r.source, 'cursor', r.reply);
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
  assert.match(r.reply, /не найден на этом компьютере/i);
  assert.ok(!String(r.reply).match(/ключ Gemini/i));
  assert.equal(calls.length, 0, 'Gemini fetch не должен вызываться');
  setPlanningArchitectCliSpawnForTests(null);
});

test('планирование + Cursor CLI: без ключа Gemini не просит Gemini', async () => {
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (cmd === 'where.exe' || /(?:^|[\\/])agent(?:\.cmd|\.exe)?$/i.test(String(cmd))) {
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
  assert.equal(r.source, 'cursor', r.reply);
  assert.match(r.reply, /Шаг 1/);
  assert.ok(!String(r.reply).match(/ключ Gemini/i));
  assert.equal(calls.length, 0, 'Gemini fetch не должен вызываться');
  setPlanningArchitectCliSpawnForTests(null);
});

test('planning Claude Code uses one native session per Vabes chat across turns', async () => {
  const sessionA = '11111111-1111-4111-8111-111111111111';
  const sessionB = '22222222-2222-4222-8222-222222222222';
  const chatA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const chatB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const used = [];
  setPlanningArchitectCliSpawnForTests((cmd, args) => {
    if (cmd === 'where.exe') return { status: 0, stdout: 'C:\\bin\\claude.exe', stderr: '' };
    if (args?.[0] === '--version') return { status: 0, stdout: '1', stderr: '' };
    const resumeAt = args.indexOf('--resume');
    const sessionId = resumeAt >= 0 ? args[resumeAt + 1] : used.length === 2 ? sessionB : sessionA;
    used.push({ resume: resumeAt >= 0, sessionId });
    return { status: 0, stdout: JSON.stringify({ type: 'result', result: 'Claude reply', session_id: sessionId }), stderr: '' };
  });
  try {
    const { brain, dir } = setup({ licenseActive: true });
    const body = { op: 'chat', context: 'planning', architectProvider: 'claude', project: 'vabes', thread: 'architect', lang: 'ru' };
    const a = (await brain.handle({ ...body, chatId: chatA, text: 'first' })).data;
    const b = (await brain.handle({ ...body, chatId: chatA, text: 'second' })).data;
    const c = (await brain.handle({ ...body, chatId: chatB, text: 'other chat' })).data;
    assert.equal(a.source, 'claude');
    assert.equal(b.source, 'claude');
    assert.equal(c.source, 'claude');
    assert.deepEqual(used, [
      { resume: false, sessionId: sessionA },
      { resume: true, sessionId: sessionA },
      { resume: false, sessionId: sessionB },
    ]);
    assert.equal(fs.readdirSync(path.join(dir, 'claude-chat-sessions')).length, 2);
  } finally { setPlanningArchitectCliSpawnForTests(null); }
});

test('явное «передай архитектору» без Gemini уходит слово в слово в выбранный проект', async () => {
  const { brain, forwarded } = setup();
  const r = (await brain.handle({ op: 'chat', text: 'Передай архитектору: подними приоритет мобильного пульта', project: 'vabes', lang: 'ru' })).data;
  assert.equal(forwarded.length, 1); assert.equal(forwarded[0].key, 'vabes'); assert.equal(forwarded[0].text, 'подними приоритет мобильного пульта');
  assert.ok(r.forwarded && r.forwarded.id);
});

test('explicit command route returns a queue receipt for the selected project', async () => {
  const { brain, forwarded } = setup();
  const result = (await brain.handle({ op: 'command', project: 'webmoon', source: 'board', text: '[Переслано из чата vabes] Проверь решение', lang: 'ru' })).data;
  assert.equal(forwarded.length, 1);
  assert.equal(forwarded[0].key, 'webmoon');
  assert.equal(forwarded[0].via, 'табло');
  assert.equal(result.forwarded.id, forwarded[0].id);
  assert.equal(result.forwarded.key, 'webmoon');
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

test('Gemini API remains disabled after saving a key and refuses chat and connection tests without a fetch', async () => {
  const ctx = setup({ responses: [geminiText({ reply: 'should not be reached' })] });
  await ctx.brain.handle({ op: 'save', geminiKey: FAKE_GEMINI });
  const status = (await ctx.brain.handle({ op: 'status' })).data.owl;
  assert.equal(status.gemini.configured, true);
  assert.equal(status.gemini.apiEnabled, false);
  const chat = (await ctx.brain.handle({ op: 'chat', text: 'plan a module', architectProvider: 'gemini', planning: true })).data;
  assert.equal(chat.source, 'local');
  assert.match(chat.reply, /Gemini API отключён/);
  const probe = (await ctx.brain.handle({ op: 'test', target: 'gemini' })).data;
  assert.equal(probe.gemini.ok, false);
  assert.match(probe.gemini.message, /Gemini API отключён/);
  assert.equal(ctx.calls.length, 0);
  assert.equal((await ctx.brain.handle({ op: 'status' })).data.owl.usage.geminiCalls, 0);
});

test('a Gemini API key inherited from the environment does not enable Google requests', async () => {
  const ctx = setup({ env: { GEMINI_API_KEY: FAKE_GEMINI } });
  const status = (await ctx.brain.handle({ op: 'status' })).data.owl;
  assert.equal(status.gemini.configured, true);
  assert.equal(status.gemini.apiEnabled, false);
  const result = (await ctx.brain.handle({ op: 'chat', text: 'draft', architectProvider: 'gemini', context: 'planning' })).data;
  assert.equal(result.source, 'local');
  assert.match(result.reply, /Gemini API отключён/);
  assert.equal(ctx.calls.length, 0);
});

test('Gemini API requires an explicit true setting and can be disabled again', async () => {
  const ctx = setup({ responses: [geminiText({ reply: 'allowed' })] });
  await ctx.brain.handle({ op: 'save', geminiKey: FAKE_GEMINI, gemini: { apiEnabled: 'true' } });
  assert.equal((await ctx.brain.handle({ op: 'status' })).data.owl.gemini.apiEnabled, false);
  await ctx.brain.handle({ op: 'save', gemini: { apiEnabled: true } });
  assert.equal((await ctx.brain.handle({ op: 'status' })).data.owl.gemini.apiEnabled, true);
  const allowed = (await ctx.brain.handle({ op: 'chat', text: 'plan', architectProvider: 'gemini', planning: true })).data;
  assert.equal(allowed.source, 'gemini');
  assert.equal(ctx.calls.length, 1);
  await ctx.brain.handle({ op: 'save', gemini: { apiEnabled: false } });
  await ctx.brain.handle({ op: 'chat', text: 'plan again', architectProvider: 'gemini', planning: true });
  assert.equal(ctx.calls.length, 1);
});

test('MCP switches and reasoning route survive an unrelated save and a new brain instance', async () => {
  const { brain, dir } = setup({ licenseActive: true });
  await brain.handle({ op: 'save', mcp: { enabled: false, privacy: true, primaryConnector: true }, reasoning: { mode: 'mcp-connector' } });
  await brain.handle({ op: 'save', voice: { speed: 1.1 } });
  const fresh = createOwlBrain({ dir, env: {}, getStatus: () => STATUS, projects: () => PROJECTS, forward: () => null, readCommands: () => [], log: () => {} });
  const owl = (await fresh.handle({ op: 'status' })).data.owl;
  assert.deepEqual(owl.mcp, { enabled: false, privacy: true, primaryConnector: true });
  assert.equal(owl.reasoning.mode, 'mcp-connector');
});

test('Gemini: запрос с ключом в заголовке, табло в systemInstruction, секреты маскируются, команда уходит в проект из ответа', async () => {
  const ctx = setup({ responses: [geminiText({ reply: 'Передала архитектору WebMoon: ускорить биллинг.', speak: 'Передала архитектору.', forward: true, project: 'webmoon', command: 'Ускорить биллинг кабинета', mood: 'happy' })] });
  await ctx.brain.handle({ op: 'save', geminiKey: FAKE_GEMINI, gemini: { apiEnabled: true } });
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
  await ctx.brain.handle({ op: 'save', geminiKey: FAKE_GEMINI, gemini: { apiEnabled: true } });
  const r = (await ctx.brain.handle({ op: 'chat', text: 'как дела', lang: 'ru', architectProvider: 'gemini' })).data;
  assert.equal(r.reply, 'Всё спокойно.'); assert.equal(r.model, 'gemini-3.8-flash');
  assert.match(ctx.calls[2].url, /gemini-3\.8-flash:generateContent/);
});

test('Gemini отклонил ключ → локальный ответ с предупреждением', async () => {
  const ctx = setup({ responses: [json({ error: { message: 'API key not valid. Please pass a valid API key.' } }, 400)] });
  await ctx.brain.handle({ op: 'save', geminiKey: FAKE_GEMINI, gemini: { apiEnabled: true } });
  const r = (await ctx.brain.handle({ op: 'chat', text: 'что происходит', lang: 'ru', architectProvider: 'gemini' })).data;
  assert.equal(r.source, 'local'); assert.match(r.warning, /отклонил ключ/);
  const st = (await ctx.brain.handle({ op: 'status' })).data.owl;
  assert.equal(st.gemini.lastError.code, 'gemini-auth');
});

test('settings accept local and tts operation refuses it without outbound calls', async () => {
  const ctx = setup();
  await ctx.brain.handle({ op: 'save', voice: { provider: 'local' } });
  const st = (await ctx.brain.handle({ op: 'status' })).data.owl;
  assert.equal(st.voice.provider, 'local');
  const blocked = await ctx.brain.handle({ op: 'tts', text: 'Привет', lang: 'ru' });
  assert.equal(blocked.code, 409);
  assert.equal(blocked.data.error, 'provider-browser');
  assert.equal(ctx.calls.length, 0);
  const bad = await ctx.brain.handle({ op: 'save', voice: { provider: 'unknown' } });
  assert.equal(bad.data?.error, 'invalid-provider');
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

test('OWNER-CMD-1: planning chat answers cycle status locally', async () => {
  const { brain } = setup();
  const r = (await brain.handle({
    op: 'chat',
    text: 'статус цикла 1000',
    lang: 'ru',
    context: 'planning',
    project: 'vabes',
  })).data;
  assert.equal(r.source, 'local');
  assert.match(r.reply, /1000/);
});

test('OWNER-CMD-1: confirm runs one cycle control', async () => {
  const { brain, controlCalls } = setup();
  const ask = (await brain.handle({
    op: 'chat',
    text: 'запусти цикл 1000',
    lang: 'ru',
    context: 'planning',
    project: 'vabes',
    thread: 'architect',
  })).data;
  assert.match(ask.reply, /«да»/);
  assert.equal(controlCalls.length, 0);
  const yes = (await brain.handle({
    op: 'chat',
    text: 'да',
    lang: 'ru',
    context: 'planning',
    project: 'vabes',
    thread: 'architect',
  })).data;
  assert.equal(controlCalls.length, 1);
  assert.equal(controlCalls[0].lane, 1000);
  assert.equal(yes.source, 'local');
});

test('OWNER-CMD-1 off: status question uses legacy localAnswer', async () => {
  const { brain, dir } = setup();
  fs.writeFileSync(path.join(dir, 'owl.json'), JSON.stringify({ ownerCommands: false, planning: { architectChannel: 'cursor' } }));
  const r = (await brain.handle({ op: 'chat', text: 'что происходит?', lang: 'ru' })).data;
  assert.equal(r.source, 'local');
  assert.match(r.reply, /работают/);
});

test('OWNER-CMD-1: explicit forward clears pending cycle command', async () => {
  const { brain, controlCalls } = setup();
  await brain.handle({
    op: 'chat',
    text: 'запусти цикл 1000',
    lang: 'ru',
    context: 'planning',
    project: 'vabes',
    thread: 'architect',
  });
  await brain.handle({
    op: 'chat',
    text: 'Передай архитектору: проверь RAM',
    lang: 'ru',
    context: 'planning',
    project: 'vabes',
    thread: 'architect',
  });
  const yes = (await brain.handle({
    op: 'chat',
    text: 'да',
    lang: 'ru',
    context: 'planning',
    project: 'vabes',
    thread: 'architect',
  })).data;
  assert.equal(controlCalls.length, 0);
  assert.doesNotMatch(String(yes.reply || ''), /lane 1000/);
});

test('OWNER-CMD-1: voice origin journals via voice', async () => {
  const journal = [];
  const { brain } = setup({ logOwnerCycleAction: (_k, line) => journal.push(line) });
  await brain.handle({
    op: 'chat',
    text: 'запусти цикл 1000',
    lang: 'ru',
    context: 'planning',
    project: 'vabes',
    thread: 'architect',
  });
  await brain.handle({
    op: 'chat',
    text: 'да',
    lang: 'ru',
    context: 'planning',
    project: 'vabes',
    thread: 'architect',
    voice: true,
    via: 'voice',
  });
  assert.equal(journal.length, 1);
  assert.match(journal[0], /via voice/);
});

test('OWNER-CMD-1 off: cycle command offers no confirmation', async () => {
  const { brain, dir, controlCalls } = setup();
  fs.writeFileSync(path.join(dir, 'owl.json'), JSON.stringify({ ownerCommands: false, planning: { architectChannel: 'cursor' } }));
  const r = (await brain.handle({
    op: 'chat',
    text: 'запусти цикл 1000',
    lang: 'ru',
    context: 'planning',
    project: 'vabes',
    thread: 'architect',
  })).data;
  assert.doesNotMatch(String(r.reply || ''), /«да»/);
  assert.equal(controlCalls.length, 0);
});

test('OWNER-CMD-1: passport-only command text does not arm pending', async () => {
  const { brain, controlCalls } = setup({
    loadPlanningPassport: async () => ({ text: 'запусти цикл 1000' }),
  });
  const r = (await brain.handle({
    op: 'chat',
    text: 'привет',
    lang: 'ru',
    context: 'planning',
    project: 'vabes',
    thread: 'architect',
    passportReady: true,
    chatId: 'chat-passport',
  })).data;
  assert.doesNotMatch(String(r.reply || ''), /«да»/);
  assert.equal(controlCalls.length, 0);
  await brain.handle({
    op: 'chat',
    text: 'да',
    lang: 'ru',
    context: 'planning',
    project: 'vabes',
    thread: 'architect',
    chatId: 'chat-passport',
  });
  assert.equal(controlCalls.length, 0);
});

test('OWNER-CMD-1: command in history is ignored; current text only', async () => {
  const { brain, controlCalls } = setup();
  const ask = (await brain.handle({
    op: 'chat',
    text: 'привет',
    lang: 'ru',
    context: 'planning',
    project: 'vabes',
    thread: 'architect',
    history: [{ role: 'user', text: 'запусти цикл 1000' }],
  })).data;
  assert.doesNotMatch(String(ask.reply || ''), /Скажи «да»/);
  assert.equal(controlCalls.length, 0);

  const yes = (await brain.handle({
    op: 'chat',
    text: 'да',
    lang: 'ru',
    context: 'planning',
    project: 'vabes',
    thread: 'architect',
    history: [{ role: 'user', text: 'запусти цикл 1000' }],
  })).data;
  assert.equal(controlCalls.length, 0);
  assert.doesNotMatch(String(yes.reply || ''), /lane \d+: queued/);
});
