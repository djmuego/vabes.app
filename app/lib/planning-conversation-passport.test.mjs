import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createConversationPassport,
  appendConversationPassportEvent,
  projectConversationPassport,
  renderConversationPassportContext,
} from './planning-conversation-passport.mjs';

const context = {
  messageRoles: { 'owner-1': 'user', 'owner-2': 'user', 'agent-1': 'assistant' },
  evidenceIds: new Set(['test-1', 'release-1']),
};
const initial = () => createConversationPassport({ projectKey: 'vabes', chatId: 'architect-1' });
const record = (passport, event) => appendConversationPassportEvent(passport, { at: 1, ...event }, context);

test('passport projects sourced goal, owner decisions, verified work, ownership and budget', () => {
  let passport = initial();
  passport = record(passport, { eventId: 'goal-1', kind: 'goal-set', sourceMessageId: 'owner-1', text: 'Deliver one bounded module' });
  passport = record(passport, { eventId: 'scope-1', kind: 'scope-set', sourceMessageId: 'owner-1', text: 'Local Vabes only' });
  passport = record(passport, { eventId: 'decision-1', kind: 'decision-confirmed', sourceMessageId: 'owner-2', decisionId: 'release-gate', text: 'Owner accepts manual release', evidenceIds: ['release-1'] });
  passport = record(passport, { eventId: 'work-1', kind: 'work-verified', sourceMessageId: 'agent-1', workId: 'module-1', text: 'Bounded slice passed', evidenceIds: ['test-1'], checks: [{ name: 'Focused suite', result: 'pass', evidenceId: 'test-1' }] });
  passport = record(passport, { eventId: 'files-1', kind: 'files-set', sourceMessageId: 'agent-1', files: [{ path: 'app/lib/module.mjs', owner: 'agent-1' }] });
  passport = record(passport, { eventId: 'next-1', kind: 'next-step-set', sourceMessageId: 'agent-1', text: 'Review next module' });
  passport = record(passport, { eventId: 'budget-1', kind: 'budget-set', sourceMessageId: 'owner-1', unit: 'tokens', limit: null, used: null });
  const state = projectConversationPassport(passport);
  assert.equal(state.goal.text, 'Deliver one bounded module');
  assert.equal(state.scope.text, 'Local Vabes only');
  assert.equal(state.decisions[0].sourceMessageId, 'owner-2');
  assert.deepEqual(state.completed[0].evidenceIds, ['test-1']);
  assert.deepEqual(state.files, [{ path: 'app/lib/module.mjs', owner: 'agent-1' }]);
  assert.equal(state.budget.limit, null);
  const prompt = renderConversationPassportContext(passport);
  assert.equal(prompt.complete, true);
  assert.match(prompt.text, /Decision release-gate:.*message:owner-2; evidence:release-1/);
  assert.match(prompt.text, /Focused suite=PASS@test-1/);
  assert.match(prompt.text, /Budget: unknown \/ unknown tokens/);
  assert.equal(passport.events.length, 7);
});

test('owner decisions and verified work require known messages and evidence', () => {
  const passport = initial();
  assert.throws(() => record(passport, { eventId: 'd1', kind: 'decision-confirmed', sourceMessageId: 'agent-1', decisionId: 'go', text: 'GO' }), /owner message/);
  assert.throws(() => record(passport, { eventId: 'd2', kind: 'decision-confirmed', sourceMessageId: 'missing', decisionId: 'go', text: 'GO' }), /known chat/);
  assert.throws(() => record(passport, { eventId: 'w1', kind: 'work-verified', sourceMessageId: 'agent-1', workId: 'slice-1', text: 'Done', evidenceIds: ['missing'], checks: [{ name: 'test', result: 'pass', evidenceId: 'missing' }] }), /Unknown or duplicate evidence/);
  assert.throws(() => record(passport, { eventId: 'w2', kind: 'work-verified', sourceMessageId: 'agent-1', workId: 'slice-1', text: 'Done', evidenceIds: ['test-1'], checks: [{ name: 'test', result: 'fail', evidenceId: 'test-1' }] }), /passed, linked checks/);
});

test('replay is idempotent, conflicting replay fails, and owner revocation removes a decision', () => {
  const first = { eventId: 'd1', kind: 'decision-confirmed', sourceMessageId: 'owner-1', decisionId: 'go', text: 'GO', evidenceIds: [] };
  const passport = record(initial(), first);
  assert.equal(record(passport, first), passport);
  assert.throws(() => record(passport, { ...first, text: 'NO-GO' }), /Conflicting/);
  assert.throws(() => record(initial(), { eventId: 'r1', kind: 'decision-revoked', sourceMessageId: 'owner-2', decisionId: 'go' }), /Unknown decision/);
  const revoked = record(passport, { eventId: 'r1', kind: 'decision-revoked', sourceMessageId: 'owner-2', decisionId: 'go' });
  assert.equal(projectConversationPassport(revoked).decisions.length, 0);
  assert.equal(revoked.events.length, 2);
});

test('bounded prompt reports omissions while the append-only ledger retains all events', () => {
  let passport = initial();
  passport = record(passport, { eventId: 'goal', kind: 'goal-set', sourceMessageId: 'owner-1', text: 'Ship' });
  for (let index = 0; index < 12; index++) {
    passport = record(passport, { eventId: `decision-${index}`, kind: 'decision-confirmed', sourceMessageId: 'owner-1', decisionId: `d-${index}`, text: `Decision ${index} ${'x'.repeat(70)}`, evidenceIds: [] });
  }
  const result = renderConversationPassportContext(passport, { maxChars: 350 });
  assert.equal(result.complete, false);
  assert.ok(result.omitted.decisions > 0);
  assert.match(result.text, /Omitted from prompt/);
  assert.equal(passport.events.length, 13);
});

test('file ownership accepts only unique project-relative paths', () => {
  const source = { eventId: 'files', kind: 'files-set', sourceMessageId: 'agent-1' };
  assert.throws(() => record(initial(), { ...source, files: [{ path: '../secret.txt', owner: 'agent-1' }] }), /project-relative/);
  assert.throws(() => record(initial(), { ...source, files: [{ path: 'D:\\secret.txt', owner: 'agent-1' }] }), /project-relative/);
  assert.throws(() => record(initial(), { ...source, files: [{ path: 'app/x.mjs', owner: 'agent-1' }, { path: 'APP/X.MJS', owner: 'agent-2' }] }), /Duplicate file/);
});
