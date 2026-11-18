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
  const deps = { projects, lanes, now: () => '2026-11-10T00:00:00.000Z' };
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
    claimDir: path.join(root, 'claims'),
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

    // The only change on disk is the one record: no queue, owner answer, chat or cycle file moved.
    const after = snapshot(f.root);
    const added = `luna/.dispatch/assignment-proposals/${f.input.requestId}.json`;
    assert.deepEqual(Object.keys(after).filter(name => after[name] !== before[name]), [added]);
    assert.deepEqual(Object.keys(before).filter(name => !(name in after)), []);
    const record = JSON.parse(fs.readFileSync(f.file('luna', f.input.requestId), 'utf8'));
    assert.equal(record.v, 2);
    assert.equal(record.source, 'architect-untrusted');
    assert.equal(record.status, 'pending-owner-review');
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
    assert.deepEqual(snapshot(f.root), before);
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
      assert.deepEqual(fs.readdirSync(f.deps.claimDir), [], `position ${k}: a claim was left behind`);
      check(f, won.receipt, inputs[1 - winner], k);

      // Afterwards the winner's retry returns the original receipt and the other stays a conflict.
      assert.deepEqual(createHandoffProposal(inputs[winner], f.actors.main, f.deps), { ...won.receipt, duplicate: true });
      assert.throws(() => createHandoffProposal(inputs[1 - winner], f.actors.main, f.deps), refused('request-id-conflict', 'requestId'));
      check(f, won.receipt, inputs[1 - winner], k);
      winners.add(winner);
    } finally { f.cleanup(); }
  }
  // The sweep crossed the critical window: early overlaps let the rival win, late ones do not.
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

test('overlapping identical requests never create a second record or a conflict', () => {
  const total = callsOfOneRequest();
  const outcomes = new Set();
  for (let k = 0; k < total; k += 1) {
    const f = handoffFixture();
    try {
      const id = f.input.requestId;
      let second;
      const overlap = overlapAt(k, () => { second = attempt(f, f.input, f.deps); });
      const first = attempt(f, f.input, { ...f.deps, io: overlap.io });
      assert.ok(first.receipt, `position ${k}: ${first.error?.message}`);
      if (second.error) {
        // The twin met the first request mid-flight: it is told to retry and wrote nothing.
        assert.equal(second.error.message, 'request-in-progress', `position ${k}`);
        assert.equal(first.receipt.duplicate, false);
      } else {
        assert.deepEqual({ ...second.receipt, duplicate: false }, { ...first.receipt, duplicate: false }, `position ${k}`);
        assert.equal([first, second].filter(row => !row.receipt.duplicate).length, 1, `position ${k}`);
      }
      assert.deepEqual(fs.readdirSync(path.dirname(f.file('luna', id))), [`${id}.json`], `position ${k}`);
      assert.deepEqual(fs.readdirSync(f.deps.claimDir), [], `position ${k}`);
      assert.deepEqual(createHandoffProposal(f.input, f.actors.main, f.deps), { ...first.receipt, duplicate: true });
      outcomes.add(second.error ? 'retry' : second.receipt.duplicate ? 'duplicate' : 'created');
    } finally { f.cleanup(); }
  }
  assert.deepEqual([...outcomes].sort(), ['created', 'duplicate', 'retry']);
});

/** fs whose listed calls fail when their target path ends with `suffix`; everything else is real. */
function failingIo(failures) {
  return new Proxy(fs, {
    get(target, name) {
      const real = target[name];
      if (typeof real !== 'function') return real;
      return (...args) => {
        const rule = failures[name];
        if (rule && String(args.at(name === 'linkSync' ? 1 : 0)).endsWith(rule.suffix)) {
          throw Object.assign(new Error(`simulated ${rule.code}`), { code: rule.code });
        }
        return real.apply(target, args);
      };
    },
  });
}

test('a failed write leaves no record and no claim; the same request then succeeds', () => {
  const f = handoffFixture();
  try {
    const id = f.input.requestId;
    const before = snapshot(f.root);
    const io = failingIo({ linkSync: { suffix: `${id}.json`, code: 'EIO' } });
    assert.throws(() => createHandoffProposal(f.input, f.actors.main, { ...f.deps, io }), /simulated EIO/);
    assert.deepEqual(snapshot(f.root), before);
    assert.deepEqual(fs.readdirSync(f.deps.claimDir), []);

    const retried = createHandoffProposal(f.input, f.actors.main, f.deps);
    assert.equal(retried.duplicate, false);
    assert.deepEqual(readAssignmentProposal({ project: 'luna', requestId: id }, f.deps), retried);
    assert.throws(() => createHandoffProposal({ ...f.input, project: 'vabes', module: 'engine' }, f.actors.main, f.deps),
      refused('request-id-conflict', 'requestId'));
  } finally { f.cleanup(); }
});

test('a claim left by a dead request holds the ID only until it is stale', () => {
  const f = handoffFixture();
  try {
    const id = f.input.requestId;
    const claim = path.join(f.deps.claimDir, `${id}.claim`);
    const toVabes = { ...f.input, project: 'vabes', module: 'engine' };
    // The request dies after taking its claim: the record is not written and the claim is not released.
    const io = failingIo({ linkSync: { suffix: `${id}.json`, code: 'EIO' }, unlinkSync: { suffix: `${id}.claim`, code: 'EPERM' } });
    assert.throws(() => createHandoffProposal(f.input, f.actors.main, { ...f.deps, io }));
    assert.deepEqual(fs.readdirSync(f.deps.claimDir), [`${id}.claim`]);
    const before = snapshot(f.root);

    // While the claim is fresh the ID is held: the same request retries later, another one conflicts.
    assert.throws(() => createHandoffProposal(f.input, f.actors.main, f.deps), refused('request-in-progress', 'requestId'));
    assert.throws(() => createHandoffProposal(toVabes, f.actors.main, f.deps), refused('request-id-conflict', 'requestId'));
    assert.deepEqual(snapshot(f.root), before);

    const longAgo = new Date(Date.now() - 5 * 60_000);
    fs.utimesSync(claim, longAgo, longAgo);
    const retried = createHandoffProposal(f.input, f.actors.main, f.deps);
    assert.equal(retried.duplicate, false);
    assert.deepEqual(fs.readdirSync(f.deps.claimDir), []);
    assert.deepEqual(fs.readdirSync(path.dirname(f.file('luna', id))), [`${id}.json`]);
    assert.throws(() => createHandoffProposal(toVabes, f.actors.main, f.deps), refused('request-id-conflict', 'requestId'));
  } finally { f.cleanup(); }
});
