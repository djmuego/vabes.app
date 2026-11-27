import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const monitorPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'monitor.mjs');
const source = () => fs.readFileSync(monitorPath, 'utf8');

test('events slice routes disk watch into feed and attention', () => {
  const s = source();
  assert.match(s, /buildDiskStatusSlice\(/);
  assert.match(s, /diskWatch\.drainFeedEvents\(\)/);
  assert.doesNotMatch(
    s,
    /for \(const ev of diskWatch\.drainFeedEvents\(\)\) malerts\.push\(diskFeedAlertFromEvent/,
  );
});

test('board state and conversation api receive live free bytes', () => {
  const s = source();
  assert.match(s, /writeJsonAtomicSync\(STATEFILE, out, \{ freeBytes \}\)/);
  assert.match(s, /getFreeBytes: projectDiskFreeBytes/);
  assert.match(s, /if \(!escalationPolicy\.shouldEscalate\(key, d\)\) continue;/);
});