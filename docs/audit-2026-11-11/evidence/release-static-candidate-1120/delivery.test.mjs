import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { serveDashboardBrowserModule as current } from '../../../../app/lib/dashboard-browser-modules.mjs';
import { inspectReleaseAssetRoutes, runtimeAssets } from '../release-asset-routes-1120/probe.mjs';
import { serveDashboardBrowserModule as candidate } from './dashboard-browser-modules.candidate.mjs';

const staging = new URL('../../../../.worktrees/codex-project-interior-1119/.tmp/project-composition-1120/release-preflight/', import.meta.url);
const appDir = fileURLToPath(new URL('../../../../app/', import.meta.url));
const stagedAssets = fileURLToPath(new URL('assets/', staging));
const manifestBytes = readFileSync(new URL('assets.json', staging));
const manifest = JSON.parse(manifestBytes);

function dispatch(handler, dir, url, method = 'GET') {
  const result = {};
  const handled = handler({ url, method }, {
    writeHead(status, headers) { Object.assign(result, { status, headers }); },
    end(body) { result.body = body; },
  }, dir);
  return { handled, ...result };
}

test('the pinned stage serves both voice modules and all three cue WAVs at their exact URLs', async () => {
  assert.equal(createHash('sha256').update(manifestBytes).digest('hex'),
    'e3773f5511a588b9a48cc39ff60cebca922ff0901ec9f68d1f6ae6a488081e5a');
  const result = await inspectReleaseAssetRoutes(manifest, {
    fetchImpl: async url => {
      const { handled, status, headers, body } = dispatch(candidate, stagedAssets, new URL(url).pathname);
      assert.equal(handled, true);
      return new Response(body, { status, headers });
    },
  });
  assert.deepEqual(result.results.map(row => row.state), runtimeAssets.map(() => 'match'));
  assert.equal(result.state, 'ready');
});

test('the current dashboard browser module behavior stays byte and header compatible', () => {
  const paths = [
    '/settings-connections-runtime.mjs',
    '/lib/planning-compose-options.mjs',
    '/lib/library-professions-stub-ui.mjs',
    '/lib/library-professions-stub-envelope.mjs',
    '/lib/knowledge-catalog-phase01.mjs',
  ];
  for (const url of paths) {
    assert.deepEqual(dispatch(candidate, appDir, url), dispatch(current, appDir, url));
    assert.deepEqual(dispatch(candidate, appDir, url + '?cache=1'), dispatch(current, appDir, url + '?cache=1'));
  }
});

test('unlisted routes are passed through, requests other than GET and missing assets fail', () => {
  assert.equal(dispatch(candidate, stagedAssets, '/brand/agents/chat-sounds-1119/other.wav').handled, false);
  assert.equal(dispatch(candidate, stagedAssets, '/voice-cpu-pilot/other.mjs').handled, false);
  assert.equal(dispatch(candidate, stagedAssets, runtimeAssets[0], 'POST').status, 405);
  const emptyRoot = fileURLToPath(new URL('absent-runtime-directory/', staging));
  assert.equal(dispatch(candidate, emptyRoot, runtimeAssets[0]).status, 404);
  assert.equal(dispatch(candidate, stagedAssets, runtimeAssets[2] + '?v=1').status, 200);
});
