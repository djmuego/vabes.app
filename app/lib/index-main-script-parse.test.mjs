import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html'), 'utf8');

test('index.html ends with a single closing html and no trailing document body', () => {
  const matches = [...html.matchAll(/<\/html>/gi)];
  assert.equal(matches.length, 1, 'exactly one </html>');
  const after = html.slice(matches[0].index + '</html>'.length);
  assert.match(after, /^\s*$/);
});

test('main dashboard script block parses (no duplicate const in click handler)', () => {
  const start = html.search(/<script>\r?\n(?:const|let) TOKEN=/);
  assert.ok(start >= 0, 'main script block');
  const endMarker = '// End project setup.';
  const end = html.indexOf(endMarker, start);
  assert.ok(end > start, 'main script end marker');
  const close = html.indexOf('</script>', end);
  const body = html.slice(start + '<script>'.length, close);
  const normalize = (chunk) => chunk.replace(/^(?:const|let) TOKEN='[^']*';/, "let TOKEN='x';");
  assert.doesNotThrow(() => new Function(normalize(body)));
  const tailOpen = html.indexOf('<script>', close);
  const tailClose = html.indexOf('</script>', tailOpen);
  const tailMarker = 'function renderSettings(){';
  const tailIdx = html.indexOf(tailMarker, tailOpen);
  if (tailIdx > tailOpen && tailIdx < tailClose) {
    const tail = html.slice(tailOpen + '<script>'.length, tailClose);
    assert.doesNotThrow(() => new Function(normalize(tail)));
  }
});
