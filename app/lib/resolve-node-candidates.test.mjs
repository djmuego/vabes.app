import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNodeCandidates,
  isNodeRuntimeSupported,
  NODE_REJECTED_PATH_FRAGMENT,
  NODE_CANDIDATE_ABSOLUTES,
} from './resolve-node-candidates.mjs';

test('Node 22 is rejected and Node 24 is accepted', () => {
  assert.equal(isNodeRuntimeSupported('v22.14.0'), false);
  assert.equal(isNodeRuntimeSupported('22.14.0'), false);
  assert.equal(isNodeRuntimeSupported('v24.20.0'), true);
  assert.equal(isNodeRuntimeSupported('24.11.0'), true);
});

test('candidate list never returns the Luna Node path', () => {
  const list = buildNodeCandidates('D:\\project\\vabes.app');
  assert.ok(list.every((p) => !p.includes(NODE_REJECTED_PATH_FRAGMENT)));
  assert.ok(list.some((p) => p.includes('node-v24.20.0-win-x64')));
  for (const abs of NODE_CANDIDATE_ABSOLUTES) {
    assert.ok(list.includes(abs));
  }
});