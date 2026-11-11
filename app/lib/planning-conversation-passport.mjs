// A provider-independent checkpoint. The full chat remains in its existing archive.
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const PATH = /^(?!\/)[\p{L}\p{M}\p{N}_./ -]{1,240}$/u;
const TEXT_KINDS = new Set(['goal-set', 'scope-set', 'next-step-set', 'blocker-set']);
const KINDS = new Set([...TEXT_KINDS, 'blocker-cleared', 'decision-confirmed', 'decision-revoked', 'work-verified', 'files-set', 'budget-set']);

function id(value, name) {
  if (typeof value !== 'string' || !ID.test(value)) throw new TypeError(`Invalid ${name}`);
  return value;
}

function line(value, name, max = 1200) {
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/.test(value)) throw new TypeError(`Invalid ${name}`);
  const result = value.replace(/\s+/g, ' ').trim();
  if (!result || result.length > max) throw new TypeError(`Invalid ${name}`);
  return result;
}

function knownMessage(ref, context) {
  const sourceMessageId = id(ref, 'source message ID');
  const role = context?.messageRoles instanceof Map
    ? context.messageRoles.get(sourceMessageId)
    : context?.messageRoles?.[sourceMessageId];
  if (!['user', 'assistant', 'owl'].includes(role)) throw new TypeError('Source message is not in the known chat');
  return { sourceMessageId, role };
}

function knownEvidence(values, context, required = false) {
  if (!Array.isArray(values) || (required && !values.length) || values.length > 30) throw new TypeError('Invalid evidence IDs');
  const known = context?.evidenceIds instanceof Set ? context.evidenceIds : new Set(context?.evidenceIds || []);
  const out = values.map(value => id(value, 'evidence ID'));
  if (new Set(out).size !== out.length || out.some(value => !known.has(value))) throw new TypeError('Unknown or duplicate evidence ID');
  return out;
}

function normalizeEvent(raw, context) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new TypeError('Invalid passport event');
  const eventId = id(raw.eventId, 'event ID');
  const kind = raw.kind;
  if (!KINDS.has(kind)) throw new TypeError('Invalid passport event kind');
  const at = raw.at;
  if (!Number.isSafeInteger(at) || at <= 0) throw new TypeError('Invalid event time');
  const { sourceMessageId, role } = knownMessage(raw.sourceMessageId, context);
  const base = { eventId, kind, at, sourceMessageId };
  if (TEXT_KINDS.has(kind)) return { ...base, text: line(raw.text, 'event text') };
  if (kind === 'blocker-cleared') return base;
  if (kind === 'decision-confirmed') {
    if (role !== 'user') throw new TypeError('Only an owner message can confirm a decision');
    return { ...base, decisionId: id(raw.decisionId, 'decision ID'), text: line(raw.text, 'decision'), evidenceIds: knownEvidence(raw.evidenceIds || [], context) };
  }
  if (kind === 'decision-revoked') {
    if (role !== 'user') throw new TypeError('Only an owner message can revoke a decision');
    return { ...base, decisionId: id(raw.decisionId, 'decision ID') };
  }
  if (kind === 'work-verified') {
    const evidenceIds = knownEvidence(raw.evidenceIds, context, true);
    if (!Array.isArray(raw.checks) || !raw.checks.length || raw.checks.length > 30) throw new TypeError('Verified work needs checks');
    const checks = raw.checks.map(check => ({ name: line(check?.name, 'check name', 120), result: check?.result, evidenceId: id(check?.evidenceId, 'check evidence ID') }));
    if (checks.some(check => check.result !== 'pass' || !evidenceIds.includes(check.evidenceId))) throw new TypeError('Verified work needs passed, linked checks');
    return { ...base, workId: id(raw.workId, 'work ID'), text: line(raw.text, 'work result'), evidenceIds, checks };
  }
  if (kind === 'files-set') {
    if (!Array.isArray(raw.files) || raw.files.length > 100) throw new TypeError('Invalid file ownership');
    const files = raw.files.map(file => {
      const filePath = typeof file?.path === 'string' ? file.path.replaceAll('\\', '/') : '';
      if (!PATH.test(filePath) || filePath.split('/').some(part => !part || part === '.' || part === '..' || /[. ]$/.test(part))) throw new TypeError('Invalid project-relative file path');
      return { path: filePath, owner: id(file.owner, 'file owner') };
    });
    if (new Set(files.map(file => file.path.toLowerCase())).size !== files.length) throw new TypeError('Duplicate file ownership');
    return { ...base, files };
  }
  const unit = line(raw.unit, 'budget unit', 24);
  const limit = raw.limit === null ? null : raw.limit;
  const used = raw.used === null ? null : raw.used;
  if ((limit !== null && (!Number.isFinite(limit) || limit < 0)) || (used !== null && (!Number.isFinite(used) || used < 0))) throw new TypeError('Invalid budget');
  return { ...base, unit, limit, used };
}

