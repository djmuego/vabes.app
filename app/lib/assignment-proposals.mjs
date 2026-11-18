/**
 * Durable, non-executable requests for an owner to review an architect assignment.
 * A rejected call throws an Error whose message is a stable reason code; `error.field`
 * names the offending input when there is one. Nothing here queues a task or starts a cycle.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadChatSession, maskChatSecrets, sanitizeThreadId } from './chat-sessions.mjs';

const PROJECT_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const REQUEST_ID = /^[a-z0-9][a-z0-9_-]{15,63}$/i;
const REFERENCE_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/i;
const MESSAGE_ID = /^[a-z0-9][a-z0-9._:-]{0,127}$/i;
const MAX_BRIEF = 2000;
const MAX_OUTCOME = 1000;
const MAX_ACCEPTANCE_ITEMS = 8;
const MAX_ACCEPTANCE_ITEM = 300;
const MAX_RECORD_BYTES = 16384;
const MAX_LIST = 50;
const CLAIM_STALE_MS = 60_000;
/** Chats that may hand work to a project architect; lane, task and agent chats may not. */
const HANDOFF_THREADS = new Set(['architect', 'project-architect']);

function fail(reason, field) {
  return Object.assign(new Error(reason), { field });
}

function dispatchDirOf(project, projects, io) {
  if (typeof project !== 'string' || !PROJECT_ID.test(project) || !Object.hasOwn(projects || {}, project)) {
    throw fail('unknown-project', 'project');
  }
  const statusFile = projects[project]?.statusFile;
  if (typeof statusFile !== 'string' || !path.isAbsolute(statusFile)) throw new Error('missing-project-dispatch');
  const dispatchDir = path.dirname(path.resolve(statusFile));
  if (path.basename(dispatchDir).toLowerCase() !== '.dispatch') throw new Error('invalid-project-dispatch');
  if (!io.statSync(dispatchDir).isDirectory() || io.lstatSync(dispatchDir).isSymbolicLink()) {
    throw new Error('invalid-project-dispatch');
  }
  return dispatchDir;
}

function proposalDir(project, projects, io) {
  return path.join(dispatchDirOf(project, projects, io), 'assignment-proposals');
}

function checkedRequestId(value) {
  if (typeof value !== 'string' || !REQUEST_ID.test(value)) throw fail('invalid-request-id', 'requestId');
  return value;
}

function checkedLane(value, project, lanes) {
  if (!Number.isSafeInteger(value) || value < 1 || value > 9999) throw fail('invalid-lane', 'lane');
  if (!Array.isArray(lanes) || !lanes.some(lane => lane?.n === value && lane?.key === project)) {
    throw fail('unknown-project-lane', 'lane');
  }
  return value;
}

function checkedThread(value) {
  if (typeof value !== 'string' || !value.trim()) throw fail('invalid-thread', 'thread');
  const thread = sanitizeThreadId(value);
  if (!thread) throw fail('invalid-thread', 'thread');
  return thread;
}

function checkedText(value, max, reason, field) {
  if (typeof value !== 'string') throw fail(reason, field);
  const text = maskChatSecrets(value).trim();
  if (text.length < 8 || text.length > max) throw fail(reason, field);
  return text;
}

function checkedModule(value, project, modules) {
  if (value === undefined || value === null || value === '') throw fail('missing-module', 'module');
  if (typeof value !== 'string' || !REFERENCE_ID.test(value)) throw fail('invalid-module', 'module');
  if (!Array.isArray(modules) || !modules.some(row => row?.id === value && row?.projectKey === project)) {
    throw fail('unknown-module', 'module');
  }
  return value;
}

function checkedTask(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || !REFERENCE_ID.test(value)) throw fail('invalid-task', 'task');
  return value;
}

function checkedAcceptance(value) {
  if (value === undefined || value === null) throw fail('missing-acceptance', 'acceptance');
  if (!Array.isArray(value) || value.length > MAX_ACCEPTANCE_ITEMS) throw fail('invalid-acceptance', 'acceptance');
  if (!value.length) throw fail('missing-acceptance', 'acceptance');
  return value.map(item => {
    if (typeof item !== 'string') throw fail('invalid-acceptance', 'acceptance');
    const text = maskChatSecrets(item).trim();
    if (!text) throw fail('missing-acceptance', 'acceptance');
    if (text.length < 3 || text.length > MAX_ACCEPTANCE_ITEM) throw fail('invalid-acceptance', 'acceptance');
    return text;
  });
}

