import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mkdtempSync, writeFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import {
  clientBuildWatchPaths,
  externalScriptPathsFromIndex,
  fingerprintClientBuildFiles,
  createClientBuildTracker,
} from './monitor-client-build.mjs';

test('clientBuild changes when a watched file changes and stays stable otherwise', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'vabes-client-build-'));
  const asset = path.join(root, 'helper.js');
  writeFileSync(asset, 'export const x = 1;\n');
  writeFileSync(path.join(root, 'index.html'), '<html><script src="/helper.js"></script></html>\n');
  const watch = clientBuildWatchPaths(root);
  const a = fingerprintClientBuildFiles(watch);
  const later = new Date(Date.now() + 2000);
  utimesSync(asset, later, later);
  const b = fingerprintClientBuildFiles(watch);
  assert.notEqual(a, b);
  assert.equal(fingerprintClientBuildFiles(watch), b);
  const tracker = createClientBuildTracker({ appDir: root });
  assert.equal(typeof tracker.clientBuild, 'string');
  tracker.stop();
  fs.rmSync(root, { recursive: true, force: true });
});

test('externalScriptPathsFromIndex skips remote and data URIs', () => {
  const html = '<script src="/a.js"></script><script src="https://x/y.js"></script><script src="data:text">x</script>';
  assert.deepEqual(externalScriptPathsFromIndex(html), ['a.js']);
});