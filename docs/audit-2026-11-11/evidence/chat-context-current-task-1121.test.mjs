import assert from 'node:assert/strict';
import test from 'node:test';
import {
  runPlanningArchitectCli,
  setPlanningArchitectCliSpawnForTests,
} from '../../../app/lib/planning-architect-cli.mjs';
import {
  appendConversationPassportEvent,
  createConversationPassport,
} from '../../../app/lib/planning-conversation-passport.mjs';
import { loadPlanningPassportHandoff } from '../../../app/lib/planning-passport-handoff.mjs';
import { resolveArchitectProjectScope } from '../../../app/lib/planning-architect-scope.mjs';

test('reused scoped passport keeps the current task intact while older history is trimmed', async () => {
  const scope = { accountId: 'fixture-owner', projectKey: 'alpha', chatId: 'fixture-chat' };
  const passport = appendConversationPassportEvent(createConversationPassport(scope), {
    eventId: 'fixture-goal', kind: 'goal-set', at: 1, sourceMessageId: 'fixture-message',
    text: 'Review the synthetic dashboard',
  }, { messageRoles: new Map([['fixture-message', 'user']]), evidenceIds: new Set() });
  const reads = [];
  const store = { load(identity) {
    reads.push(identity);
    if (identity.accountId !== scope.accountId || identity.projectKey !== scope.projectKey || identity.chatId !== scope.chatId) {
      return { revision: 0, passport: null };
    }
    return { revision: 1, passport, links: [{ privatePath: 'FIXTURE_PRIVATE_EVIDENCE_PATH' }] };
  } };
  const foreign = { ...scope, projectKey: 'beta' };
  assert.equal(await loadPlanningPassportHandoff(store, foreign), null);
  const handoff = await loadPlanningPassportHandoff(store, scope);
  assert.deepEqual(reads, [foreign, scope]);
  assert.match(handoff.text, /^\| Goal: Review the synthetic dashboard \[message:fixture-message\]$/m);
  assert.doesNotMatch(handoff.text, /FIXTURE_PRIVATE_EVIDENCE_PATH|fixture-owner/);

  const current = 'CURRENT_TASK_BEGIN\n' + 'Synthetic instruction. '.repeat(800) + '\nCURRENT_TASK_END';
  const history = Array.from({ length: 6 }, (_, i) => ({
    role: 'user', text: 'OLD_ROW_' + i + ' ' + 'h'.repeat(3800),
  }));
  const calls = [];
  setPlanningArchitectCliSpawnForTests((command, args, options) => {
    calls.push({ prompt: args.at(-1), projectScope: options.env.VABES_MCP_ALLOWED_PROJECTS });
    return { status: 0, stdout: 'Synthetic reply', stderr: '' };
  });
  try {
    const result = runPlanningArchitectCli({
      channel: 'cursor', resolvedExecutable: 'fixture-agent.exe', lang: 'en',
      projectKey: scope.projectKey,
      architectScope: resolveArchitectProjectScope([scope.projectKey], [{ key: 'alpha' }, { key: 'beta' }]),
      text: current, passportContext: handoff.text, history,
    });
    assert.equal(result.ok, true);
    assert.equal(result.historyTrimmed, true);
    assert.equal(calls.length, 1);
    const [{ prompt, projectScope }] = calls;
    assert.equal(projectScope, 'alpha');
    assert.ok(prompt.includes(handoff.text));
    assert.ok(prompt.endsWith(current));
    assert.equal(prompt.split('CURRENT_TASK_BEGIN').length, 2);
    assert.doesNotMatch(prompt, /OLD_ROW_0|FIXTURE_PRIVATE_EVIDENCE_PATH|fixture-owner/);
  } finally {
    setPlanningArchitectCliSpawnForTests(null);
  }
});
