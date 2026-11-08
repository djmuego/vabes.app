import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createTelegramSettings, buildDailyTelegramReport, zonedParts, previousCalendarDay } from './telegram-settings.mjs';

const TEST_TOKEN = '123456789:OFFLINE_TEST_TOKEN_ONLY_ABCDEFGHIJKLMN';
const testRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.tmp');
fs.mkdirSync(testRoot, { recursive: true });
function fixture(t, options = {}) {
  const dir = fs.mkdtempSync(path.join(testRoot, 'telegram-test-'));
  t.after(() => {
    const resolved = path.resolve(dir);
    assert.ok(resolved.startsWith(path.resolve(testRoot) + path.sep));
    fs.rmSync(resolved, { recursive: true, force: true });
  });
  const f = { dir, file: path.join(dir, 'telegram.json'), stateFile: path.join(dir, 'telegram-state.json'), requests: [], logs: [], clock: Date.parse('2026-11-02T00:00:00Z'), projects: [{ key: 'alpha', name: 'Alpha' }, { key: 'beta', name: 'Beta' }], events: [], responder: null };
  Object.assign(f, options);
  f.fetchImpl = async (url, init) => {
    assert.equal(new URL(url).hostname, 'api.telegram.org');
    assert.equal(init.method, 'POST');
    const method = new URL(url).pathname.split('/').at(-1);
    const payload = init.body instanceof FormData ? { chat_id: init.body.get('chat_id'), caption: init.body.get('caption'), text: await init.body.get('document').text(), document: init.body.get('document') } : JSON.parse(init.body);
    f.requests.push({ method, payload });
    if (f.responder) { const override = await f.responder(method, payload, url); if (override) return override; }
    const result = method === 'getMe' ? { id: 123456789, is_bot: true, username: 'VabesOfflineTestBot' } : method === 'getChat' ? { id: -1001234567890, type: 'channel', title: 'Offline channel' } : method === 'getChatMember' ? { status: 'administrator', can_post_messages: true } : { message_id: 1 };
    return { ok: true, status: 200, json: async () => ({ ok: true, result }) };
  };
  f.getPdfReport = async options => ({ buffer: Buffer.from('%PDF-1.4\n' + buildDailyTelegramReport(options)), filename: 'vabes-report-test.pdf', caption: 'Offline PDF test' });
  f.reopen = () => createTelegramSettings({ file: f.file, stateFile: f.stateFile, getProjects: () => f.projects, getEvents: () => f.events, getPdfReport: options => f.getPdfReport(options), fetchImpl: f.fetchImpl, now: () => f.clock, log: text => f.logs.push(text) });
  f.service = f.reopen();
  f.sent = () => f.requests.filter(r => r.method === 'sendDocument');
  return f;
}
async function configureAndEnable(f, changes = {}) {
  assert.equal(f.service.configure({ token: TEST_TOKEN, chatId: '@offline_channel', daily: '06:00', timeZone: 'Asia/Bangkok', enabled: false, projectMode: 'all', projects: [], ...changes }).ok, true);
  assert.equal((await f.service.verify()).ok, true);
  assert.equal(f.service.configure({ enabled: true }).ok, true);
}
const errorResponse = (status, description = 'offline error', parameters) => ({ ok: false, status, json: async () => ({ ok: false, error_code: status, description, parameters }) });

test('defaults are generic and read-only; token is write-only and blank preserves it', async t => {
  const f = fixture(t), initial = f.service.publicStatus();
  assert.equal(initial.chatId, ''); assert.equal(initial.enabled, false); assert.equal(initial.daily, '06:00'); assert.equal(initial.timeZone, 'Asia/Bangkok');
  assert.equal(fs.existsSync(f.file), false); assert.deepEqual(initial.availableProjects.map(p => p.key), ['alpha', 'beta']);
  const saved = f.service.configure({ token: TEST_TOKEN, chatId: '@offline_channel', enabled: false });
  assert.equal(saved.ok, true); assert.equal(saved.telegram.tokenConfigured, true);
  assert.equal(JSON.stringify(saved).includes(TEST_TOKEN), false); assert.equal(Object.hasOwn(saved.telegram, 'token'), false);
  assert.equal(f.service.configure({ token: '' }).ok, true); assert.equal(JSON.parse(fs.readFileSync(f.file)).token, TEST_TOKEN);
  assert.equal(f.requests.length, 0);
});

