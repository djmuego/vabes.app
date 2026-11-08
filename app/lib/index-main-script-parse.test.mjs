import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html'), 'utf8');

test('main dashboard script block parses (no duplicate const in click handler)', () => {
  const start = html.indexOf('<script>\nconst TOKEN=');
  assert.ok(start >= 0, 'main script block');
  const end = html.lastIndexOf('</script>');
  const body = html.slice(start + '<script>'.length, end);
  assert.doesNotThrow(() => new Function(body.replace(/^const TOKEN='[^']*';/, "const TOKEN='x';")));
});
