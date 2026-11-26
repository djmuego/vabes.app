import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const page = new URL('../../../.worktrees/codex-project-interior-1119/.tmp/project-release-checkpoint-1121/release/selected/payload/app/index.html', import.meta.url);
const bytes = readFileSync(page);
assert.equal(createHash('sha256').update(bytes).digest('hex'), 'd48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad');
const html = bytes.toString('utf8').replaceAll('\r\n', '\n');

function fixture({ language = 'ru', reply } = {}) {
  const values = new Map();
  const toasts = [];
  const requests = [];
  const panel = { innerHTML: '', querySelector: () => null };
  const form = { dataset: { planningDraftScope: 'fixture-alpha' }, querySelector: () => ({ value: 'synthetic caption' }) };
  const scope = vm.createContext({
    TextEncoder, LANG: language, SEC: 'chats', TOKEN: 'synthetic-token',
    PLANNING_BUSY_CHATS: new Map(), PLANNING_FILE_MAX_BYTES: 256 * 1024,
    PLANNING_ATTACHMENTS: new Map(), PLANNING_ATTACHMENT_READS: new Map(),
    refreshPlanningComposer() {},
    fetch: async (url, options) => {
      requests.push({ url, body: JSON.parse(options.body) });
      return reply();
    },
    localStorage: { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) },
    ls: (key, fallback) => values.get(key) ?? fallback,
    lsSet: (key, value) => values.set(key, value),
    toast: text => toasts.push(text),
    esc: text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;'),
    isPlanningChatBusy: () => false, isPlanningChatVisible: () => false,
    renderChatsPage() {}, stopPlanningBusyClock() {}, syncChatsSidebarBusy() {},
    loadPlanningThreadsMeta: () => [], getPlanningActiveThread: () => 'project-architect',
    loadPlanningChannel: () => 'codex',
    planningThreadMessagesKey: (project, thread) => project + '|' + thread,
    planningBusyChatKey: (project, thread) => project + '|' + thread,
  });
  const functions = [
    'planningHistoryScope', 'planningBackupProjectKey', 'planningBackupId', 'planningBackupStampKey',
    'planningContextLimitKey', 'planningContextLimit', 'planningBackupSnapshot',
    'planningSessionCompaction', 'planningSelectedContextRows', 'composePlanningOutbound',
    'renderChatsContext', 'compactPlanningSession', 'clipPlanningHistoryText', 'clipPlanningHistoryRows',
    'planningDraftScope', 'readPlanningAttachFile', 'clearPlanningAttach',
  ].map(name => {
    const match = html.match(new RegExp('^(?:async )?function ' + name + '\\([^\\n]+?(?:\\}\\s*$|\\n[\\s\\S]*?^\\})', 'm'));
    assert.ok(match, name);
    return match[0];
  });
  const hub = html.match(/<script[^>]*>\s*(\/\*[^]*?)<\/script>/g)
    ?.find(script => script.includes('function planningContextBreakdown(') && script.includes('renderPlanningContextHTML,'));
  assert.ok(hub, 'embedded Hub');
  vm.runInContext(hub.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, ''), scope);
  vm.runInContext(functions.join('\n'), scope);
  const thread = 'project-architect';
  const active = project => 'vabes.chats.active.v1.' + scope.planningHistoryScope(project, thread);
  for (const project of ['alpha', 'beta']) values.set(active(project), JSON.stringify({ createdAt: 7 }));
  form.dataset.planningDraftScope = scope.planningDraftScope('alpha', thread);
  scope.PLANNING_ATTACHMENTS.set(form.dataset.planningDraftScope, { name: '<sample>.txt', text: 'FIXTURE_FILE_BODY' });
  return { scope, thread, active, values, toasts, requests, panel, form, host: {
    querySelector: selector => selector === '[data-chats-compose-context]' ? panel : form,
  } };
}

test('context shows counts and escaped filenames without transcript, draft or file bodies', () => {
  const f = fixture();
  f.scope.renderChatsContext(f.host, 'alpha', f.thread, [{ role: 'user', text: 'FIXTURE_HISTORY_BODY' }]);
  assert.match(f.panel.innerHTML, /Контекст \(оценка\)/);
  assert.match(f.panel.innerHTML, /Переписка/);
  assert.match(f.panel.innerHTML, /&lt;sample&gt;\.txt/);
  assert.match(f.panel.innerHTML, /Черновик/);
  assert.doesNotMatch(f.panel.innerHTML, /FIXTURE_|synthetic caption|<sample>/);
});

test('restored compacted chat shows summary and recent filenames without restored content', () => {
  const f = fixture();
  f.values.set(f.active('alpha'), JSON.stringify({
    createdAt: 14, name: 'Restored synthetic chat',
    compaction: { through: 'old', summary: 'FIXTURE_RESTORED_SUMMARY' },
  }));
  f.form.dataset.planningDraftScope = f.scope.planningDraftScope('alpha', f.thread);
  const attachment = (id, name) => ({
    id, role: 'user', text: 'FIXTURE_RESTORED_ROW', attachName: name,
    payload: 'FIXTURE_RESTORED_PROMPT\n--- ' + name + ' ---\nFIXTURE_RESTORED_FILE',
  });
  f.scope.renderChatsContext(f.host, 'alpha', f.thread, [
    attachment('old', 'old.txt'), attachment('recent', '<restored>.txt'),
  ]);
  assert.match(f.panel.innerHTML, /Сводка сессии/);
  assert.match(f.panel.innerHTML, /&lt;restored&gt;\.txt/);
  assert.doesNotMatch(f.panel.innerHTML, /FIXTURE_|old\.txt|sample|synthetic caption/);
});