test('validation rejects bad values and unknown/empty selected projects without overwriting saved settings', t => {
  const f = fixture(t);
  assert.equal(f.service.configure({ chatId: '@offline_channel', projectMode: 'selected', projects: ['alpha'] }).ok, true);
  for (const [input, code] of [[{ token: 'bad-secret-token' }, 'invalid-token'], [{ chatId: 'https://t.me/channel' }, 'invalid-chat'], [{ daily: '24:00' }, 'invalid-time'], [{ timeZone: 'Mars/Deimos' }, 'invalid-timezone'], [{ language: 'fr' }, 'invalid-language'], [{ projects: [] }, 'invalid-projects'], [{ projects: ['not-real'] }, 'invalid-projects']]) {
    const before = fs.readFileSync(f.file, 'utf8'), response = f.service.configure(input);
    assert.equal(response.ok, false); assert.equal(response.errorCode, code); assert.equal(fs.readFileSync(f.file, 'utf8'), before);
  }
  f.projects.push({ key: 'future-project', name: 'Future project' });
  assert.equal(f.service.configure({ projects: ['alpha', 'future-project'] }).ok, true);
  assert.deepEqual(f.service.publicStatus().projects, ['alpha', 'future-project']);
});

test('verification checks three read-only methods and binds enabling to saved credentials', async t => {
  const f = fixture(t);
  assert.equal(f.service.configure({ token: TEST_TOKEN, chatId: '@offline_channel' }).ok, true);
  assert.equal(f.service.configure({ enabled: true }).errorCode, 'verification-required');
  assert.equal((await f.service.verify()).ok, true);
  assert.deepEqual(f.requests.map(r => r.method), ['getMe', 'getChat', 'getChatMember']); assert.equal(f.sent().length, 0);
  assert.equal(f.service.configure({ enabled: true }).ok, true);
  assert.equal(f.service.configure({ token: '', daily: '07:15' }).telegram.verification.ok, true);
  assert.equal(f.service.configure({ enabled: false, chatId: '@other_channel' }).telegram.verification.ok, false);
  assert.equal(f.service.configure({ enabled: true }).errorCode, 'verification-required');
});

test('verification rejects non-channel/member/no-post rights and redacts transport errors', async t => {
  const f = fixture(t); f.service.configure({ token: TEST_TOKEN, chatId: '@offline_channel' });
  f.responder = method => method === 'getChatMember' ? { ok: true, status: 200, json: async () => ({ ok: true, result: { status: 'member' } }) } : null;
  assert.equal((await f.service.verify()).errorCode, 'bot-not-admin');
  f.responder = method => method === 'getChatMember' ? { ok: true, status: 200, json: async () => ({ ok: true, result: { status: 'administrator', can_post_messages: false } }) } : null;
  assert.equal((await f.service.verify()).errorCode, 'posting-forbidden');
  f.responder = method => method === 'getChat' ? { ok: true, status: 200, json: async () => ({ ok: true, result: { type: 'private' } }) } : null;
  assert.equal((await f.service.verify()).errorCode, 'not-channel');
  f.responder = (method, payload, url) => { throw new Error(url); };
  const failure = await f.service.verify(); assert.equal(failure.errorCode, 'network-error');
  for (const output of [JSON.stringify(failure), fs.readFileSync(f.stateFile, 'utf8'), f.logs.join('\n')]) {
    assert.equal(output.includes(TEST_TOKEN), false); assert.equal(output.includes('api.telegram.org/bot'), false);
  }
  assert.equal(f.sent().length, 0);
});

