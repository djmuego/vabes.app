import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const monitorSrc = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'monitor.mjs'),
  'utf8',
);

test('owlRoute uses 512 KiB JSON too-large response', () => {
  assert.match(monitorSrc, /OWL_BODY_LIMIT = 512 \* 1024/);
  assert.match(monitorSrc, /error: 'too-large'/);
  assert.match(monitorSrc, /limitBytes: OWL_BODY_LIMIT/);
  assert.match(monitorSrc, /gotBytes: size/);
});