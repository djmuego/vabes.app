import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { createConversationPassportStore } from './planning-conversation-passport-store.mjs';

const scope = {
  accountId: 'local-owner',
  projectKey: 'vabes',
  chatId: '93fcb104-49b7-4461-ac93-d64592c0847b',
};
const otherAccount = { ...scope, accountId: 'second-owner' };
const otherProject = { ...scope, projectKey: 'luna' };
const otherChat = { ...scope, chatId: 'ec23e52d-f6a6-4b41-a1e5-80212d51e37f' };
const keyFor = (chat, id) => [chat.accountId, chat.projectKey, chat.chatId, id].join('/');

function createFixture(t) {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-passport-store-'));
  t.after(() => {
    if (path.dirname(rootDir) === path.resolve(os.tmpdir()) && path.basename(rootDir).startsWith('vabes-passport-store-')) {
      fs.rmSync(rootDir, { recursive: true, force: true });
    }
  });
  const messages = new Map([
    [keyFor(scope, 'owner-1'), { id: 'owner-1', role: 'user' }],
    [keyFor(scope, 'owner-2'), { id: 'owner-2', role: 'user' }],
    [keyFor(scope, 'agent-1'), { id: 'agent-1', role: 'assistant' }],
    [keyFor(otherChat, 'foreign-owner'), { id: 'foreign-owner', role: 'user' }],
  ]);
  const good = { id: 'test-pass', path: 'evidence/test-output.txt', kind: 'test', checks: [{ name: 'Focused suite', result: 'pass' }], sha256: 'a'.repeat(64) };
  const failed = { ...good, id: 'test-fail', checks: [{ name: 'Focused suite', result: 'fail' }] };
  const evidence = new Map([
    [keyFor(scope, good.id), good],
    [keyFor(scope, failed.id), failed],
    [keyFor(otherProject, 'foreign-test'), { ...good, id: 'foreign-test' }],
  ]);
  const attestations = new Set();
  const options = {
    rootDir,
    resolveMessage: (chat, id) => messages.get(keyFor(chat, id)),
    resolveEvidence: (chat, id) => evidence.get(keyFor(chat, id)),
    authorizeDecision: (chat, event, message) => attestations.has(keyFor(chat, event.eventId + ':' + message.id)),
    verifyBudget: (chat, event, message) => attestations.has(keyFor(chat, event.eventId + ':' + message.id)),
  };
  return {
    rootDir, options, messages, evidence,
    store: createConversationPassportStore(options),
    attest(event) { attestations.add(keyFor(scope, event.eventId + ':' + event.sourceMessageId)); },
  };
}

const makeGoal = (eventId = 'goal-1', text = 'Ship the verified module') => ({
  eventId, kind: 'goal-set', at: 100, sourceMessageId: 'owner-1', text,
});
function append(store, expectedRevision, event, target = scope) {
  return store.append(target, { expectedRevision, event });
}
const hasCode = code => error => error?.code === code;

test('persistent passport survives reload with scoped provenance and a monotonic revision', t => {
  const { store, options, messages, evidence } = createFixture(t);
  const goal = makeGoal();
  const work = {
    eventId: 'work-1', kind: 'work-verified', at: 101, sourceMessageId: 'agent-1',
    workId: 'module-1', text: 'Focused suite passed', evidenceIds: ['test-pass'],
    checks: [{ name: 'Focused suite', result: 'pass', evidenceId: 'test-pass' }],
  };
  assert.deepEqual(append(store, 0, goal), { revision: 1, eventRevision: 1, duplicate: false });
  assert.deepEqual(append(store, 1, work), { revision: 2, eventRevision: 2, duplicate: false });

  messages.clear();
  evidence.clear();
  const restored = createConversationPassportStore(options).load(scope);
  assert.equal(restored.revision, 2);
  assert.deepEqual(restored.passport.events, [goal, work]);
  assert.deepEqual(restored.links, [
    { eventId: 'goal-1', message: { id: 'owner-1', role: 'user' }, evidence: [] },
    {
      eventId: 'work-1', message: { id: 'agent-1', role: 'assistant' },
      evidence: [{ id: 'test-pass', path: 'evidence/test-output.txt', kind: 'test',
        checks: [{ name: 'Focused suite', result: 'pass' }], sha256: 'a'.repeat(64) }],
    },
  ]);
});