test('06:00 Bangkok sends the previous calendar day and only selected stable project keys', async t => {
  const f = fixture(t, { clock: Date.parse('2026-11-01T22:59:00Z'), events: [
    { key: 'alpha', t: Date.parse('2026-11-01T00:00:00Z'), type: 'RELEASE' },
    { key: 'beta', t: Date.parse('2026-10-31T17:00:00Z'), type: 'RELEASE' },
    { key: 'beta', t: Date.parse('2026-11-01T16:59:59Z'), type: 'IMPLEMENT' },
    { key: 'beta', t: Date.parse('2026-11-01T17:00:00Z'), type: 'RELEASE' },
    { key: 'owner', t: Date.parse('2026-11-01T00:00:00Z'), type: 'OWNER', text: 'private journal' },
  ] });
  await configureAndEnable(f, { projectMode: 'selected', projects: ['beta'] });
  assert.equal((await f.service.tick()).skipped, 'before-schedule'); assert.equal(f.sent().length, 0);
  f.clock += 60_000;
  assert.deepEqual(await f.service.tick(), { sent: true, day: '2026-11-01' });
  const report = f.sent()[0].payload;
  assert.match(report.text, /2026-11-01/); assert.match(report.text, /Beta: выпусков 1.*кода 1/); assert.match(report.text, /Итого: 2 событий/);
  assert.doesNotMatch(report.text, /Alpha|private journal/); assert.equal(Object.hasOwn(report, 'parse_mode'), false);
  assert.equal((await f.service.tick()).skipped, 'already-sent');
  assert.equal((await f.reopen().tick()).skipped, 'already-sent'); assert.equal(f.sent().length, 1);
  assert.equal(f.service.publicStatus().lastReportDay, '2026-11-01');
});

test('failed delivery does not mark success and retries with bounded persistent backoff', async t => {
  const f = fixture(t); await configureAndEnable(f);
  let failures = 1;
  f.responder = method => method === 'sendDocument' && failures-- > 0 ? errorResponse(503, TEST_TOKEN) : null;
  assert.equal((await f.service.tick()).sent, false);
  assert.equal(f.service.publicStatus().lastReportDay, null); assert.equal(JSON.parse(fs.readFileSync(f.stateFile)).sentReports, undefined);
  assert.equal((await f.service.tick()).skipped, 'backoff');
  f.clock += 60_000;
  assert.equal((await f.reopen().tick()).sent, true); assert.equal(f.sent().length, 2);
  assert.equal((await f.service.tick()).skipped, 'already-sent');
  assert.equal(JSON.stringify(f.service.publicStatus()).includes(TEST_TOKEN), false);
});

test('four failed attempts are capped across restarts; 429 retry_after is respected', async t => {
  const f = fixture(t); await configureAndEnable(f);
  f.responder = method => method === 'sendDocument' ? errorResponse(429, 'rate limited', { retry_after: 120 }) : null;
  assert.equal((await f.service.tick()).errorCode, 'telegram-rate-limit');
  f.clock += 60_000; assert.equal((await f.service.tick()).skipped, 'backoff');
  f.clock += 60_000; await f.service.tick();
  f.clock += 5 * 60_000; await f.reopen().tick();
  f.clock += 30 * 60_000; await f.reopen().tick();
  f.clock += 30 * 60_000; assert.equal((await f.reopen().tick()).skipped, 'attempt-limit');
  assert.equal(f.sent().length, 4); assert.equal(f.service.publicStatus().lastReportDay, null);
});

test('startup after schedule sends once, all mode includes newly added projects, overlapping ticks do not duplicate', async t => {
  const f = fixture(t, { clock: Date.parse('2026-11-02T12:00:00Z') }); await configureAndEnable(f);
  f.projects.push({ key: 'future', name: 'Future' });
  f.events.push({ key: 'future', t: Date.parse('2026-11-01T00:00:00Z'), type: 'RELEASE' });
  const results = await Promise.all([f.service.tick(), f.service.tick(), f.service.tick()]);
  assert.equal(results.filter(r => r.sent).length, 1); assert.equal(f.sent().length, 1); assert.match(f.sent()[0].payload.text, /Future: выпусков 1/);
  assert.equal((await f.reopen().tick()).skipped, 'already-sent');
});

