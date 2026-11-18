import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createAssignmentProposal,
  readAssignmentProposal,
  listAssignmentProposals,
} from './assignment-proposals.mjs';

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
