import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateModuleAssignmentEligibility } from './module-assignment-eligibility.mjs';

const base = () => ({
  projectKey: 'vabes',
  projectRoot: 'D:\\project\\vabes.app',
  moduleId: 'chat',
  scopeRevision: 'rev-3',
  sliceIds: ['CHAT-2'],
  modules: [
    { id: 'chat', projectKey: 'vabes' },
    { id: 'core', projectKey: 'vabes' },
  ],
  slices: [
    { id: 'CORE-1', projectKey: 'vabes', primaryModuleId: 'core', state: 'accepted', permittedFiles: ['app/lib/core.mjs'] },
    { id: 'CHAT-2', projectKey: 'vabes', primaryModuleId: 'chat', state: 'ready', dependencies: [{ id: 'CORE-1', requiredState: 'done' }], permittedFiles: ['app/lib/chat.mjs'], acceptanceChecks: ['message survives reconnect'] },
  ],
  cycleId: 'cycle-2',
  cycles: [{ id: 'cycle-2', projectKey: 'vabes', available: true, power: 'on' }],
  activeAssignments: [],
});

const codes = (result) => result.reasons.map((reason) => reason.code);

test('ready module can depend on accepted work in another module without claiming its files', () => {
  const result = evaluateModuleAssignmentEligibility(base());
  assert.equal(result.eligible, true);
  assert.deepEqual(result.permittedFiles, ['app\\lib\\chat.mjs']);
  assert.deepEqual(result.sliceIds, ['CHAT-2']);
});

test('dangling, cyclic and unaccepted dependencies fail closed', () => {
  const dangling = base();
  dangling.slices[1].dependencies = [{ id: 'MISSING', requiredState: 'done' }];
  assert.ok(codes(evaluateModuleAssignmentEligibility(dangling)).includes('dangling-dependency'));

  const cyclic = base();
  cyclic.slices[0].dependencies = [{ id: 'CHAT-2', requiredState: 'ready' }];
  assert.ok(codes(evaluateModuleAssignmentEligibility(cyclic)).includes('dependency-cycle'));

  const premature = base();
  premature.slices[0].state = 'ready';
  assert.ok(codes(evaluateModuleAssignmentEligibility(premature)).includes('dependency-not-ready'));
});

test('busy executor and active file ownership block, released assignment does not', () => {
  const input = base();
  input.activeAssignments = [{ id: 'other', projectKey: 'vabes', cycleId: 'cycle-2', state: 'paused', permittedFiles: ['APP\\LIB\\chat.mjs'] }];
  let result = evaluateModuleAssignmentEligibility(input);
  assert.ok(codes(result).includes('executor-already-assigned'));
  assert.ok(codes(result).includes('file-ownership-conflict'));

  input.activeAssignments[0].state = 'released';
  result = evaluateModuleAssignmentEligibility(input);
  assert.equal(result.eligible, true);

  input.cycles[0].hold = true;
  assert.ok(codes(evaluateModuleAssignmentEligibility(input)).includes('executor-unavailable'));
});

test('scope and ownership must be explicit and project-local', () => {
  const input = base();
  input.scopeRevision = '';
  input.slices[1].primaryModuleId = 'core';
  input.slices[1].permittedFiles = ['..\\secret.txt', 'app/**/*.mjs'];
  input.cycleId = 'unknown';
  const found = codes(evaluateModuleAssignmentEligibility(input));
  for (const code of ['missing-scope-revision', 'slice-module-mismatch', 'invalid-permitted-file', 'unknown-executor-cycle']) {
    assert.ok(found.includes(code), code);
  }
});

test('assignment requires a ready slice with observable acceptance checks', () => {
  const input = base();
  input.slices[1].state = 'planned';
  input.slices[1].acceptanceChecks = [];
  const found = codes(evaluateModuleAssignmentEligibility(input));
  assert.ok(found.includes('slice-not-ready'));
  assert.ok(found.includes('missing-acceptance-checks'));
});

test('duplicate catalog IDs and ambiguous selected slices cannot be scheduled', () => {
  const input = base();
  input.sliceIds = ['CHAT-2', 'CHAT-2'];
  input.slices.push({ ...input.slices[1] });
  const found = codes(evaluateModuleAssignmentEligibility(input));
  assert.ok(found.includes('duplicate-or-empty-slice'));
  assert.ok(found.includes('duplicate-catalog-slice'));
});