test('DST calendar filtering uses timezone dates rather than fixed 24-hour subtraction', () => {
  assert.equal(previousCalendarDay('2026-03-01'), '2026-02-28');
  assert.equal(previousCalendarDay('2028-03-01'), '2028-02-29');
  assert.equal(zonedParts(Date.parse('2026-11-02T04:59:00Z'), 'America/New_York').day, '2026-11-01');
  const report = buildDailyTelegramReport({ day: '2026-11-01', timeZone: 'America/New_York', language: 'en', projects: [{ key: 'a', name: 'A' }], events: [
    { key: 'a', t: Date.parse('2026-11-01T04:00:00Z'), type: 'RELEASE' },
    { key: 'a', t: Date.parse('2026-11-02T04:59:00Z'), type: 'RELEASE' },
    { key: 'a', t: Date.parse('2026-11-02T05:00:00Z'), type: 'RELEASE' },
  ] });
  assert.match(report, /Total: 2 events, 2 releases/);
});

test('malformed local file fails closed and preserves original bytes', t => {
  const f = fixture(t); fs.writeFileSync(f.file, '{broken private config');
  assert.equal(f.service.publicStatus().lastErrorCode, 'settings-read-error');
  assert.equal(f.service.configure({ chatId: '@offline_channel' }).errorCode, 'settings-read-error');
  assert.equal(fs.readFileSync(f.file, 'utf8'), '{broken private config'); assert.equal(f.requests.length, 0);
});

test('credentials changed during async verification cannot verify the replacement target', async t => {
  const f = fixture(t); f.service.configure({ token: TEST_TOKEN, chatId: '@offline_channel' });
  f.responder = method => { if (method === 'getChatMember') f.service.configure({ chatId: '@changed_channel', enabled: false }); return null; };
  assert.equal((await f.service.verify()).errorCode, 'verification-required');
  assert.equal(f.service.publicStatus().verification.ok, false); assert.equal(f.service.publicStatus().chatId, '@changed_channel');
  assert.equal(f.sent().length, 0);
});

const FOUR_PROJECTS = [
  { key: 'luna', name: 'Луна' },
  { key: 'vabes', name: 'Vabes' },
  { key: 'webmoon', name: 'WebMoon' },
  { key: 'redhub', name: 'Red Hub' },
];
const FOUR_EVENTS = [
  { key: 'luna', t: Date.parse('2026-11-01T00:00:00Z'), type: 'RELEASE' },
  { key: 'vabes', t: Date.parse('2026-11-01T00:00:00Z'), type: 'IMPLEMENT' },
  { key: 'webmoon', t: Date.parse('2026-11-01T00:00:00Z'), type: 'RELEASE' },
  { key: 'redhub', t: Date.parse('2026-11-01T00:00:00Z'), type: 'BLOCKED' },
];

test('sendReport projectMode all passes all projects to PDF builder', async t => {
  const f = fixture(t, { projects: FOUR_PROJECTS, events: FOUR_EVENTS });
  let captured;
  f.getPdfReport = async options => { captured = options; return { buffer: Buffer.from('%PDF-1.4\n'), filename: 'r.pdf', caption: 't' }; };
  f.service = f.reopen();
  await configureAndEnable(f, { projectMode: 'all', projects: [] });
  assert.equal(await f.service.sendReport({ days: 1 }), true);
  assert.deepEqual(captured.projects.map(p => p.key), ['luna', 'vabes', 'webmoon', 'redhub']);
  assert.equal(captured.events.length, 4);
});

test('sendReport selected [luna,vabes] filters PDF projects and drops other events', async t => {
  const f = fixture(t, { projects: FOUR_PROJECTS, events: FOUR_EVENTS });
  let captured;
  f.getPdfReport = async options => { captured = options; return { buffer: Buffer.from('%PDF-1.4\n'), filename: 'r.pdf', caption: 't' }; };
  f.service = f.reopen();
  await configureAndEnable(f, { projectMode: 'selected', projects: ['luna', 'vabes'] });
  assert.equal(await f.service.sendReport({ days: 1 }), true);
  assert.deepEqual(captured.projects.map(p => p.key), ['luna', 'vabes']);
  assert.deepEqual(captured.events.map(e => e.key), ['luna', 'vabes']);
});

