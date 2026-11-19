import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { applyPlanningOwlChatCallOrigin } from './planning-owl-chat-request.mjs';

test('applyPlanningOwlChatCallOrigin passes via voice when resolver returns a turn', () => {
  const out = applyPlanningOwlChatCallOrigin(
    { op: 'chat', project: 'vabes', thread: 'architect' },
    () => ({ id: 't1' }),
  );
  assert.equal(out.via, 'voice');
  assert.equal(out.voice, true);
});

test('applyPlanningOwlChatCallOrigin keeps explicit via and rejects mutation dropping voice', () => {
  const explicit = applyPlanningOwlChatCallOrigin({ op: 'chat', via: 'chat', voice: false }, () => ({ id: 't1' }));
  assert.equal(explicit.via, 'chat');
  assert.equal(explicit.voice, false);
});

test('embedded planning owl request adds call origin inside the generated block only', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const start = html.indexOf('<!-- VABES_PLANNING_OWL_REQUEST_START -->');
  const end = html.indexOf('<!-- VABES_PLANNING_OWL_REQUEST_END -->');
  assert.ok(start >= 0 && end > start, 'planning owl marker block');
  const block = html.slice(start, end);
  assert.match(block, /applyPlanningOwlChatCallOrigin/);
  assert.match(block, /resolvePlanningVoiceTurn/);
  const submit = html.indexOf('async function submitProjectPlanningMessage(');
  const submitEnd = html.indexOf('function parseRouteHash(', submit);
  const section = html.slice(submit, submitEnd);
  assert.doesNotMatch(section, /via:voiceTurn/);
});