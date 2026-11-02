import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CYBER_VABES_IDLE_ACTIONS,
  CYBER_VABES_OWNER_RETURN_ACTION,
  CYBER_VABES_SIGNAL_ACTIONS,
  resolveCyberVabesAction,
} from './cyber-vabes-event-action.mjs';

test('BOARD fixtures map to puppet signal actions', () => {
  assert.equal(
    resolveCyberVabesAction({ line: '- 2026-11-01 CLAIM K W91 files: app/lib/x.mjs' }).action,
    'sigTask',
  );
  assert.equal(
    resolveCyberVabesAction({ line: 'READY FOR REVIEW cursor/W107 fc4e287 reviewer: Codex' }).action,
    'sigCode',
  );
  assert.equal(
    resolveCyberVabesAction({ line: 'ARCHITECT DECISION UI-COLLAPSE: GO for source' }).action,
    'sigGo',
  );
  assert.equal(
    resolveCyberVabesAction({ line: 'REVIEW ANSWER P0: NO-GO for stale SHA' }).action,
    'sigNoGo',
  );
  assert.equal(
    resolveCyberVabesAction({ line: 'ARCHITECT ANSWER W91: continue integration' }).action,
    'sigDecision',
  );
  assert.equal(
    resolveCyberVabesAction({ line: 'npm test 406/406 passed' }).action,
    'sigTestPass',
  );
  assert.equal(
    resolveCyberVabesAction({ line: '✖ index.html embed failed' }).action,
    'sigTestFail',
  );
  assert.equal(
    resolveCyberVabesAction({ line: 'owner-quota-3pct hard stop' }).action,
    'sigLimit',
  );
  assert.equal(
    resolveCyberVabesAction({ line: 'external heartbeat id vabes active' }).action,
    'sigHeartbeat',
  );
  assert.equal(
    resolveCyberVabesAction({
      line:
        '- 2026-11-02T04:23:15+07:00 READY FOR REVIEW cursor/W107-CYBER-EVENT-WIRE 9dd6912 reviewer: Codex -- anchored BOARD record',
    }).action,
    'sigCode',
  );
  assert.equal(
    resolveCyberVabesAction({
      line: '- 2026-11-02T04:06:30+0700 DONE K W107-HOME-CYBER-FIX cursor/W107-HOME-CYBER-FIX dc1fb43 -- claim released.',
    }).action,
    'sigCode',
  );
});

test('RESULT delivery records map to sigCode with result-line reason', () => {
  const plain = resolveCyberVabesAction({
    line: 'RESULT: IMPLEMENT W107-CYBER-EVENT-WIRE cursor/W107 abc1234',
  });
  assert.equal(plain.action, 'sigCode');
  assert.equal(plain.reason, 'result-line');

  const stamped = resolveCyberVabesAction({
    line:
      '- 2026-11-02T04:32:00+07:00 RESULT: FIX W107-CYBER-EVENT-WIRE cursor/W107 def5678',
  });
  assert.equal(stamped.action, 'sigCode');
  assert.equal(stamped.reason, 'result-line');
});

test('prose mentioning RESULT must not map to sigCode', () => {
  const architect = resolveCyberVabesAction({
    line:
      '- 2026-11-02T04:29:15+07:00 ARCHITECT DECISION W107-CYBER-EVENT-WIRE: NO-GO; lane must end with RESULT: IMPLEMENT only when delivered.',
  });
  assert.notEqual(architect.action, 'sigCode');
  assert.equal(architect.action, 'sigNoGo');
});

test('prose mentioning commit must not map to sigCode', () => {
  const prose = resolveCyberVabesAction({
    line: 'K: commit marker is broad and must stay unmapped',
  });
  assert.equal(prose.action, null);
  assert.equal(prose.reason, 'unmapped');

  const architect = resolveCyberVabesAction({
    line:
      '- 2026-11-01T17:15:27+07:00 ARCHITECT DECISION W107-PREVIEW-SHELL-GUARD: SCOPED GO; this commit does not modify preview HTML.',
  });
  assert.notEqual(architect.action, 'sigCode');
  assert.equal(architect.action, 'sigGo');
});

test('RELEASE CLAIM and review verdicts with commit SHA', () => {
  const release = resolveCyberVabesAction({
    line: '- 2026-11-01T15:09:07.9084553+07:00 RELEASE CLAIM K W91-LIVE-VOLUME (slice complete; awaiting Codex review)',
  });
  assert.equal(release.action, null);
  assert.equal(release.reason, 'release-claim');

  assert.equal(
    resolveCyberVabesAction({
      line: '- 2026-11-02T04:04:40+07:00 REVIEW C W107-CYBER-EVENT-MAP be1ebd850e3703bcf136fa722a3656e6067e64f0 NO-GO: RELEASE CLAIM maps as sigTask',
    }).action,
    'sigNoGo',
  );
  assert.equal(
    resolveCyberVabesAction({
      line: '- 2026-11-02T04:09:43+07:00 ARCHITECT DECISION W103-DISPLAY-WING-MOTION-ROOT-INTEG: SCOPED GO at verified READY SHA bd0813e9775472d9944568a8584ae6be9b858e42',
    }).action,
    'sigGo',
  );
});

test('quiet mode and owner return paths', () => {
  assert.deepEqual(resolveCyberVabesAction({ line: 'CLAIM K', quietMode: true }), {
    action: null,
    reason: 'quiet-mode',
  });
  assert.equal(
    resolveCyberVabesAction({ ownerReturned: true }).action,
    CYBER_VABES_OWNER_RETURN_ACTION,
  );
});

test('idle picker uses injected rng', () => {
  const mid = resolveCyberVabesAction({ idleTick: true, rng: () => 0.5 });
  assert.ok(CYBER_VABES_IDLE_ACTIONS.includes(mid.action));
  assert.equal(mid.reason, 'idle-random');
});

test('deliberate mutation: claim must not map to sigCode', () => {
  const broken = resolveCyberVabesAction({ line: 'CLAIM K W107 files: x' });
  assert.notEqual(broken.action, 'sigCode');
  assert.equal(broken.action, 'sigTask');
});

test('deliberate mutation: RELEASE CLAIM must not map to sigTask', () => {
  const release = resolveCyberVabesAction({
    line: 'RELEASE CLAIM K W107-CYBER-EVENT-MAP (slice complete)',
  });
  assert.notEqual(release.action, 'sigTask');
  assert.equal(release.reason, 'release-claim');
});

test('deliberate mutation: prose commit word must not map to sigCode', () => {
  const broken = resolveCyberVabesAction({ line: 'notes about git commit hygiene' });
  assert.notEqual(broken.action, 'sigCode');
  assert.equal(broken.reason, 'unmapped');
});

test('deliberate mutation: broken RESULT anchor must not classify delivery', () => {
  const brokenRe = /^(?:READY FOR REVIEW|DONE K|RESULT:)\b/i;
  const line = 'RESULT: IMPLEMENT W107 sample';
  assert.equal(brokenRe.test(line), false);
});

test('all signal actions are known puppet exports', () => {
  for (const name of CYBER_VABES_SIGNAL_ACTIONS) {
    assert.match(name, /^sig[A-Z]/);
  }
});