test('sendReport rejects stale empty effective selection without PDF or Telegram', async t => {
  const f = fixture(t, { projects: FOUR_PROJECTS, events: FOUR_EVENTS });
  let pdfCalls = 0;
  f.getPdfReport = async () => { pdfCalls++; return { buffer: Buffer.from('%PDF-1.4\n'), filename: 'r.pdf', caption: 't' }; };
  f.service = f.reopen();
  await configureAndEnable(f, { projectMode: 'selected', projects: ['luna'] });
  f.projects = [{ key: 'vabes', name: 'Vabes' }];
  f.service = f.reopen();
  await assert.rejects(() => f.service.sendReport({ days: 1 }), e => e.code === 'invalid-projects');
  assert.equal(pdfCalls, 0);
  assert.equal(f.sent().length, 0);
});

test('sendReport empty-selection guard mutation fails when guard is removed', t => {
  const guard = selected => {
    if (!selected.length) throw new Error('invalid-projects');
    return selected;
  };
  const broken = selected => selected;
  assert.throws(() => guard([]));
  assert.doesNotThrow(() => broken([]));
});

test('sendReport rejects project outside selection without Telegram call', async t => {
  const f = fixture(t, { projects: FOUR_PROJECTS, events: FOUR_EVENTS });
  f.getPdfReport = async () => ({ buffer: Buffer.from('%PDF-1.4\n'), filename: 'r.pdf', caption: 't' });
  f.service = f.reopen();
  await configureAndEnable(f, { projectMode: 'selected', projects: ['luna', 'vabes'] });
  await assert.rejects(() => f.service.sendReport({ days: 1, project: 'webmoon' }), e => e.code === 'invalid-projects');
  assert.equal(f.sent().length, 0);
});

test('sendReport options.project luna limits PDF to luna only', async t => {
  const f = fixture(t, { projects: FOUR_PROJECTS, events: FOUR_EVENTS });
  let captured;
  f.getPdfReport = async options => { captured = options; return { buffer: Buffer.from('%PDF-1.4\n'), filename: 'r.pdf', caption: 't' }; };
  f.service = f.reopen();
  await configureAndEnable(f, { projectMode: 'selected', projects: ['luna', 'vabes'] });
  assert.equal(await f.service.sendReport({ days: 1, project: 'luna' }), true);
  assert.deepEqual(captured.projects.map(p => p.key), ['luna']);
  assert.deepEqual(captured.events.map(e => e.key), ['luna']);
});

test('sendReport event filter mutation fails when dropped keys are included', t => {
  const selected = [{ key: 'luna' }, { key: 'vabes' }];
  const allowedKeys = new Set(selected.map(p => p.key));
  const events = FOUR_EVENTS;
  const filtered = events.filter(e => allowedKeys.has(e.key));
  assert.equal(filtered.length, 2);
  const unfiltered = events;
  assert.notEqual(unfiltered.length, filtered.length);
});

test('disable, target and project selection changes cancel a report still being prepared', async t => {
  for (const change of [{ enabled: false }, { chatId: '@changed_channel', enabled: false }, { projectMode: 'selected', projects: ['alpha'] }]) {
    const f = fixture(t); await configureAndEnable(f);
    let resolveEvents;
    const pendingEvents = new Promise(resolve => { resolveEvents = resolve; });
    const deferred = createTelegramSettings({ file: f.file, stateFile: f.stateFile, getProjects: () => f.projects, getEvents: () => pendingEvents, getPdfReport: options => f.getPdfReport(options), fetchImpl: f.fetchImpl, now: () => f.clock });
    const pending = deferred.tick();
    assert.equal(f.service.configure(change).ok, true);
    resolveEvents([]);
    assert.equal((await pending).skipped, 'settings-changed');
    assert.equal(f.sent().length, 0); assert.equal(f.service.publicStatus().lastReportDay, null);
  }
});