test('an attachment read that completes after clearing cannot return to the panel', async () => {
  const f = fixture();
  const draftScope = f.form.dataset.planningDraftScope;
  let finishRead;
  const pending = f.scope.readPlanningAttachFile({
    name: '<stale>.txt', type: 'text/plain', size: 32,
    text: () => new Promise(resolve => { finishRead = resolve; }),
  }, draftScope);
  f.scope.clearPlanningAttach(draftScope);
  finishRead('FIXTURE_STALE_ATTACHMENT');
  await pending;
  assert.equal(f.scope.PLANNING_ATTACHMENTS.has(draftScope), false);
  f.scope.renderChatsContext(f.host, 'alpha', f.thread, []);
  assert.doesNotMatch(f.panel.innerHTML, /FIXTURE_|sample|stale|data-context-kind="files"/);
});

test('recovered history renders identical metadata after clearing an in-flight draft attachment', async () => {
  const f = fixture();
  f.values.set(f.active('alpha'), JSON.stringify({
    createdAt: 23, name: 'Synthetic recovered chat',
    compaction: { through: 'archived', summary: 'FIXTURE_PRIVATE_SUMMARY' },
  }));
  const draftScope = f.scope.planningDraftScope('alpha', f.thread);
  f.form.dataset.planningDraftScope = draftScope;
  const rows = [
    { id: 'archived', role: 'user', text: 'FIXTURE_PRIVATE_ARCHIVE' },
    {
      id: 'recovered', role: 'user', text: 'FIXTURE_PRIVATE_ROW', attachName: '<recovered>.txt',
      payload: 'FIXTURE_PRIVATE_PROMPT\n--- <recovered>.txt ---\nFIXTURE_PRIVATE_FILE',
    },
  ];
  const render = () => {
    f.scope.renderChatsContext(f.host, 'alpha', f.thread, rows);
    return f.panel.innerHTML;
  };
  const baseline = render();
  assert.match(baseline, /Сводка сессии/);
  assert.match(baseline, /&lt;recovered&gt;\.txt/);
  assert.doesNotMatch(baseline, /FIXTURE_|synthetic caption|<recovered>/);

  f.scope.PLANNING_ATTACHMENTS.set(draftScope, { name: 'removed.txt', text: 'FIXTURE_PRIVATE_DRAFT_FILE' });
  assert.match(render(), /removed\.txt/);
  let finishRead;
  const read = f.scope.readPlanningAttachFile({
    name: 'late.txt', type: 'text/plain', size: 32,
    text: () => new Promise(resolve => { finishRead = resolve; }),
  }, draftScope);
  f.scope.clearPlanningAttach(draftScope);
  assert.equal(render(), baseline);
  finishRead('FIXTURE_PRIVATE_LATE_FILE');
  await read;
  assert.equal(render(), baseline);
  assert.equal(f.scope.PLANNING_ATTACHMENTS.has(draftScope), false);
  assert.deepEqual(f.requests, []);
});

test('compact posts the selected project and updates only its matching chat', async () => {
  const compaction = { through: 'fixture-message', summary: 'synthetic summary' };
  const f = fixture({ reply: () => ({ ok: true, json: async () => ({ stamp: 20, activeMeta: { compaction } }) }) });
  await f.scope.compactPlanningSession('alpha', f.thread);
  assert.equal(f.requests[0].url, '/api/planning-chat-state');
  assert.equal(f.requests[0].body.project, 'alpha');
  assert.equal(f.requests[0].body.thread, f.thread);
  assert.equal(f.requests[0].body.action, 'compact');
  assert.deepEqual(JSON.parse(f.values.get(f.active('alpha'))).compaction, compaction);
  assert.equal(JSON.parse(f.values.get(f.active('beta'))).compaction, undefined);
  assert.match(f.toasts[0], /Полная переписка сохранена в архиве/);
});

for (const [name, language, reply, expected] of [
  ['stale', 'ru', () => ({ ok: false, json: async () => ({ error: 'stale-snapshot' }) }), /Контекст изменился.*повторите/],
  ['network', 'ru', () => { throw Error('FIXTURE_INTERNAL_DETAIL'); }, /Не удалось сохранить сжатую сессию/],
  ['malformed response', 'en', () => ({ ok: true, json: async () => { throw Error('FIXTURE_PARSE_DETAIL'); } }), /Could not save the compressed session/],
]) {
  test(name + ' produces safe feedback and clears busy without mutating either project', async () => {
    const f = fixture({ language, reply });
    const before = [...f.values];
    await f.scope.compactPlanningSession('alpha', f.thread);
    assert.deepEqual([...f.values], before);
    assert.equal(f.scope.PLANNING_BUSY_CHATS.size, 0);
    assert.equal(f.toasts.length, 1);
    assert.match(f.toasts[0], expected);
    assert.doesNotMatch(f.toasts[0], /FIXTURE_/);
  });
}
