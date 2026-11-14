import test from 'node:test';
import assert from 'node:assert/strict';
import { decideReload, IDLE_RELOAD_MS } from './page-reload-policy.mjs';

const cases = [
  [{ startedChanged: false, buildChanged: false }, 'none'],
  [{ startedChanged: true, buildChanged: false }, 'resync'],
  [{ startedChanged: false, buildChanged: true, idleMs: IDLE_RELOAD_MS }, 'reload'],
  [{ startedChanged: false, buildChanged: true, draft: true }, 'bar'],
  [{ startedChanged: false, buildChanged: true, terminalFocus: true }, 'bar'],
  [{ startedChanged: false, buildChanged: true, busy: true }, 'bar'],
  [{ startedChanged: true, buildChanged: true, idleMs: IDLE_RELOAD_MS }, 'reload'],
];

for (const [input, action] of cases) {
  test(`decideReload ${action}`, () => {
    assert.equal(decideReload(input).action, action);
  });
}