export function createConversationPassport({ projectKey, chatId }) {
  return { v: 1, projectKey: id(projectKey, 'project key'), chatId: id(chatId, 'chat ID'), events: [] };
}

export function appendConversationPassportEvent(passport, event, context) {
  if (passport?.v !== 1 || !ID.test(passport.projectKey || '') || !ID.test(passport.chatId || '') || !Array.isArray(passport.events)) throw new TypeError('Invalid passport');
  const normalized = normalizeEvent(event, context);
  const prior = passport.events.find(row => row.eventId === normalized.eventId);
  if (prior) {
    if (JSON.stringify(prior) !== JSON.stringify(normalized)) throw new TypeError('Conflicting passport event replay');
    return passport;
  }
  if (normalized.kind === 'decision-revoked' && !passport.events.some(row => row.kind === 'decision-confirmed' && row.decisionId === normalized.decisionId)) throw new TypeError('Unknown decision');
  return { ...passport, events: [...passport.events, normalized] };
}

export function projectConversationPassport(passport) {
  if (passport?.v !== 1 || !Array.isArray(passport.events)) throw new TypeError('Invalid passport');
  const state = { projectKey: passport.projectKey, chatId: passport.chatId, goal: null, scope: null, decisions: [], completed: [], files: [], filesSource: null, nextStep: null, blocker: null, budget: null };
  const decisions = new Map();
  const completed = new Map();
  for (const row of passport.events) {
    if (row.kind === 'goal-set') state.goal = row;
    else if (row.kind === 'scope-set') state.scope = row;
    else if (row.kind === 'next-step-set') state.nextStep = row;
    else if (row.kind === 'blocker-set') state.blocker = row;
    else if (row.kind === 'blocker-cleared') state.blocker = null;
    else if (row.kind === 'budget-set') state.budget = row;
    else if (row.kind === 'files-set') { state.files = row.files; state.filesSource = row.sourceMessageId; }
    else if (row.kind === 'decision-confirmed') { decisions.delete(row.decisionId); decisions.set(row.decisionId, row); }
    else if (row.kind === 'decision-revoked') decisions.delete(row.decisionId);
    else if (row.kind === 'work-verified') { completed.delete(row.workId); completed.set(row.workId, row); }
  }
  state.decisions = [...decisions.values()];
  state.completed = [...completed.values()];
  return state;
}

export function renderConversationPassportContext(passport, { maxChars = 12000 } = {}) {
  if (!Number.isSafeInteger(maxChars) || maxChars < 300) throw new TypeError('Invalid context limit');
  const state = projectConversationPassport(passport);
  const header = 'Passport v1 · full chat archived separately';
  const omitted = { goal: 0, scope: 0, next: 0, blocker: 0, budget: 0, decisions: 0, completed: 0, files: 0 };
  const entries = [];
  const add = (key, text) => entries.push({ key, text });
  for (const [label, row, bucket] of [['Goal', state.goal, 'goal'], ['Scope', state.scope, 'scope'], ['Next', state.nextStep, 'next'], ['Blocker', state.blocker, 'blocker']]) {
    if (row) add(bucket, `${label}: ${row.text} [message:${row.sourceMessageId}]`);
  }
  add('budget', state.budget
    ? `Budget: ${state.budget.used ?? 'unknown'} / ${state.budget.limit ?? 'unknown'} ${state.budget.unit} [message:${state.budget.sourceMessageId}]`
    : 'Budget: unknown');
  for (const row of state.decisions.toReversed()) {
    add('decisions', `Decision ${row.decisionId}: ${row.text} [message:${row.sourceMessageId}${row.evidenceIds.length ? `; evidence:${row.evidenceIds.join(',')}` : ''}]`);
  }
  for (const row of state.completed.toReversed()) {
    add('completed', `Verified ${row.workId}: ${row.text}; checks:${row.checks.map(check => `${check.name}=PASS@${check.evidenceId}`).join(',')} [message:${row.sourceMessageId}]`);
  }
  for (const row of state.files) add('files', `File ${row.path} owner:${row.owner} [message:${state.filesSource}]`);

  const total = entries.reduce((length, { text }) => length + 1 + text.length, header.length);
  if (total <= maxChars) return { text: [header, ...entries.map(row => row.text)].join('\n'), omitted, complete: true };

  const notice = counts => 'Omitted from prompt; retained in passport: ' +
    Object.entries(counts).filter(([, count]) => count).map(([key, count]) => `${key}=${count}`).join(', ');
  const maximumCounts = { ...omitted };
  for (const { key } of entries) maximumCounts[key]++;
  const budget = maxChars - 1 - notice(maximumCounts).length;
  const lines = [header];
  let length = header.length;
  for (const { key, text } of entries) {
    if (length + 1 + text.length > budget) omitted[key]++;
    else { lines.push(text); length += 1 + text.length; }
  }
  lines.push(notice(omitted));
  return { text: lines.join('\n'), omitted, complete: false };
}
