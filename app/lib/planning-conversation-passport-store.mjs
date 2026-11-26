import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { createConversationPassport, appendConversationPassportEvent } from './planning-conversation-passport.mjs';

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const REVISION_FILE = /^\d{12}\.json$/;
const DIGEST = /^[a-f0-9]{64}$/;
const KNOWN_ROLES = new Set(['user', 'assistant', 'owl']);
const DECISIONS = new Set(['decision-confirmed', 'decision-revoked']);

function problem(code, revision) {
  const error = new Error(code);
  error.code = code;
  if (revision !== undefined) error.revision = revision;
  return error;
}

function hash(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function scopeOf(scope) {
  if (!scope || ![scope.accountId, scope.projectKey, scope.chatId].every(key => typeof key === 'string' && KEY.test(key))) {
    throw problem('invalid-input');
  }
  return { accountId: scope.accountId, projectKey: scope.projectKey, chatId: scope.chatId };
}

function directoryOf(rootDir, scope, create) {
  if (create) fs.mkdirSync(rootDir, { recursive: true, mode: 0o700 });
  let root;
  try { root = fs.realpathSync(rootDir); }
  catch (error) { if (error.code === 'ENOENT' && !create) return null; throw error; }

  const directory = path.join(root, hash(scope));
  if (create) {
    try { fs.mkdirSync(directory, { mode: 0o700 }); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
  let stat;
  try { stat = fs.lstatSync(directory); }
  catch (error) { if (error.code === 'ENOENT' && !create) return null; throw error; }
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw problem('corrupt-passport');
  return directory;
}

function revisionName(revision) {
  if (revision > 999_999_999_999) throw problem('invalid-input');
  return String(revision).padStart(12, '0') + '.json';
}

function loadJournal(directory, scope) {
  const passport = createConversationPassport(scope);
  const links = [];
  let previous = null;
  if (directory) {
    const names = fs.readdirSync(directory).filter(name => REVISION_FILE.test(name)).sort();
    const ids = new Set();
    for (const [index, name] of names.entries()) {
      try {
        const revision = index + 1;
        const file = path.join(directory, name);
        if (name !== revisionName(revision) || !fs.lstatSync(file).isFile()) throw problem('corrupt-passport');
        const { digest, ...entry } = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (typeof digest !== 'string' || !DIGEST.test(digest) || hash(entry) !== digest ||
            entry.v !== 1 || entry.revision !== revision || entry.previous !== previous ||
            hash(entry.scope) !== hash(scope) || !KEY.test(entry.event?.eventId || '') ||
            ids.has(entry.event.eventId) || entry.links?.eventId !== entry.event.eventId ||
            entry.links.message?.id !== entry.event.sourceMessageId || !KNOWN_ROLES.has(entry.links.message?.role) ||
            !Array.isArray(entry.links.evidence)) throw problem('corrupt-passport');
        ids.add(entry.event.eventId);
        passport.events.push(entry.event);
        links.push(entry.links);
        previous = digest;
      } catch {
        throw problem('corrupt-passport');
      }
    }
  }
  return { revision: passport.events.length, passport, links, previous };
}

function relativeEvidencePath(value) {
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f<>:"|?*]/.test(value)) throw problem('invalid-reference');
  const normalized = value.replaceAll('\\', '/');
  if (normalized.length > 300 || normalized.split('/').some(part => !part || part === '.' || part === '..' || /[. ]$/.test(part))) {
    throw problem('invalid-reference');
  }
  return normalized;
}

function evidenceLink(value, evidenceId) {
  if (!value || value.id !== evidenceId || typeof value.kind !== 'string' || !KEY.test(value.kind) ||
      (value.sha256 !== undefined && (typeof value.sha256 !== 'string' || !DIGEST.test(value.sha256))) ||
      (value.checks !== undefined && (!Array.isArray(value.checks) || value.checks.length > 30))) {
    throw problem('invalid-reference');
  }
  const checks = (value.checks || []).map(check => {
    if (typeof check?.name !== 'string' || /[\u0000-\u001f\u007f]/.test(check.name) || !['pass', 'fail'].includes(check.result)) {
      throw problem('invalid-reference');
    }
    const name = check.name.replace(/\s+/g, ' ').trim();
    if (!name || name.length > 120) throw problem('invalid-reference');
    return { name, result: check.result };
  });
  return { id: evidenceId, path: relativeEvidencePath(value.path), kind: value.kind, checks,
    ...(value.sha256 ? { sha256: value.sha256 } : {}) };
}

function referencesFor(scope, event, resolveMessage, resolveEvidence) {
  if (typeof event.sourceMessageId !== 'string' || !KEY.test(event.sourceMessageId)) throw problem('invalid-reference');
  const message = resolveMessage(scope, event.sourceMessageId);
  if (message?.id !== event.sourceMessageId || !KNOWN_ROLES.has(message.role)) throw problem('invalid-reference');
  const ids = event.kind === 'decision-confirmed' || event.kind === 'work-verified' ? event.evidenceIds ?? [] : [];
  if (!Array.isArray(ids) || ids.length > 30 || ids.some(id => typeof id !== 'string' || !KEY.test(id))) throw problem('invalid-reference');
  const evidence = ids.map(id => evidenceLink(resolveEvidence?.(scope, id), id));
  return { message, evidence };
}

function normalizeAgainst(passport, event, message, evidence) {
  try {
    return appendConversationPassportEvent(passport, event, {
      messageRoles: new Map([[message.id, message.role]]),
      evidenceIds: new Set(evidence.map(link => link.id)),
    });
  } catch {
    throw problem('invalid-input');
  }
}

function replay(journal, event) {
  const index = journal.passport.events.findIndex(saved => saved.eventId === event.eventId);
  if (index < 0) return null;
  const saved = journal.passport.events[index];
  const links = journal.links[index];
  const context = { messageRoles: new Map([[links.message.id, links.message.role]]), evidenceIds: new Set(links.evidence.map(link => link.id)) };
  try { appendConversationPassportEvent({ ...journal.passport, events: [saved] }, event, context); }
  catch { throw problem('replay-conflict', journal.revision); }
  return { revision: journal.revision, eventRevision: index + 1, duplicate: true };
}

function writeCommit(directory, entry) {
  const final = path.join(directory, revisionName(entry.revision));
  const temporary = path.join(directory, '.' + randomUUID() + '.tmp');
  let fd;
  try {
    fd = fs.openSync(temporary, 'wx', 0o600);
    fs.writeFileSync(fd, JSON.stringify({ ...entry, digest: hash(entry) }), 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    // Publish the complete record with a no-replace filesystem operation.
    fs.linkSync(temporary, final);
    if (process.platform !== 'win32') {
      const dir = fs.openSync(directory, 'r');
      try { fs.fsyncSync(dir); } finally { fs.closeSync(dir); }
    }
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
    try { fs.unlinkSync(temporary); } catch {}
  }
}

/**
 * Private per-account/project/chat journal. Resolvers must derive records from
 * the server's scoped archive and verified artifacts, never request payloads.
 */
export function createConversationPassportStore({ rootDir, resolveMessage, resolveEvidence, authorizeDecision, verifyBudget }) {
  if (typeof rootDir !== 'string' || !path.isAbsolute(rootDir) || typeof resolveMessage !== 'function') {
    throw problem('invalid-input');
  }
  return {
    load(rawScope) {
      const scope = scopeOf(rawScope);
      const { revision, passport, links } = loadJournal(directoryOf(rootDir, scope, false), scope);
      return { revision, passport, links };
    },
    append(rawScope, { expectedRevision, event } = {}) {
      const scope = scopeOf(rawScope);
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || !event ||
          typeof event.eventId !== 'string' || !KEY.test(event.eventId)) throw problem('invalid-input');

      const directory = directoryOf(rootDir, scope, true);
      const journal = loadJournal(directory, scope);
      const duplicate = replay(journal, event);
      if (duplicate) return duplicate;
      if (expectedRevision !== journal.revision) throw problem('stale-revision', journal.revision);

      const { message, evidence } = referencesFor(scope, event, resolveMessage, resolveEvidence);
      if (DECISIONS.has(event.kind) && message.role !== 'user') throw problem('confirmation-required');
      const normalized = normalizeAgainst(journal.passport, event, message, evidence).events.at(-1);
      if (DECISIONS.has(normalized.kind) && authorizeDecision?.(scope, normalized, message) !== true) {
        throw problem('confirmation-required');
      }
      if (normalized.kind === 'work-verified' && normalized.checks.some(check =>
        !evidence.find(link => link.id === check.evidenceId)?.checks.some(proof => proof.name === check.name && proof.result === check.result))) {
        throw problem('invalid-reference');
      }
      if (normalized.kind === 'budget-set' && (normalized.used !== null || normalized.limit !== null) &&
          verifyBudget?.(scope, normalized, message) !== true) throw problem('budget-unverified');

      const revision = journal.revision + 1;
      const links = { eventId: normalized.eventId, message: { id: message.id, role: message.role }, evidence };
      try {
        writeCommit(directory, { v: 1, scope, revision, previous: journal.previous, event: normalized, links });
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        const latest = loadJournal(directory, scope);
        const retried = replay(latest, event);
        if (retried) return retried;
        throw problem('stale-revision', latest.revision);
      }
      return { revision, eventRevision: revision, duplicate: false };
    },
  };
}
