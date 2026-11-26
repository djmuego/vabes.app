import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createManagedCycleFiles, runManagedCycle } from '../../../app/managed-loop.mjs';
import {
  appendConversationPassportEvent,
  createConversationPassport,
} from '../../../app/lib/planning-conversation-passport.mjs';
import { loadPlanningPassportHandoff } from '../../../app/lib/planning-passport-handoff.mjs';

test('prepared Codex cycle sends its entire task once with only the selected project checkpoint', async t => {
  const tmp = path.resolve(os.tmpdir());
  const root = fs.mkdtempSync(path.join(tmp, 'vabes-cycle-context-'));
  t.after(() => {
    assert.equal(path.dirname(root), tmp);
    assert.ok(path.basename(root).startsWith('vabes-cycle-context-'));
    fs.rmSync(root, { recursive: true, force: true });
  });
  const scope = { accountId: 'fixture-owner', projectKey: 'alpha', chatId: 'fixture-chat' };
  const foreign = { ...scope, projectKey: 'beta' };
  const buildPassport = (identity, text) => appendConversationPassportEvent(createConversationPassport(identity), {
    eventId: 'fixture-goal', kind: 'goal-set', at: 1, sourceMessageId: 'fixture-message', text,
  }, { messageRoles: new Map([['fixture-message', 'user']]), evidenceIds: new Set() });
  const records = new Map([
    ['alpha', buildPassport(scope, 'MATCHING_CHECKPOINT')],
    ['beta', buildPassport(foreign, 'FOREIGN_CHECKPOINT')],
  ]);
  const reads = [];
  const store = { load(identity) {
    reads.push(identity);
    return { revision: 1, passport: records.get(identity.projectKey), links: [{ privatePath: 'FIXTURE_PRIVATE_PATH' }] };
  } };
  const checkpoint = await loadPlanningPassportHandoff(store, scope);
  assert.deepEqual(reads, [scope]);
  const currentTask = 'TASK_BEGIN. ' + 'Проверь синтетический интерфейс. '.repeat(35) + 'TASK_END.';
  const prepared = currentTask + ' Reference: ' + checkpoint.text.replaceAll('\n', ' ');
  const project = path.join(root, 'alpha');
  const directory = path.join(root, 'cycle');
  fs.mkdirSync(project);
  const findExecutable = () => 'synthetic-codex.exe';
  createManagedCycleFiles({ directory, projectFolder: project, provider: 'codex', role: 'coder', prompt: prepared, findExecutable });
  const stop = path.join(directory, 'STOP');
  assert.ok(fs.existsSync(stop));
  fs.appendFileSync(path.join(directory, 'queue.md'), '- [ ] UNRELATED_QUEUE_ITEM\n');
  // Only this disposable fixture is armed, and execute is replaced in every call.
  fs.unlinkSync(stop);
  const submitted = [];
  const result = await runManagedCycle({
    directory, once: true, findExecutable,
    sleep: () => assert.fail('Expected one offline iteration'),
    execute: async (exe, args, options) => {
      assert.equal(exe, 'synthetic-codex.exe');
      assert.equal(options.cwd, project);
      if (args[0] === 'login') return { code: 0, output: 'ChatGPT' };
      submitted.push(options.input);
      assert.equal(args.at(-1), '-');
      fs.writeFileSync(args[args.indexOf('--output-last-message') + 1],
        'VALIDATION: PASS offline fixture\nRESULT: REVIEW fixture handoff');
      return { code: 0, output: 'Synthetic reply' };
    },
  });
  assert.equal(result.calls, 1);
  assert.equal(submitted.length, 1);
  assert.ok(submitted[0].includes('Complete this single queued task: ' + prepared + '\n'));
  assert.equal(submitted[0].split(currentTask).length, 2);
  assert.doesNotMatch(submitted[0], /FOREIGN_CHECKPOINT|FIXTURE_PRIVATE_PATH|fixture-owner|UNRELATED_QUEUE_ITEM/);
  assert.match(fs.readFileSync(path.join(directory, 'queue.md'), 'utf8'), /^- \[ \] UNRELATED_QUEUE_ITEM$/m);
  assert.deepEqual(fs.readdirSync(project), []);
});
