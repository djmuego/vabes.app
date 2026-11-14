/** Durable, non-executable requests for an owner to review an architect assignment. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { maskChatSecrets, sanitizeThreadId } from './chat-sessions.mjs';

const PROJECT_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const REQUEST_ID = /^[a-z0-9][a-z0-9_-]{15,63}$/i;
const MAX_BRIEF = 2000;
const MAX_RECORD_BYTES = 8192;
const MAX_LIST = 50;

function proposalDir(project, projects, io) {
  if (typeof project !== 'string' || !PROJECT_ID.test(project) || !Object.hasOwn(projects || {}, project)) {
    throw new Error('unknown-project');
  }
  const statusFile = projects[project]?.statusFile;
  if (typeof statusFile !== 'string' || !path.isAbsolute(statusFile)) throw new Error('missing-project-dispatch');
  const dispatchDir = path.dirname(path.resolve(statusFile));
  if (path.basename(dispatchDir).toLowerCase() !== '.dispatch') throw new Error('invalid-project-dispatch');
  if (!io.statSync(dispatchDir).isDirectory() || io.lstatSync(dispatchDir).isSymbolicLink()) {
    throw new Error('invalid-project-dispatch');
  }
  return path.join(dispatchDir, 'assignment-proposals');
}

function checkedRequestId(value) {
  if (typeof value !== 'string' || !REQUEST_ID.test(value)) throw new Error('invalid-request-id');
  return value;
}

function checkedLane(value, project, lanes) {
  if (!Number.isSafeInteger(value) || value < 1 || value > 9999) throw new Error('invalid-lane');
  if (!Array.isArray(lanes) || !lanes.some(lane => lane?.n === value && lane?.key === project)) {
    throw new Error('unknown-project-lane');
  }
  return value;
}

function checkedThread(value) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('invalid-thread');
  const thread = sanitizeThreadId(value);
  if (!thread) throw new Error('invalid-thread');
  return thread;
}

function checkedBrief(value) {
  if (typeof value !== 'string') throw new Error('invalid-brief');
  const brief = maskChatSecrets(value).trim();
  if (brief.length < 8 || brief.length > MAX_BRIEF) throw new Error('invalid-brief');
  return brief;
}

function digestOf(payload) {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function receipt(record, duplicate = false) {
  return {
    requestId: record.requestId,
    project: record.project,
    lane: record.lane,
    thread: record.thread,
    brief: record.brief,
    status: record.status,
    requiresOwnerApproval: record.requiresOwnerApproval,
    createdAt: record.createdAt,
    duplicate,
  };
}

function readRecord(file, io) {
  const stat = io.lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size < 2 || stat.size > MAX_RECORD_BYTES) {
    throw new Error('invalid-proposal-record');
  }
  const record = JSON.parse(io.readFileSync(file, 'utf8'));
  if (record?.v !== 1 || record?.type !== 'assignment-proposal'
    || record?.status !== 'pending-owner-review' || record?.requiresOwnerApproval !== true
    || typeof record?.requestId !== 'string' || typeof record?.digest !== 'string'
    || !REQUEST_ID.test(record.requestId)
    || !Number.isSafeInteger(record.lane) || record.lane < 1 || record.lane > 9999
    || !sanitizeThreadId(record.thread)
    || typeof record.brief !== 'string' || record.brief.length < 8 || record.brief.length > MAX_BRIEF
    || record.digest !== digestOf({ project: record.project, lane: record.lane, thread: record.thread, brief: record.brief })) {
    throw new Error('invalid-proposal-record');
  }
  return record;
}

function ensureDirectory(dir, io) {
  io.mkdirSync(dir, { recursive: true });
  const stat = io.lstatSync(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('invalid-proposal-directory');
}

/** Create a receipt only. This function has no task, answer, terminal, or cycle authority. */
export function createAssignmentProposal(input, {
  projects,
  lanes,
  io = fs,
  now = () => new Date().toISOString(),
} = {}) {
  const project = input?.project;
  const dir = proposalDir(project, projects, io);
  const requestId = checkedRequestId(input?.requestId);
  const lane = checkedLane(input?.lane, project, lanes);
  const thread = checkedThread(input?.thread);
  const brief = checkedBrief(input?.brief);
  const payload = { project, lane, thread, brief };
  const digest = digestOf(payload);
  ensureDirectory(dir, io);
  const file = path.join(dir, `${requestId}.json`);
  const record = {
    v: 1,
    type: 'assignment-proposal',
    status: 'pending-owner-review',
    requiresOwnerApproval: true,
    source: 'architect-untrusted',
    requestId,
    ...payload,
    digest,
    createdAt: now(),
  };
  const staged = path.join(dir, `.${requestId}.${crypto.randomUUID()}.tmp`);
  try {
    io.writeFileSync(staged, JSON.stringify(record) + '\n', { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    io.linkSync(staged, file);
    return receipt(record);
  } catch (error) {
    if (error?.code !== 'EEXIST') throw error;
    const existing = readRecord(file, io);
    if (existing.requestId !== requestId || existing.project !== project || existing.digest !== digest) {
      throw new Error('request-id-conflict');
    }
    return receipt(existing, true);
  } finally {
    try { io.unlinkSync(staged); } catch (error) { if (error?.code !== 'ENOENT') throw error; }
  }
}

/** Read one bounded proposal receipt for the exact project and ID. */
export function readAssignmentProposal({ project, requestId }, { projects, io = fs } = {}) {
  const dir = proposalDir(project, projects, io);
  const id = checkedRequestId(requestId);
  if (!io.existsSync(dir)) return null;
  const dirStat = io.lstatSync(dir);
  if (!dirStat.isDirectory() || dirStat.isSymbolicLink()) throw new Error('invalid-proposal-directory');
  const file = path.join(dir, `${id}.json`);
  if (!io.existsSync(file)) return null;
  const record = readRecord(file, io);
  if (record.project !== project || record.requestId !== id) throw new Error('invalid-proposal-record');
  return receipt(record);
}

/** List at most 50 receipts; invalid or incomplete files are omitted. */
export function listAssignmentProposals({ project, limit = 20 }, { projects, io = fs } = {}) {
  const dir = proposalDir(project, projects, io);
  if (!io.existsSync(dir)) return [];
  const dirStat = io.lstatSync(dir);
  if (!dirStat.isDirectory() || dirStat.isSymbolicLink()) throw new Error('invalid-proposal-directory');
  const count = Math.min(MAX_LIST, Math.max(1, Number.isSafeInteger(limit) ? limit : 20));
  return io.readdirSync(dir)
    .filter(name => REQUEST_ID.test(name.slice(0, -5)) && name.endsWith('.json'))
    .sort().reverse().slice(0, 500)
    .flatMap(name => {
      try {
        const record = readRecord(path.join(dir, name), io);
        return record.project === project && `${record.requestId}.json` === name ? [receipt(record)] : [];
      } catch { return []; }
    })
    .slice(0, count);
}
