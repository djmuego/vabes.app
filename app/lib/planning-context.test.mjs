import test from 'node:test';
import assert from 'node:assert/strict';
import { planningContextBreakdown, planningContextRows, renderPlanningContextHTML, summarizePlanningContext } from './planning-context.mjs';

test('the context separates conversation, code, attached files and the current draft', () => {
  const rows = [
    { role: 'user', text: 'Visible title', payload: 'Question\n\n--- <data>.txt ---\nFile content', attachName: '<data>.txt' },
    { role: 'assistant', text: 'Reply\n```js\nconsole.log(1)\n```' },
  ];
  const stats = planningContextBreakdown(rows, { role: 'user', text: 'Current draft' }, 'codex');
  assert.deepEqual(stats.groups.map(row => row.id), ['conversation', 'code', 'files', 'draft']);
  assert.equal(stats.used, stats.groups.reduce((sum, group) => sum + group.tokens, 0));
  assert.equal(stats.files[0].tokens, stats.groups.find(group => group.id === 'files').tokens);
  const html = renderPlanningContextHTML(s => s.replaceAll('<', '&lt;').replaceAll('>', '&gt;'), 'ru', stats);
  assert.match(html, /&lt;data&gt;\.txt/);
  assert.doesNotMatch(html, /File content/);
  assert.doesNotMatch(html, /<data>/);
});

test('the session summary enters the outgoing history once and old file payloads stay out', () => {
  const messages = Array.from({ length: 10 }, (_, i) => ({
    id: 'm' + i, role: 'user', text: 'message ' + i, payload: 'private file contents ' + i,
  }));
  const compact = summarizePlanningContext(messages, null);
  assert.equal(compact.through, 'm3');
  assert.doesNotMatch(compact.summary, /private file contents/);
  const rows = planningContextRows(messages, 12, compact);
  assert.equal(rows[0].contextSummary, true);
  assert.deepEqual(rows.slice(1).map(row => row.id), ['m4', 'm5', 'm6', 'm7', 'm8', 'm9']);
  const clipped = planningContextRows([{ id: 'big', role: 'user', text: 't'.repeat(9000) }], 12, null);
  assert.equal(clipped[0].text.length, 4000);
  assert.equal(summarizePlanningContext(messages, compact), null);
});