test('reconnect rejects stale writes, accepts exact stale duplicates, and rejects conflicting replay', t => {
  const { store, options } = createFixture(t);
  const second = createConversationPassportStore(options);
  const first = makeGoal();
  append(store, 0, first);
  append(second, 1, makeGoal('goal-2', 'A newer goal'));
  assert.throws(() => append(store, 1, makeGoal('goal-3', 'Stale writer')), hasCode('stale-revision'));
  assert.deepEqual(append(store, 0, first), { revision: 2, eventRevision: 1, duplicate: true });
  assert.throws(() => append(store, 0, { ...first, text: 'Conflicting old payload' }), hasCode('replay-conflict'));
  assert.deepEqual(second.load(scope).passport.events.map(event => event.eventId), ['goal-1', 'goal-2']);
});

test('account, project, and chat scope are independently isolated', t => {
  const { store, messages } = createFixture(t);
  const goal = makeGoal();
  append(store, 0, goal);
  for (const target of [otherAccount, otherProject, otherChat]) {
    assert.equal(store.load(target).revision, 0);
    assert.throws(() => append(store, 0, goal, target), hasCode('invalid-reference'));
    messages.set(keyFor(target, 'owner-1'), { id: 'owner-1', role: 'user' });
    const distinctGoal = { ...goal, text: 'Independent scope ' + target.accountId + '/' + target.projectKey + '/' + target.chatId };
    assert.equal(append(store, 0, distinctGoal, target).revision, 1);
    assert.equal(store.load(target).passport.events[0].text, distinctGoal.text);
  }
  assert.equal(store.load(scope).passport.events[0].text, goal.text);
  assert.throws(() => store.load({ ...scope, accountId: '../other' }), hasCode('invalid-input'));
});

test('only explicitly attested owner decisions can be confirmed and revoked', t => {
  const { store, attest } = createFixture(t);
  const decision = {
    eventId: 'decision-1', kind: 'decision-confirmed', at: 100, sourceMessageId: 'owner-1',
    decisionId: 'release-gate', text: 'Proceed with the approved release', evidenceIds: [],
  };
  assert.throws(() => append(store, 0, decision), hasCode('confirmation-required'));
  const impersonation = { ...decision, sourceMessageId: 'agent-1' };
  attest(impersonation);
  assert.throws(() => append(store, 0, impersonation), error =>
    ['confirmation-required', 'invalid-reference'].includes(error?.code));
  attest(decision);
  assert.equal(append(store, 0, decision).revision, 1);
  const revoke = {
    eventId: 'revoke-1', kind: 'decision-revoked', at: 102,
    sourceMessageId: 'owner-2', decisionId: decision.decisionId,
  };
  assert.throws(() => append(store, 1, revoke), hasCode('confirmation-required'));
  attest(revoke);
  assert.equal(append(store, 1, revoke).revision, 2);
  assert.deepEqual(store.load(scope).passport.events.map(event => event.kind), ['decision-confirmed', 'decision-revoked']);
});

test('claimed PASS needs matching trusted evidence, and a known budget needs verification', t => {
  const { store, attest } = createFixture(t);
  const work = id => ({
    eventId: 'work-1', kind: 'work-verified', at: 100, sourceMessageId: 'agent-1',
    workId: 'module-1', text: 'Focused suite passed', evidenceIds: [id],
    checks: [{ name: 'Focused suite', result: 'pass', evidenceId: id }],
  });
  for (const id of ['unknown', 'foreign-test', 'test-fail']) {
    assert.throws(() => append(store, 0, work(id)), hasCode('invalid-reference'));
  }
  const wrongCheck = { ...work('test-pass'), checks: [{ name: 'An unrelated suite', result: 'pass', evidenceId: 'test-pass' }] };
  assert.throws(() => append(store, 0, wrongCheck), hasCode('invalid-reference'));
  assert.equal(store.load(scope).revision, 0);
  assert.equal(append(store, 0, work('test-pass')).revision, 1);

  const unknownBudget = {
    eventId: 'budget-unknown', kind: 'budget-set', at: 101, sourceMessageId: 'owner-1',
    unit: 'tokens', limit: null, used: null,
  };
  assert.equal(append(store, 1, unknownBudget).revision, 2);
  const knownBudget = { ...unknownBudget, eventId: 'budget-known', used: 0 };
  assert.throws(() => append(store, 2, knownBudget), hasCode('budget-unverified'));
  attest(knownBudget);
  assert.equal(append(store, 2, knownBudget).revision, 3);
  assert.equal(store.load(scope).passport.events.at(-1).used, 0);
});

function committedFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const item = path.join(directory, entry.name);
    return entry.isDirectory() ? committedFiles(item) : entry.isFile() ? [item] : [];
  });
}

test('corrupt persisted data is rejected and never replaced by a fresh ledger', t => {
  const { store, options, rootDir } = createFixture(t);
  append(store, 0, makeGoal());
  const file = committedFiles(rootDir).find(item => fs.readFileSync(item, 'utf8').includes('"goal-1"'));
  assert.ok(file, 'a committed record exists on disk');
  fs.writeFileSync(file, '{"incomplete":');
  const reloaded = createConversationPassportStore(options);
  assert.throws(() => reloaded.load(scope), hasCode('corrupt-passport'));
  assert.throws(() => append(reloaded, 1, makeGoal('goal-2')), hasCode('corrupt-passport'));
  assert.equal(fs.readFileSync(file, 'utf8'), '{"incomplete":');
});


const competingWriter = `
const { parentPort, workerData } = require('node:worker_threads');
const gate = new Int32Array(workerData.gate);
import(workerData.module).then(({ createConversationPassportStore }) => {
  const store = createConversationPassportStore({
    rootDir: workerData.rootDir,
    resolveMessage(_scope, id) {
      parentPort.postMessage({ ready: true });
      if (Atomics.wait(gate, 0, 0, 8000) === 'timed-out') throw new Error('writer gate timed out');
      return { id, role: 'user' };
    },
  });
  try {
    const result = store.append(workerData.scope, workerData.payload);
    parentPort.postMessage({ result });
  } catch (error) {
    parentPort.postMessage({ error: error.code || error.message, revision: error.revision });
  }
}).catch(error => { throw error; });
`;

async function race(rootDir, expectedRevision, events) {
  const gate = new Int32Array(new SharedArrayBuffer(4));
  const module = new URL('./planning-conversation-passport-store.mjs', import.meta.url).href;
  const writers = events.map(event => {
    const worker = new Worker(competingWriter, {
      eval: true,
      workerData: { module, gate: gate.buffer, rootDir, scope, payload: { expectedRevision, event } },
    });
    let ready, rejectReady, result, rejectResult;
    const started = new Promise((resolve, reject) => { ready = resolve; rejectReady = reject; });
    const finished = new Promise((resolve, reject) => { result = resolve; rejectResult = reject; });
    worker.on('message', message => {
      if (message.ready) ready();
      else result(message);
    });
    const fail = error => { rejectReady(error); rejectResult(error); };
    worker.once('error', fail);
    worker.once('exit', code => fail(new Error('Competing writer exited before replying (' + code + ')')));
    return { worker, started, finished };
  });
  try {
    const [, outcomes] = await Promise.all([
      Promise.all(writers.map(writer => writer.started)).then(() => {
        Atomics.store(gate, 0, 1);
        Atomics.notify(gate, 0, writers.length);
      }),
      Promise.all(writers.map(writer => writer.finished)),
    ]);
    return outcomes;
  } finally {
    await Promise.all(writers.map(writer => writer.worker.terminate()));
  }
}

test('competing writers cannot replace a published revision', { timeout: 20_000 }, async t => {
  const { store, rootDir } = createFixture(t);
  const events = [makeGoal('left'), makeGoal('right')];
  const outcomes = await race(rootDir, 0, events);
  const winner = outcomes.findIndex(outcome => outcome.result);
  assert.notEqual(winner, -1);
  assert.deepEqual(outcomes[winner], { result: { revision: 1, eventRevision: 1, duplicate: false } });
  assert.deepEqual(outcomes[1 - winner], { error: 'stale-revision', revision: 1 });
  assert.deepEqual(store.load(scope).passport.events, [events[winner]]);

  const same = makeGoal('same', 'Same event from concurrent retries');
  const replay = await race(rootDir, 1, [same, same]);
  assert.deepEqual(replay.map(outcome => outcome.result?.duplicate).sort(), [false, true]);
  assert.ok(replay.every(outcome => outcome.result?.revision === 2 && outcome.result?.eventRevision === 2));
  assert.deepEqual(store.load(scope).passport.events, [events[winner], same]);
});

