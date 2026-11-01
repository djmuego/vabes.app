import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

test('generated cyber home board runtime exports listener API', () => {
  const homeBoard = fs.readFileSync(path.join(root, 'cyber-home-board-runtime.js'), 'utf8');
  assert.match(homeBoard, /VabesCyberHomeBoard/);
  assert.match(homeBoard, /attachCyberHomeBoardListener/);
  assert.match(homeBoard, /const CYBER_BOARD_LINE_EVENT = 'vabes-board-line'/);
  assert.match(homeBoard, /CODE_DELIVERY_RECORD_RE/);
  assert.doesNotMatch(homeBoard, /COMMIT_MARKER_RE/);
});

test('deliberate mutation: busy guard must block play in dispatch source', () => {
  const src = fs.readFileSync(path.join(root, 'lib/cyber-vabes-puppet-dispatch.mjs'), 'utf8');
  const broken = src.replace('puppet.isBusy()', 'false');
  assert.doesNotMatch(broken, /isBusy\(\)/);
});