/**
 * The asking chat is known to the server. A project architect stays inside its own project;
 * the main architect chat may reach another project only through the scope the server gave it.
 */
function checkedOrigin(origin, project, projects) {
  const from = origin?.project;
  if (typeof from !== 'string' || !PROJECT_ID.test(from) || !Object.hasOwn(projects || {}, from)) {
    throw fail('unknown-origin-project', 'origin.project');
  }
  const thread = checkedThread(origin.thread);
  if (!HANDOFF_THREADS.has(thread)) throw fail('role-not-permitted', 'origin.thread');
  if (from !== project) {
    const scope = Array.isArray(origin.allowedProjects) ? origin.allowedProjects : [];
    if (thread !== 'architect' || !scope.includes(project)) throw fail('project-not-permitted', 'project');
  }
  if (typeof origin.messageId !== 'string' || !MESSAGE_ID.test(origin.messageId)) {
    throw fail('invalid-origin-message', 'origin.messageId');
  }
  return { project: from, thread, messageId: origin.messageId };
}

/** Default lookup in the per-project chat store; read-only. */
function storedChatMessage({ dispatchDir, thread, messageId }) {
  return loadChatSession(dispatchDir, thread).session.messages.some(row => row.id === messageId);
}

function digestOf(payload) {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function handoffPayload(record) {
  return {
    project: record.project,
    module: record.module,
    task: record.task,
    outcome: record.outcome,
    acceptance: record.acceptance,
    origin: { project: record.origin?.project, thread: record.origin?.thread, messageId: record.origin?.messageId },
  };
}

function receipt(record, duplicate = false) {
  if (record.v === 2) {
    return {
      v: 2,
      requestId: record.requestId,
      project: record.project,
      module: record.module,
      task: record.task,
      outcome: record.outcome,
      acceptance: [...record.acceptance],
      origin: { ...record.origin },
      assignee: record.assignee,
      status: record.status,
      requiresOwnerApproval: record.requiresOwnerApproval,
      createdAt: record.createdAt,
      duplicate,
    };
  }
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

function validLegacyBody(record) {
  return Number.isSafeInteger(record.lane) && record.lane >= 1 && record.lane <= 9999
    && Boolean(sanitizeThreadId(record.thread))
    && typeof record.brief === 'string' && record.brief.length >= 8 && record.brief.length <= MAX_BRIEF
    && record.digest === digestOf({ project: record.project, lane: record.lane, thread: record.thread, brief: record.brief });
}

function validHandoffBody(record) {
  const origin = record.origin;
  return typeof record.module === 'string' && REFERENCE_ID.test(record.module)
    && (record.task === null || (typeof record.task === 'string' && REFERENCE_ID.test(record.task)))
    && typeof record.outcome === 'string' && record.outcome.length >= 8 && record.outcome.length <= MAX_OUTCOME
    && Array.isArray(record.acceptance) && record.acceptance.length >= 1
    && record.acceptance.length <= MAX_ACCEPTANCE_ITEMS
    && record.acceptance.every(item => typeof item === 'string' && item.length >= 3 && item.length <= MAX_ACCEPTANCE_ITEM)
    && record.assignee === 'project-architect'
    && typeof origin?.project === 'string' && PROJECT_ID.test(origin.project)
    && HANDOFF_THREADS.has(origin.thread)
    && typeof origin.messageId === 'string' && MESSAGE_ID.test(origin.messageId)
    && record.digest === digestOf(handoffPayload(record));
}

function readRecord(file, io) {
  const stat = io.lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size < 2 || stat.size > MAX_RECORD_BYTES) {
    throw new Error('invalid-proposal-record');
  }
  const record = JSON.parse(io.readFileSync(file, 'utf8'));
  if (record?.type !== 'assignment-proposal'
    || record?.status !== 'pending-owner-review' || record?.requiresOwnerApproval !== true
    || typeof record?.requestId !== 'string' || typeof record?.digest !== 'string'
    || !REQUEST_ID.test(record.requestId)
    || !(record.v === 1 ? validLegacyBody(record) : record.v === 2 && validHandoffBody(record))) {
    throw new Error('invalid-proposal-record');
  }
  return record;
}

function ensureDirectory(dir, io) {
  io.mkdirSync(dir, { recursive: true });
  const stat = io.lstatSync(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('invalid-proposal-directory');
}

/** A request ID names one proposal across every registered project, not one per project. */
function usedInAnotherProject(requestId, project, projects, io) {
  return Object.keys(projects).some(key => {
    if (key === project) return false;
    try { return io.existsSync(path.join(proposalDir(key, projects, io), `${requestId}.json`)); } catch { return false; }
  });
}

function defaultClaimDir() {
  return path.join(os.tmpdir(), 'vabes-assignment-proposal-claims');
}

function unlinkIfPresent(file, io) {
  try { io.unlinkSync(file); } catch (error) { if (error?.code !== 'ENOENT') throw error; }
}

/** Create `file` with its whole body in one step, or throw EEXIST and leave the existing file alone. */
function publishOnce(file, body, io) {
  const staged = path.join(path.dirname(file), `.${path.basename(file)}.${crypto.randomUUID()}.tmp`);
  try {
    io.writeFileSync(staged, body, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    io.linkSync(staged, file);
  } finally {
    unlinkIfPresent(staged, io);
  }
}

/** The claim another request holds, or null when it is gone. An unreadable claim has no owner fields. */
function heldClaim(file, io) {
  try {
    const stale = Date.now() - io.statSync(file).mtimeMs > CLAIM_STALE_MS;
    let claim = null;
    try { claim = JSON.parse(io.readFileSync(file, 'utf8')); } catch (error) { if (error?.code === 'ENOENT') return null; }
    return { token: claim?.token, project: claim?.project, digest: claim?.digest, stale };
  } catch (error) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
}

/** Remove a claim left by a request that died. A live claim taken by mistake is put back. */
function discardStaleClaim(file, token, io) {
  const aside = `${file}.${crypto.randomUUID()}.stale`;
  try { io.renameSync(file, aside); } catch (error) { if (error?.code === 'ENOENT') return; throw error; }
  try {
    if (heldClaim(aside, io)?.token !== token) {
      try { io.linkSync(aside, file); } catch (error) { if (error?.code !== 'EEXIST') throw error; }
    }
  } finally {
    unlinkIfPresent(aside, io);
  }
}

/**
 * Take the one in-flight claim for a request ID. Per-project files cannot order two requests
 * that aim the same ID at different projects, so the claim lives outside every project and only
 * its holder may publish. A different request that meets a live claim is a conflict; the same
 * request is told to retry. A claim older than CLAIM_STALE_MS belongs to a dead request.
 */
function acquireClaim(record, claimDir, io) {
  io.mkdirSync(claimDir, { recursive: true });
  const file = path.join(claimDir, `${record.requestId}.claim`);
  const token = crypto.randomUUID();
  const body = JSON.stringify({ token, project: record.project, digest: record.digest }) + '\n';
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      publishOnce(file, body, io);
      return { file, token };
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
    }
    const held = heldClaim(file, io);
    if (!held) continue;
    if (held.stale) { discardStaleClaim(file, held.token, io); continue; }
    const same = held.project === record.project && held.digest === record.digest;
    throw fail(same || held.token === undefined ? 'request-in-progress' : 'request-id-conflict', 'requestId');
  }
  throw fail('request-in-progress', 'requestId');
}

function releaseClaim(claim, io) {
  if (heldClaim(claim.file, io)?.token === claim.token) unlinkIfPresent(claim.file, io);
}

/** Publish a record exactly once. An existing file is compared and returned, never rewritten. */
function storeOnce(dir, record, { projects, io, claimDir = defaultClaimDir() }) {
  const body = JSON.stringify(record) + '\n';
  if (Buffer.byteLength(body) > MAX_RECORD_BYTES) throw new Error('proposal-too-large');
  const file = path.join(dir, `${record.requestId}.json`);
  const stored = () => {
    const existing = readRecord(file, io);
    if (existing.requestId !== record.requestId || existing.project !== record.project || existing.digest !== record.digest) {
      throw fail('request-id-conflict', 'requestId');
    }
    return receipt(existing, true);
  };
  const refuseIfElsewhere = () => {
    if (usedInAnotherProject(record.requestId, record.project, projects, io)) throw fail('request-id-conflict', 'requestId');
  };
  // Settled cases answer without writing anything, anywhere.
  if (io.existsSync(file)) return stored();
  refuseIfElsewhere();
  const claim = acquireClaim(record, claimDir, io);
  try {
    // Checked again under the claim: another request may have published and released since.
    refuseIfElsewhere();
    ensureDirectory(dir, io);
    try {
      publishOnce(file, body, io);
      return receipt(record);
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
      return stored();
    }
  } finally {
    releaseClaim(claim, io);
  }
}

/**
 * Legacy lane-bound form (record v1), kept so existing callers and records keep working;
 * it has no role policy. New callers use createHandoffProposal.
 * Create a receipt only. This function has no task, answer, terminal, or cycle authority.
 */
export function createAssignmentProposal(input, {
  projects,
  lanes,
  io = fs,
  now = () => new Date().toISOString(),
  claimDir,
} = {}) {
  const project = input?.project;
  const dir = proposalDir(project, projects, io);
  const requestId = checkedRequestId(input?.requestId);
  const lane = checkedLane(input?.lane, project, lanes);
  const thread = checkedThread(input?.thread);
  const brief = checkedText(input?.brief, MAX_BRIEF, 'invalid-brief', 'brief');
  const payload = { project, lane, thread, brief };
  return storeOnce(dir, {
    v: 1,
    type: 'assignment-proposal',
    status: 'pending-owner-review',
    requiresOwnerApproval: true,
    source: 'architect-untrusted',
    requestId,
    ...payload,
    digest: digestOf(payload),
    createdAt: now(),
  }, { projects, io, claimDir });
}

/**
 * Record one handoff from a chat to the target project's architect (record v2). Receipt only:
 * queueing the work and starting a cycle are separate, later, separately authorized steps.
 *
 * `input` is an untrusted draft and may come from a model. `origin` is filled by the request
 * handler from its own routing, never from draft or model text; it alone decides what the
 * asking chat is permitted to do.
 *
 * @param {{ project: string, requestId: string, module: string, task?: string | null,
 *   outcome: string, acceptance: string[] }} input
 * @param {{ project: string, thread: string, messageId: string, allowedProjects?: string[] }} origin
 *   Chat and message the request comes from; `allowedProjects` is the server-resolved scope of
 *   the main architect chat.
 * @param {{ projects: Record<string, { statusFile?: string }>,
 *   modules: Array<{ id: string, projectKey: string }>, io?: typeof fs, now?: () => string,
 *   findMessage?: (ref: { project: string, thread: string, messageId: string, dispatchDir: string }) => boolean,
 *   claimDir?: string }} deps
 *   `claimDir` holds short-lived request-ID claims; every process that creates proposals must
 *   use the same one. The default is a fixed folder under the OS temp directory.
 */
export function createHandoffProposal(input, origin, {
  projects,
  modules,
  io = fs,
  now = () => new Date().toISOString(),
  findMessage = storedChatMessage,
  claimDir,
} = {}) {
  const project = input?.project;
  const dir = proposalDir(project, projects, io);
  const requestId = checkedRequestId(input?.requestId);
  const from = checkedOrigin(origin, project, projects);
  const moduleId = checkedModule(input?.module, project, modules);
  const task = checkedTask(input?.task);
  const outcome = checkedText(input?.outcome, MAX_OUTCOME, 'invalid-outcome', 'outcome');
  const acceptance = checkedAcceptance(input?.acceptance);
  if (!findMessage({ ...from, dispatchDir: dispatchDirOf(from.project, projects, io) })) {
    throw fail('unknown-origin-message', 'origin.messageId');
  }
  const payload = handoffPayload({ project, module: moduleId, task, outcome, acceptance, origin: from });
  return storeOnce(dir, {
    v: 2,
    type: 'assignment-proposal',
    status: 'pending-owner-review',
    requiresOwnerApproval: true,
    source: 'architect-untrusted',
    requestId,
    ...payload,
    assignee: 'project-architect',
    digest: digestOf(payload),
    createdAt: now(),
  }, { projects, io, claimDir });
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
