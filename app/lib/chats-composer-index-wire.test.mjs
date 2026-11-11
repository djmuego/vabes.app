import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html'), 'utf8');

function planningInputKeyHandler() {
  const marker = /document\.addEventListener\('keydown',event=>\{\r?\n if\(event\.target\.closest\?\.\('\[data-planning-input\]'\)/;
  const match = marker.exec(html);
  assert.ok(match, 'planning input keyboard handler');
  const end = html.indexOf('\n});', match.index);
  assert.ok(end > match.index, 'keyboard handler end');
  let handler;
  vm.runInNewContext(html.slice(match.index, end + '\n});'.length), {
    document: { addEventListener(type, callback) { assert.equal(type, 'keydown'); handler = callback; } },
  });
  return handler;
}

function keyEvent(key, { shiftKey = false, isComposing = false } = {}) {
  let submitCount = 0;
  let prevented = false;
  const form = { requestSubmit() { submitCount++; } };
  const target = {
    closest(selector) {
      if (selector === '[data-planning-input]') return target;
      if (selector === '[data-planning-form]') return form;
      return null;
    },
  };
  return {
    event: { target, key, shiftKey, isComposing, preventDefault() { prevented = true; } },
    result: () => ({ submitCount, prevented }),
  };
}

test('chat composer submits on Enter and keeps Shift+Enter for a new line', () => {
  const handler = planningInputKeyHandler();
  const enter = keyEvent('Enter');
  handler(enter.event);
  assert.deepEqual(enter.result(), { submitCount: 1, prevented: true });

  const newline = keyEvent('Enter', { shiftKey: true });
  handler(newline.event);
  assert.deepEqual(newline.result(), { submitCount: 0, prevented: false });

  const composing = keyEvent('Enter', { isComposing: true });
  handler(composing.event);
  assert.deepEqual(composing.result(), { submitCount: 0, prevented: false });
});

test('chat composer retains a native submit button and planning send route', () => {
  assert.match(html, /<button type="submit" class="btn btn--send ppl-planning-send-btn/);
  assert.match(html, /document\.addEventListener\('submit',handlePlanningComposeSubmit\)/);
  assert.match(html, /submitProjectPlanningMessage\(key,composed\)/);
});
