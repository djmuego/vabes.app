import test from 'node:test';
import assert from 'node:assert/strict';
import { reduceAccountLinkFlow, isLinkFlowTerminal } from './account-link-flow.mjs';

test('link flow reducer transitions', () => {
  let s = reduceAccountLinkFlow({ phase: 'idle' }, { type: 'reset' });
  assert.equal(s.phase, 'idle');
  s = reduceAccountLinkFlow(s, { type: 'start_ok', userCode: 'ABCD', linkId: 'lnk', interval: 3 });
  assert.equal(s.phase, 'code_shown');
  assert.equal(s.linkId, 'lnk');
  s = reduceAccountLinkFlow(s, { type: 'poll_pending' });
  assert.equal(s.phase, 'polling');
  s = reduceAccountLinkFlow(s, { type: 'poll_approved' });
  assert.ok(isLinkFlowTerminal(s.phase));
  assert.equal(s.linkId, null);
  s = reduceAccountLinkFlow({ phase: 'idle' }, { type: 'start_ok', userCode: 'X', linkId: 'y', interval: 5 });
  s = reduceAccountLinkFlow(s, { type: 'network_error' });
  assert.equal(s.phase, 'network_error');
  s = reduceAccountLinkFlow(s, { type: 'cancel' });
  assert.equal(s.phase, 'cancelled');
});