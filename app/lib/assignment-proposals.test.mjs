import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  createAssignmentProposal,
  createHandoffProposal,
  readAssignmentProposal,
  listAssignmentProposals,
} from './assignment-proposals.mjs';
import { appendChatMessage } from './chat-sessions.mjs';

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-assignment-proposals-'));
  const dispatch = path.join(root, 'vabes', '.dispatch');
  const otherDispatch = path.join(root, 'luna', '.dispatch');
  fs.mkdirSync(dispatch, { recursive: true });
  fs.mkdirSync(otherDispatch, { recursive: true });
  const projects = {
    vabes: { statusFile: path.join(dispatch, 'status.json') },
    luna: { statusFile: path.join(otherDispatch, 'status.json') },
  };
  const lanes = [
    { n: 1, key: 'vabes', lane: 'architect' },
    { n: 2, key: 'luna', lane: 'architect' },
  ];
  const deps = { projects, lanes, now: () => '2026-11-10T00:00:00.000Z', ledgerDir: path.join(root, 'ledger') };
  const input = {
    project: 'vabes', lane: 1, thread: 'architect', requestId: 'assignment-test-0001',
    brief: 'Prepare a reviewable module assignment plan.',
  };
  return { root, dispatch, otherDispatch, deps, input, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

test('creates a durable, pending-owner proposal and bounded read/list receipt', () => {
  const f = fixture();
  try {
    const first = createAssignmentProposal(f.input, f.deps);
    assert.deepEqual(first, {
      requestId: f.input.requestId, project: 'vabes', lane: 1, thread: 'architect',
      brief: f.input.brief, status: 'pending-owner-review', requiresOwnerApproval: true,
      createdAt: '2026-11-10T00:00:00.000Z', duplicate: false,
    });
    const file = path.join(f.dispatch, 'assignment-proposals', `${f.input.requestId}.json`);
    const record = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(record.type, 'assignment-proposal');
    assert.equal(record.source, 'architect-untrusted');
    assert.equal(record.status, 'pending-owner-review');
    assert.equal(typeof record.digest, 'string');
    assert.deepEqual(readAssignmentProposal({ project: 'vabes', requestId: f.input.requestId }, f.deps), first);
    assert.deepEqual(listAssignmentProposals({ project: 'vabes', limit: 1 }, f.deps), [first]);
    assert.deepEqual(listAssignmentProposals({ project: 'luna' }, f.deps), []);
    assert.equal(readAssignmentProposal({ project: 'luna', requestId: f.input.requestId }, f.deps), null);
  } finally { f.cleanup(); }
});

test('rejects unknown project, unknown lane, and lane belonging to another project', () => {
  const f = fixture();
  try {
    assert.throws(() => createAssignmentProposal({ ...f.input, project: 'missing' }, f.deps), /unknown-project/);
    assert.throws(() => createAssignmentProposal({ ...f.input, lane: 99 }, f.deps), /unknown-project-lane/);
    assert.throws(() => createAssignmentProposal({ ...f.input, lane: 2 }, f.deps), /unknown-project-lane/);
    assert.equal(fs.existsSync(path.join(f.dispatch, 'assignment-proposals')), false);
  } finally { f.cleanup(); }
});

test('rejects path-shaped identifiers, invalid thread, and unbounded brief before storage', () => {
  const f = fixture();
  try {
    assert.throws(() => createAssignmentProposal({ ...f.input, project: '../luna' }, f.deps), /unknown-project/);
    assert.throws(() => createAssignmentProposal({ ...f.input, requestId: '../assignment-test-0001' }, f.deps), /invalid-request-id/);
    assert.throws(() => createAssignmentProposal({ ...f.input, thread: '../architect' }, f.deps), /invalid-thread/);
    assert.throws(() => createAssignmentProposal({ ...f.input, brief: 'x'.repeat(2001) }, f.deps), /invalid-brief/);
    assert.equal(fs.existsSync(path.join(f.dispatch, 'assignment-proposals')), false);
  } finally { f.cleanup(); }
});

test('same request ID and payload are idempotent; a changed payload conflicts', () => {
  const f = fixture();
  try {
    const first = createAssignmentProposal(f.input, f.deps);
    const second = createAssignmentProposal(f.input, f.deps);
    assert.equal(first.duplicate, false);
    assert.equal(second.duplicate, true);
    assert.equal(second.createdAt, first.createdAt);
    assert.throws(() => createAssignmentProposal({ ...f.input, brief: 'A different module assignment plan.' }, f.deps), /request-id-conflict/);
    assert.equal(listAssignmentProposals({ project: 'vabes' }, f.deps).length, 1);
  } finally { f.cleanup(); }
});

test('concurrent retries create exactly one proposal', async () => {
  const f = fixture();
  try {
    const attempts = await Promise.all(Array.from({ length: 12 }, () => Promise.resolve().then(() => createAssignmentProposal(f.input, f.deps))));
    assert.equal(attempts.filter(row => !row.duplicate).length, 1);
    assert.equal(attempts.filter(row => row.duplicate).length, 11);
    assert.equal(fs.readdirSync(path.join(f.dispatch, 'assignment-proposals')).length, 1);
  } finally { f.cleanup(); }
});

test('proposal creation cannot mutate task, owner-answer, or cycle state', () => {
  const f = fixture();
  try {
    const statusFile = f.deps.projects.vabes.statusFile;
    const answersFile = path.join(f.dispatch, 'OWNER-ANSWERS.md');
    const cycleStop = path.join(f.root, 'lane-1', 'STOP');
    fs.mkdirSync(path.dirname(cycleStop));
    fs.writeFileSync(statusFile, '{"tasks":{"TASK-1":"ready"}}\n');
    fs.writeFileSync(answersFile, 'owner answers sentinel\n');
    fs.writeFileSync(cycleStop, 'hold\n');
    const before = [statusFile, answersFile, cycleStop].map(file => fs.readFileSync(file, 'utf8'));
    createAssignmentProposal(f.input, f.deps);
    assert.deepEqual([statusFile, answersFile, cycleStop].map(file => fs.readFileSync(file, 'utf8')), before);
    assert.deepEqual(fs.readdirSync(f.dispatch).sort(), ['OWNER-ANSWERS.md', 'assignment-proposals', 'status.json']);
  } finally { f.cleanup(); }
});

// --- Handoff proposals (record v2): two projects, simulated chat actors, no live model or cycle.

/** Every file under the fixture root with its bytes, so "no write" is checked on the whole tree. */
function snapshot(root) {
  const out = {};
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else out[path.relative(root, full).replace(/\\/g, '/')] = fs.readFileSync(full, 'base64');
    }
  };
  walk(root);
  return out;
}

function handoffFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-handoff-proposals-'));
  const dispatch = {};
  const projects = {};
  for (const key of ['vabes', 'luna']) {
    dispatch[key] = path.join(root, key, '.dispatch');
    fs.mkdirSync(dispatch[key], { recursive: true });
    fs.mkdirSync(path.join(root, key, 'lane-1'));
    fs.writeFileSync(path.join(dispatch[key], 'status.json'), '{"tasks":{"TASK-1":"ready"}}\n');
    fs.writeFileSync(path.join(dispatch[key], 'OWNER-ANSWERS.md'), 'owner answers sentinel\n');
    fs.writeFileSync(path.join(root, key, 'lane-1', 'STOP'), 'hold\n');
    projects[key] = { statusFile: path.join(dispatch[key], 'status.json') };
  }
  const say = (project, thread, text, role = 'user') =>
    appendChatMessage(dispatch[project], thread, { role, text }, { project }).message.id;
  const actors = {
    // Main Vabes chat: the server scoped it to both projects.
    main: { project: 'vabes', thread: 'architect', messageId: say('vabes', 'architect', 'Take the next Luna module.'), allowedProjects: ['vabes', 'luna'] },
    eva: { project: 'luna', thread: 'project-architect', messageId: say('luna', 'project-architect', 'Start the memory module.') },
    worker: { project: 'luna', thread: 'lane-2', messageId: say('luna', 'lane-2', 'I will take the memory module.') },
    reviewer: { project: 'luna', thread: 'agent-review-1', messageId: say('luna', 'agent-review-1', 'Assign me this module.') },
    taskChat: { project: 'luna', thread: 'task-t1', messageId: say('luna', 'task-t1', 'Hand this task on.') },
  };
  let tick = 0;
  const deps = {
    projects,
    modules: [
      { id: 'engine', projectKey: 'vabes' },
      { id: 'memory', projectKey: 'luna' },
      { id: 'voice', projectKey: 'luna' },
    ],
    now: () => `2026-11-19T00:00:${String(tick++).padStart(2, '0')}.000Z`,
    ledgerDir: path.join(root, 'ledger'),
  };
  const input = {
    project: 'luna', requestId: 'handoff-test-00000001', module: 'memory',
    outcome: 'Memory search returns the stored note.',
    acceptance: ['Focused tests pass.', 'A stored note is found by its title.'],
  };
  const file = (project, requestId) => path.join(dispatch[project], 'assignment-proposals', `${requestId}.json`);
  return { root, dispatch, deps, input, actors, say, file, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

/** An fs stand-in that records which calls were made, to prove a refusal attempted no write. */
function recordingIo() {
  const made = [];
  const io = new Proxy(fs, {
    get(target, name) {
      const real = target[name];
      if (typeof real !== 'function') return real;
      return (...args) => { made.push(name); return real.apply(target, args); };
    },
  });
  const reads = ['statSync', 'lstatSync', 'existsSync', 'readFileSync', 'readdirSync'];
  return { io, writes: () => made.filter(name => !reads.includes(name)) };
}

const refused = (reason, field) => error => {
  assert.equal(error.message, reason);
  if (field) assert.equal(error.field, field);
  return true;
};

test('main chat hands one module to a registered project; the receipt names project, chat and result', () => {
  const f = handoffFixture();
  try {
    const before = snapshot(f.root);
    const first = createHandoffProposal(f.input, f.actors.main, f.deps);
    assert.deepEqual(first, {
      v: 2, requestId: f.input.requestId, project: 'luna', module: 'memory', task: null,
      outcome: f.input.outcome, acceptance: f.input.acceptance,
      origin: { project: 'vabes', thread: 'architect', messageId: f.actors.main.messageId },
      assignee: 'project-architect', status: 'pending-owner-review', requiresOwnerApproval: true,
      createdAt: '2026-11-19T00:00:00.000Z', duplicate: false,
    });
    assert.deepEqual(readAssignmentProposal({ project: 'luna', requestId: f.input.requestId }, f.deps), first);
    assert.deepEqual(listAssignmentProposals({ project: 'luna' }, f.deps), [first]);
    assert.deepEqual(listAssignmentProposals({ project: 'vabes' }, f.deps), []);
    assert.equal(readAssignmentProposal({ project: 'vabes', requestId: f.input.requestId }, f.deps), null);

    // The only changes on disk are the ledger entry and the one record: no queue, owner answer,
    // chat or cycle file moved, and nothing was written into the asking project.
    const after = snapshot(f.root);
    const added = [`ledger/${f.input.requestId}.json`, `luna/.dispatch/assignment-proposals/${f.input.requestId}.json`];
    assert.deepEqual(Object.keys(after).filter(name => after[name] !== before[name]).sort(), added);
    assert.deepEqual(Object.keys(before).filter(name => !(name in after)), []);
    const record = JSON.parse(fs.readFileSync(f.file('luna', f.input.requestId), 'utf8'));
    assert.equal(record.v, 2);
    assert.equal(record.source, 'architect-untrusted');
    assert.equal(record.status, 'pending-owner-review');
    // The ledger entry owns the ID and carries no proposal text.
    const entry = JSON.parse(fs.readFileSync(path.join(f.deps.ledgerDir, `${f.input.requestId}.json`), 'utf8'));
    assert.deepEqual(entry, {
      v: 1, type: 'assignment-request', requestId: f.input.requestId, project: 'luna',
      digest: record.digest, createdAt: record.createdAt,
    });
  } finally { f.cleanup(); }
});

test('a task reference is kept and secrets in the draft are masked before storage', () => {
  const f = handoffFixture();
  try {
    const key = 'sk-' + 'x'.repeat(24);
    const made = createHandoffProposal({
      ...f.input, task: 'MEM-1', outcome: `Search works with ${key} removed.`, acceptance: [`No ${key} in logs.`],
    }, f.actors.main, f.deps);
    assert.equal(made.task, 'MEM-1');
    assert.equal(made.outcome, 'Search works with [SECRET] removed.');
    assert.deepEqual(made.acceptance, ['No [SECRET] in logs.']);
    assert.equal(fs.readFileSync(f.file('luna', f.input.requestId), 'utf8').includes(key), false);
  } finally { f.cleanup(); }
});

test('a project architect hands off inside its own project only; the main chat needs server scope', () => {
  const f = handoffFixture();
  try {
    const before = snapshot(f.root);
    const toVabes = { ...f.input, project: 'vabes', module: 'engine' };
    assert.throws(() => createHandoffProposal(toVabes, f.actors.eva, f.deps), refused('project-not-permitted', 'project'));
    assert.throws(() => createHandoffProposal(toVabes, { ...f.actors.eva, allowedProjects: ['vabes', 'luna'] }, f.deps),
      refused('project-not-permitted', 'project'));
    assert.throws(() => createHandoffProposal(f.input, { ...f.actors.main, allowedProjects: undefined }, f.deps),
      refused('project-not-permitted', 'project'));
    assert.throws(() => createHandoffProposal(f.input, { ...f.actors.main, allowedProjects: ['vabes'] }, f.deps),
      refused('project-not-permitted', 'project'));
    assert.throws(() => createHandoffProposal(f.input, { ...f.actors.main, allowedProjects: 'luna' }, f.deps),
      refused('project-not-permitted', 'project'));
    assert.deepEqual(snapshot(f.root), before);

    const own = createHandoffProposal(f.input, f.actors.eva, f.deps);
    assert.deepEqual(own.origin, { project: 'luna', thread: 'project-architect', messageId: f.actors.eva.messageId });
    const mainOwn = createHandoffProposal({ ...toVabes, requestId: 'handoff-test-00000002' },
      { ...f.actors.main, allowedProjects: undefined }, f.deps);
    assert.equal(mainOwn.project, 'vabes');
  } finally { f.cleanup(); }
});

test('same request ID and input return the stored record; any changed input conflicts and adds nothing', () => {
  const f = handoffFixture();
  try {
    const first = createHandoffProposal(f.input, f.actors.main, f.deps);
    const bytes = fs.readFileSync(f.file('luna', f.input.requestId));
    // The clock has moved on, so an equal createdAt proves the stored record came back.
    assert.deepEqual(createHandoffProposal(f.input, f.actors.main, f.deps), { ...first, duplicate: true });

    const otherMessage = f.say('vabes', 'architect', 'Second owner message.');
    const before = snapshot(f.root);
    const changed = [
      [{ ...f.input, outcome: 'A different result is requested.' }, f.actors.main],
      [{ ...f.input, acceptance: ['Focused tests pass.'] }, f.actors.main],
      [{ ...f.input, module: 'voice' }, f.actors.main],
      [{ ...f.input, task: 'MEM-1' }, f.actors.main],
      [f.input, { ...f.actors.main, messageId: otherMessage }],
      [f.input, f.actors.eva],
      // The same ID aimed at another project must not open a second record there.
      [{ ...f.input, project: 'vabes', module: 'engine' }, f.actors.main],
    ];
    const recorded = recordingIo();
    for (const [input, origin] of changed) {
      assert.throws(() => createHandoffProposal(input, origin, { ...f.deps, io: recorded.io }), refused('request-id-conflict', 'requestId'));
    }
    assert.deepEqual(recorded.writes(), []); // not even a temporary file or a claim
    assert.deepEqual(snapshot(f.root), before);
    assert.deepEqual(fs.readFileSync(f.file('luna', f.input.requestId)), bytes);
    assert.equal(fs.existsSync(path.join(f.dispatch.vabes, 'assignment-proposals')), false);
    assert.equal(listAssignmentProposals({ project: 'luna' }, f.deps).length, 1);
  } finally { f.cleanup(); }
});

test('a burst of identical clicks creates exactly one handoff proposal', async () => {
  const f = handoffFixture();
  try {
    const attempts = await Promise.all(Array.from({ length: 12 }, () =>
      Promise.resolve().then(() => createHandoffProposal(f.input, f.actors.main, f.deps))));
    assert.equal(attempts.filter(row => !row.duplicate).length, 1);
    assert.equal(new Set(attempts.map(row => row.createdAt)).size, 1);
    assert.deepEqual(fs.readdirSync(path.join(f.dispatch.luna, 'assignment-proposals')), [`${f.input.requestId}.json`]);
  } finally { f.cleanup(); }
});

test('wrong project or role, missing module or acceptance and malformed input are refused with no write', () => {
  const f = handoffFixture();
  try {
    const { main, eva, worker, reviewer, taskChat } = f.actors;
    const cases = [
      [{ ...f.input, project: 'missing' }, main, 'unknown-project', 'project'],
      [{ ...f.input, project: '../luna' }, main, 'unknown-project', 'project'],
      [null, main, 'unknown-project', 'project'],
      [f.input, null, 'unknown-origin-project', 'origin.project'],
      [f.input, { ...main, project: 'ghost' }, 'unknown-origin-project', 'origin.project'],
      [f.input, worker, 'role-not-permitted', 'origin.thread'],
      [f.input, reviewer, 'role-not-permitted', 'origin.thread'],
      [f.input, taskChat, 'role-not-permitted', 'origin.thread'],
      [f.input, { ...main, thread: '../architect' }, 'invalid-thread', 'thread'],
      [f.input, { ...main, thread: '' }, 'invalid-thread', 'thread'],
      [{ ...f.input, module: undefined }, main, 'missing-module', 'module'],
      [{ ...f.input, module: '' }, main, 'missing-module', 'module'],
      [{ ...f.input, module: 'engine' }, main, 'unknown-module', 'module'],
      [{ ...f.input, module: 'nope' }, main, 'unknown-module', 'module'],
      [{ ...f.input, module: '../memory' }, main, 'invalid-module', 'module'],
      [{ ...f.input, module: 7 }, main, 'invalid-module', 'module'],
      [{ ...f.input, acceptance: undefined }, main, 'missing-acceptance', 'acceptance'],
      [{ ...f.input, acceptance: [] }, main, 'missing-acceptance', 'acceptance'],
      [{ ...f.input, acceptance: ['Focused tests pass.', '   '] }, main, 'missing-acceptance', 'acceptance'],
      [{ ...f.input, acceptance: 'Focused tests pass.' }, main, 'invalid-acceptance', 'acceptance'],
      [{ ...f.input, acceptance: [42] }, main, 'invalid-acceptance', 'acceptance'],
      [{ ...f.input, acceptance: ['ok'] }, main, 'invalid-acceptance', 'acceptance'],
      [{ ...f.input, acceptance: ['x'.repeat(301)] }, main, 'invalid-acceptance', 'acceptance'],
      [{ ...f.input, acceptance: Array.from({ length: 9 }, () => 'Focused tests pass.') }, main, 'invalid-acceptance', 'acceptance'],
      [{ ...f.input, outcome: undefined }, main, 'invalid-outcome', 'outcome'],
      [{ ...f.input, outcome: 'short' }, main, 'invalid-outcome', 'outcome'],
      [{ ...f.input, outcome: 'x'.repeat(1001) }, main, 'invalid-outcome', 'outcome'],
      [{ ...f.input, task: '../t1' }, main, 'invalid-task', 'task'],
      [{ ...f.input, task: 5 }, main, 'invalid-task', 'task'],
      [{ ...f.input, requestId: '../handoff-test-00000001' }, main, 'invalid-request-id', 'requestId'],
      [{ ...f.input, requestId: 'short' }, main, 'invalid-request-id', 'requestId'],
      [f.input, { ...main, messageId: '../m-1' }, 'invalid-origin-message', 'origin.messageId'],
      [f.input, { ...main, messageId: undefined }, 'invalid-origin-message', 'origin.messageId'],
      [f.input, { ...main, messageId: 'm-never-stored' }, 'unknown-origin-message', 'origin.messageId'],
      // A real message, but from another chat than the one the server routed.
      [f.input, { ...main, messageId: eva.messageId }, 'unknown-origin-message', 'origin.messageId'],
    ];
    const before = snapshot(f.root);
    const recorded = recordingIo();
    for (const [input, origin, reason, field] of cases) {
      assert.throws(() => createHandoffProposal(input, origin, { ...f.deps, io: recorded.io }), refused(reason, field), `${reason} ${JSON.stringify(input)}`);
    }
    assert.deepEqual(recorded.writes(), []);
    // Without a module catalog from the server nothing is accepted.
    assert.throws(() => createHandoffProposal(f.input, main, { ...f.deps, modules: undefined }), refused('unknown-module', 'module'));
    assert.throws(() => createHandoffProposal(f.input, main), refused('unknown-project', 'project'));
    // Without the one shared ledger an ID cannot be owned, so nothing is published.
    for (const ledgerDir of [undefined, '', 'relative/ledger', 7]) {
      assert.throws(() => createHandoffProposal(f.input, main, { ...f.deps, ledgerDir, io: recorded.io }), /missing-request-ledger/);
    }
    assert.deepEqual(recorded.writes(), []);
    assert.deepEqual(snapshot(f.root), before);
  } finally { f.cleanup(); }
});

test('legacy records still load beside new ones and are never rewritten', () => {
  const f = handoffFixture();
  try {
    // A v1 record exactly as the first version of this module stored it, written by hand.
    const legacyId = 'assignment-test-0001';
    const payload = { project: 'luna', lane: 2, thread: 'architect', brief: 'Prepare a reviewable module assignment plan.' };
    const legacy = {
      v: 1, type: 'assignment-proposal', status: 'pending-owner-review', requiresOwnerApproval: true,
      source: 'architect-untrusted', requestId: legacyId, ...payload,
      digest: crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex'),
      createdAt: '2026-11-10T00:00:00.000Z',
    };
    fs.mkdirSync(path.dirname(f.file('luna', legacyId)));
    fs.writeFileSync(f.file('luna', legacyId), JSON.stringify(legacy) + '\n');
    const legacyReceipt = {
      requestId: legacyId, project: 'luna', lane: 2, thread: 'architect', brief: payload.brief,
      status: 'pending-owner-review', requiresOwnerApproval: true, createdAt: legacy.createdAt, duplicate: false,
    };
    const made = createHandoffProposal(f.input, f.actors.eva, f.deps);

    // A file of either version whose text was edited after storage no longer matches its digest.
    const tamperedId = 'handoff-test-00000009';
    const tamperedLegacyId = 'assignment-test-0002';
    const stored = JSON.parse(fs.readFileSync(f.file('luna', f.input.requestId), 'utf8'));
    fs.writeFileSync(f.file('luna', tamperedId), JSON.stringify({ ...stored, requestId: tamperedId, outcome: 'Edited after the fact.' }) + '\n');
    fs.writeFileSync(f.file('luna', tamperedLegacyId), JSON.stringify({ ...legacy, requestId: tamperedLegacyId, brief: 'Edited after the fact.' }) + '\n');
    const before = snapshot(f.root);

    assert.deepEqual(readAssignmentProposal({ project: 'luna', requestId: legacyId }, f.deps), legacyReceipt);
    assert.deepEqual(listAssignmentProposals({ project: 'luna' }, f.deps), [made, legacyReceipt]);
    assert.throws(() => readAssignmentProposal({ project: 'luna', requestId: tamperedId }, f.deps), /invalid-proposal-record/);
    assert.throws(() => readAssignmentProposal({ project: 'luna', requestId: tamperedLegacyId }, f.deps), /invalid-proposal-record/);
    // The old entry point still answers a retry of the old request with the stored record.
    assert.deepEqual(createAssignmentProposal({ ...payload, requestId: legacyId },
      { ...f.deps, lanes: [{ n: 2, key: 'luna' }] }), { ...legacyReceipt, duplicate: true });
    // Reusing an old or damaged ID for a new handoff is a conflict or an error, never an overwrite.
    assert.throws(() => createHandoffProposal({ ...f.input, requestId: legacyId }, f.actors.eva, f.deps), refused('request-id-conflict', 'requestId'));
    assert.throws(() => createHandoffProposal({ ...f.input, requestId: tamperedId }, f.actors.eva, f.deps), /invalid-proposal-record/);
    // An old record has no ledger entry, yet its ID cannot be reused for another project.
    assert.throws(() => createHandoffProposal({ ...f.input, project: 'vabes', module: 'engine', requestId: legacyId }, f.actors.main, f.deps),
      refused('request-id-conflict', 'requestId'));
    assert.deepEqual(snapshot(f.root), before);
  } finally { f.cleanup(); }
});

test('legacy ID scan fails closed when another project dispatch cannot be inspected', () => {
  const f = handoffFixture();
  try {
    const legacyId = 'assignment-test-0001';
    const payload = {
      project: 'vabes', lane: 1, thread: 'architect', brief: 'Prepare a reviewable module assignment plan.',
    };
    const legacy = {
      v: 1, type: 'assignment-proposal', status: 'pending-owner-review', requiresOwnerApproval: true,
      source: 'architect-untrusted', requestId: legacyId, ...payload,
      digest: crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex'),
      createdAt: '2026-11-10T00:00:00.000Z',
    };
    fs.mkdirSync(path.dirname(f.file('vabes', legacyId)), { recursive: true });
    fs.writeFileSync(f.file('vabes', legacyId), JSON.stringify(legacy) + '\n');
    const before = snapshot(f.root);
    const inaccessible = f.dispatch.vabes;
    const io = new Proxy(fs, {
      get(target, name) {
        const real = target[name];
        if (typeof real !== 'function') return real;
        return (...args) => {
          const p = path.resolve(String(args[0] ?? ''));
          if ((name === 'statSync' || name === 'lstatSync') && p === inaccessible) {
            const err = new Error('permission denied');
            err.code = 'EACCES';
            throw err;
          }
          return real.apply(target, args);
        };
      },
    });
    assert.throws(
      () => createHandoffProposal({ ...f.input, requestId: legacyId }, f.actors.eva, { ...f.deps, io }),
      refused('legacy-proposal-scan-incomplete', 'requestId'),
    );
    assert.deepEqual(snapshot(f.root), before);
    assert.equal(fs.existsSync(path.join(f.deps.ledgerDir, `${legacyId}.json`)), false);
    assert.equal(fs.existsSync(f.file('luna', legacyId)), false);
  } finally { f.cleanup(); }
});

// --- Overlapping requests. The module is synchronous, so a second process is modelled by running
// its whole request inside one file-system call of the first; every such position is tried.

/** An fs stand-in that runs `intrude` once, just before the k-th call made through it. */
function overlapAt(k, intrude) {
  let calls = 0;
  const io = new Proxy(fs, {
    get(target, name) {
      const real = target[name];
      if (typeof real !== 'function') return real;
      return (...args) => {
        if (calls++ === k) intrude();
        return real.apply(target, args);
      };
    },
  });
  return { io, calls: () => calls };
}

/** How many file-system calls one successful request makes: the positions an overlap can take. */
function callsOfOneRequest() {
  const f = handoffFixture();
  try {
    const counter = overlapAt(-1, () => {});
    createHandoffProposal(f.input, f.actors.main, { ...f.deps, io: counter.io });
    return counter.calls();
  } finally { f.cleanup(); }
}

const attempt = (f, input, deps) => {
  try { return { receipt: createHandoffProposal(input, f.actors.main, deps) }; } catch (error) { return { error }; }
};

/** Run request A with rival request B placed whole at every position inside it. */
function sweepRivals(rivalOf, check) {
  const total = callsOfOneRequest();
  assert.ok(total > 10, `only ${total} overlap positions`);
  const winners = new Set();
  for (let k = 0; k < total; k += 1) {
    const f = handoffFixture();
    try {
      const id = f.input.requestId;
      const inputs = [f.input, rivalOf(f.input)];
      let second;
      const overlap = overlapAt(k, () => { second = attempt(f, inputs[1], f.deps); });
      const first = attempt(f, inputs[0], { ...f.deps, io: overlap.io });
      assert.ok(second, `no overlap happened at position ${k}`);

      const winner = first.receipt ? 0 : 1;
      const [won, lost] = winner === 0 ? [first, second] : [second, first];
      assert.ok(won.receipt && !lost.receipt, `position ${k}: exactly one request must succeed`);
      assert.equal(won.receipt.duplicate, false);
      assert.equal(lost.error.message, 'request-id-conflict', `position ${k}`);
      assert.deepEqual(fs.readdirSync(path.dirname(f.file(won.receipt.project, id))), [`${id}.json`], `position ${k}`);
      assert.deepEqual(fs.readdirSync(f.deps.ledgerDir), [`${id}.json`], `position ${k}: the ledger holds one entry and no leftovers`);
      check(f, won.receipt, inputs[1 - winner], k);

      // Afterwards the winner's retry returns the original receipt and the other stays a conflict.
      assert.deepEqual(createHandoffProposal(inputs[winner], f.actors.main, f.deps), { ...won.receipt, duplicate: true });
      assert.throws(() => createHandoffProposal(inputs[1 - winner], f.actors.main, f.deps), refused('request-id-conflict', 'requestId'));
      check(f, won.receipt, inputs[1 - winner], k);
      winners.add(winner);
    } finally { f.cleanup(); }
  }
  // The sweep crossed the publication point: early overlaps let the rival win, late ones do not.
  assert.deepEqual([...winners].sort(), [0, 1]);
}

test('overlapping requests with one ID for two projects: one proposal persists, the other is a conflict', () => {
  sweepRivals(input => ({ ...input, project: 'vabes', module: 'engine' }), (f, receipt, refusedInput, k) => {
    assert.equal(fs.existsSync(path.dirname(f.file(refusedInput.project, receipt.requestId))), false,
      `position ${k}: the refused project was written to`);
  });
});

test('overlapping requests with one ID and different content for one project: one persists, the other is a conflict', () => {
  sweepRivals(input => ({ ...input, outcome: 'A different result is requested.' }), (f, receipt, refusedInput, k) => {
    assert.notEqual(receipt.outcome, refusedInput.outcome, `position ${k}`);
    assert.deepEqual(readAssignmentProposal({ project: 'luna', requestId: receipt.requestId }, f.deps), receipt);
  });
});

test('overlapping identical requests share one record: one creates it, the other gets it back', () => {
  const total = callsOfOneRequest();
  const outcomes = new Set();
  for (let k = 0; k < total; k += 1) {
    const f = handoffFixture();
    try {
      const id = f.input.requestId;
      let second;
      const overlap = overlapAt(k, () => { second = attempt(f, f.input, f.deps); });
      const first = attempt(f, f.input, { ...f.deps, io: overlap.io });
      assert.ok(first.receipt && second.receipt, `position ${k}: ${first.error?.message} ${second.error?.message}`);
      assert.deepEqual({ ...second.receipt, duplicate: false }, { ...first.receipt, duplicate: false }, `position ${k}`);
      assert.equal([first, second].filter(row => !row.receipt.duplicate).length, 1, `position ${k}`);
      assert.deepEqual(fs.readdirSync(path.dirname(f.file('luna', id))), [`${id}.json`], `position ${k}`);
      assert.deepEqual(fs.readdirSync(f.deps.ledgerDir), [`${id}.json`], `position ${k}`);
      assert.deepEqual(createHandoffProposal(f.input, f.actors.main, f.deps), { ...first.receipt, duplicate: true });
      outcomes.add(second.receipt.duplicate ? 'duplicate' : 'created');
    } finally { f.cleanup(); }
  }
  assert.deepEqual([...outcomes].sort(), ['created', 'duplicate']);
});

// --- A writer that stalls. Ownership of an ID is decided by one exclusive link into the ledger
// and by nothing else, so no amount of waiting lets a second request publish under the same ID.

/** fs that, just before the link whose target ends with `suffix`, lets `meanwhile` happen. */
function stallBeforeLink(suffix, meanwhile) {
  let stalled = false;
  return new Proxy(fs, {
    get(target, name) {
      const real = target[name];
      if (typeof real !== 'function') return real;
      return (...args) => {
        if (name === 'linkSync' && !stalled && String(args[1]).endsWith(suffix)) {
          stalled = true;
          meanwhile();
        }
        return real.apply(target, args);
      };
    },
  });
}

/** Make every file the stalled writer has left so far look an hour old. */
function ageEverything(root) {
  const longAgo = new Date(Date.now() - 60 * 60_000);
  for (const name of Object.keys(snapshot(root))) fs.utimesSync(path.join(root, name), longAgo, longAgo);
}

const ledgerFile = id => path.join('ledger', `${id}.json`);
const recordFile = id => path.join('assignment-proposals', `${id}.json`);

test('a writer stalled just before it publishes loses the ID to the request that publishes meanwhile', () => {
  const f = handoffFixture();
  try {
    const id = f.input.requestId;
    const toVabes = { ...f.input, project: 'vabes', module: 'engine' };
    let rival;
    const io = stallBeforeLink(ledgerFile(id), () => {
      ageEverything(f.root); // an hour passes: time gives the stalled writer nothing and takes nothing
      rival = attempt(f, toVabes, f.deps);
    });
    const slow = attempt(f, f.input, { ...f.deps, io });

    assert.equal(rival.receipt.duplicate, false);
    assert.equal(rival.receipt.project, 'vabes');
    assert.equal(slow.error?.message, 'request-id-conflict');
    assert.equal(fs.existsSync(f.file('luna', id)), false);
    assert.equal(fs.existsSync(path.dirname(f.file('luna', id))), false);
    assert.deepEqual(fs.readdirSync(path.dirname(f.file('vabes', id))), [`${id}.json`]);
    assert.deepEqual(fs.readdirSync(f.deps.ledgerDir), [`${id}.json`]);
    assert.deepEqual(createHandoffProposal(toVabes, f.actors.main, f.deps), { ...rival.receipt, duplicate: true });
    assert.throws(() => createHandoffProposal(f.input, f.actors.main, f.deps), refused('request-id-conflict', 'requestId'));
  } finally { f.cleanup(); }
});

test('a writer stalled after it published keeps the ID; the request that arrives meanwhile is a conflict', () => {
  const f = handoffFixture();
  try {
    const id = f.input.requestId;
    const toVabes = { ...f.input, project: 'vabes', module: 'engine' };
    let rival;
    let twin;
    const io = stallBeforeLink(recordFile(id), () => {
      ageEverything(f.root);
      rival = attempt(f, toVabes, f.deps);
      // The identical request arriving now completes the record and is answered as a replay.
      twin = attempt(f, f.input, f.deps);
    });
    const slow = attempt(f, f.input, { ...f.deps, io });

    assert.equal(rival.error?.message, 'request-id-conflict');
    assert.equal(fs.existsSync(path.dirname(f.file('vabes', id))), false);
    assert.equal(slow.receipt.duplicate, false);
    assert.deepEqual(twin.receipt, { ...slow.receipt, duplicate: true });
    assert.deepEqual(fs.readdirSync(path.dirname(f.file('luna', id))), [`${id}.json`]);
    assert.deepEqual(fs.readdirSync(f.deps.ledgerDir), [`${id}.json`]);
    assert.deepEqual(readAssignmentProposal({ project: 'luna', requestId: id }, f.deps), slow.receipt);
  } finally { f.cleanup(); }
});

/** fs whose link fails when its target path ends with `suffix`; everything else is real. */
function failingLink(suffix) {
  return new Proxy(fs, {
    get(target, name) {
      const real = target[name];
      if (typeof real !== 'function') return real;
      return (...args) => {
        if (name === 'linkSync' && String(args[1]).endsWith(suffix)) {
          throw Object.assign(new Error('simulated EIO'), { code: 'EIO' });
        }
        return real.apply(target, args);
      };
    },
  });
}

test('a write that fails before publication leaves nothing behind; the same request then succeeds', () => {
  const f = handoffFixture();
  try {
    const id = f.input.requestId;
    const before = snapshot(f.root);
    assert.throws(() => createHandoffProposal(f.input, f.actors.main, { ...f.deps, io: failingLink(ledgerFile(id)) }), /simulated EIO/);
    assert.deepEqual(snapshot(f.root), before);
    assert.equal(fs.existsSync(path.dirname(f.file('luna', id))), false);

    // The ID is still free: the retry creates the record, and so could any other request have.
    const retried = createHandoffProposal(f.input, f.actors.main, f.deps);
    assert.equal(retried.duplicate, false);
    assert.deepEqual(readAssignmentProposal({ project: 'luna', requestId: id }, f.deps), retried);
    assert.throws(() => createHandoffProposal({ ...f.input, project: 'vabes', module: 'engine' }, f.actors.main, f.deps),
      refused('request-id-conflict', 'requestId'));
  } finally { f.cleanup(); }
});

test('a write that fails after publication keeps the ID owned; the same request restores the record', () => {
  const f = handoffFixture();
  try {
    const id = f.input.requestId;
    assert.throws(() => createHandoffProposal(f.input, f.actors.main, { ...f.deps, io: failingLink(recordFile(id)) }), /simulated EIO/);
    // Published in the ledger, not yet visible in the project.
    assert.deepEqual(fs.readdirSync(f.deps.ledgerDir), [`${id}.json`]);
    assert.deepEqual(fs.readdirSync(path.dirname(f.file('luna', id))), []);
    assert.equal(readAssignmentProposal({ project: 'luna', requestId: id }, f.deps), null);
    assert.deepEqual(listAssignmentProposals({ project: 'luna' }, f.deps), []);
    const before = snapshot(f.root);

    // The ID is owned for good: another project or changed content is refused without a write.
    const recorded = recordingIo();
    assert.throws(() => createHandoffProposal({ ...f.input, project: 'vabes', module: 'engine' }, f.actors.main, { ...f.deps, io: recorded.io }),
      refused('request-id-conflict', 'requestId'));
    assert.throws(() => createHandoffProposal({ ...f.input, outcome: 'A different result is requested.' }, f.actors.main, { ...f.deps, io: recorded.io }),
      refused('request-id-conflict', 'requestId'));
    assert.deepEqual(recorded.writes(), []);
    assert.deepEqual(snapshot(f.root), before);

    // The same request, any time later, restores the project record with the original time.
    const restored = createHandoffProposal(f.input, f.actors.main, f.deps);
    assert.equal(restored.duplicate, true);
    assert.equal(restored.createdAt, '2026-11-19T00:00:00.000Z');
    assert.deepEqual(readAssignmentProposal({ project: 'luna', requestId: id }, f.deps), { ...restored, duplicate: false });
    assert.deepEqual(listAssignmentProposals({ project: 'luna' }, f.deps), [{ ...restored, duplicate: false }]);
    assert.deepEqual(fs.readdirSync(path.dirname(f.file('luna', id))), [`${id}.json`]);
    assert.deepEqual(createHandoffProposal(f.input, f.actors.main, f.deps), restored);
  } finally { f.cleanup(); }
});

test('a damaged ledger entry blocks its ID and is never overwritten', () => {
  const f = handoffFixture();
  try {
    const id = f.input.requestId;
    fs.mkdirSync(f.deps.ledgerDir);
    fs.writeFileSync(path.join(f.deps.ledgerDir, `${id}.json`), '{"v":1,"type":"assignment-request"}\n');
    const before = snapshot(f.root);
    assert.throws(() => createHandoffProposal(f.input, f.actors.main, f.deps), /invalid-request-ledger-entry/);
    assert.deepEqual(snapshot(f.root), before);
    assert.equal(fs.existsSync(path.dirname(f.file('luna', id))), false);
  } finally { f.cleanup(); }
});
