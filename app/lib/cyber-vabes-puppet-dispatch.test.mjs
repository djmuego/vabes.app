import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCyberVabesBoardLine } from './cyber-vabes-puppet-dispatch.mjs';

test('applyCyberVabesBoardLine plays mapped action when idle', () => {
  const plays = [];
  const puppet = {
    play(name) {
      plays.push(name);
    },
    isBusy: () => false,
  };
  const out = applyCyberVabesBoardLine(puppet, { line: 'CLAIM K W107 files: x.mjs' });
  assert.equal(out.played, true);
  assert.equal(out.action, 'sigTask');
  assert.deepEqual(plays, ['sigTask']);
});

test('applyCyberVabesBoardLine skips when busy or quiet', () => {
  const puppet = { play() {}, isBusy: () => true };
  assert.equal(
    applyCyberVabesBoardLine(puppet, { line: 'CLAIM K' }).reason,
    'busy',
  );
  assert.equal(
    applyCyberVabesBoardLine({ play() {} }, { line: 'CLAIM K', quietMode: true }).played,
    false,
  );
});

test('deliberate mutation: busy guard must not play', () => {
  let played = 0;
  const broken = {
    play() {
      played++;
    },
    isBusy: () => true,
  };
  applyCyberVabesBoardLine(broken, { line: 'READY FOR REVIEW cursor/x sha' });
  assert.equal(played, 0);
});

test('wire path: RELEASE CLAIM does not play puppet action', () => {
  const plays = [];
  const out = applyCyberVabesBoardLine(
    { play: (n) => plays.push(n), isBusy: () => false },
    { line: '- 2026-11-02 RELEASE CLAIM K W107-CYBER-EVENT-WIRE (done)' },
  );
  assert.equal(out.played, false);
  assert.equal(out.reason, 'release-claim');
  assert.deepEqual(plays, []);
});

test('wire path: NO-GO review with commit SHA plays sigNoGo not sigCode', () => {
  const plays = [];
  const out = applyCyberVabesBoardLine(
    { play: (n) => plays.push(n), isBusy: () => false },
    {
      line:
        '- 2026-11-02T04:04:40+07:00 REVIEW C W107-CYBER-EVENT-MAP be1ebd850e3703bcf136fa722a3656e6067e64f0 NO-GO: RELEASE CLAIM maps as sigTask',
    },
  );
  assert.equal(out.played, true);
  assert.equal(out.action, 'sigNoGo');
  assert.deepEqual(plays, ['sigNoGo']);
});
