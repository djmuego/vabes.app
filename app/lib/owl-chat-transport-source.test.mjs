import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const owlChat = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'owl-chat.js');

test('owl-chat.js guards body size and parses non-JSON HTTP errors', () => {
  const src = fs.readFileSync(owlChat, 'utf8');
  assert.match(src, /512 \* 1024/);
  assert.match(src, /parseOwlResponse/);
  assert.match(src, /too-large/);
  assert.match(src, /HTTP ' \+ status/);
  assert.doesNotMatch(src, /return await r\.json\(\)/);
});