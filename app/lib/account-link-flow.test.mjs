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

test('link flow denied, expired and device_limit clear ids', () => {
  let s = reduceAccountLinkFlow(
    { phase: 'polling', userCode: 'ABCD', linkId: 'lnk-1' },
    { type: 'poll_denied', code: 'user_denied' },
  );
  assert.equal(s.phase, 'denied');
  assert.equal(s.errorCode, 'user_denied');
  assert.equal(s.linkId, null);
  assert.equal(s.userCode, null);

  s = reduceAccountLinkFlow(
    { phase: 'polling', userCode: 'WXYZ', linkId: 'lnk-2' },
    { type: 'poll_expired' },
  );
  assert.equal(s.phase, 'expired');
  assert.equal(s.errorCode, 'expired');
  assert.equal(s.linkId, null);
  assert.equal(s.userCode, null);

  s = reduceAccountLinkFlow(
    { phase: 'polling', userCode: 'EFGH', linkId: 'lnk-3' },
    { type: 'poll_device_limit', manageUri: 'https://cabinet.test/devices' },
  );
  assert.equal(s.phase, 'denied');
  assert.equal(s.errorCode, 'device_limit');
  assert.equal(s.manageUri, 'https://cabinet.test/devices');
  assert.equal(s.linkId, null);
  assert.equal(s.userCode, null);
});