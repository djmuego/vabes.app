import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertPublicHttpsUrl,
  classifyLinkKind,
  fallbackTitleFromUrl,
  parseLinkPreviewHtml,
} from './stack-library-link-preview.mjs';

const SAMPLE = `<!doctype html><html><head>
<title>Old title</title>
<meta property="og:title" content="Article title" />
<meta property="og:description" content="${'x'.repeat(120)}" />
<meta property="og:type" content="article" />
</head><body></body></html>`;

test('parseLinkPreviewHtml prefers og:title and description', () => {
  const p = parseLinkPreviewHtml(SAMPLE, 'https://example.com/blog/post');
  assert.equal(p.title, 'Article title');
  assert.ok(p.description && p.description.length >= 100);
  assert.equal(p.kind, 'article');
});

test('classifyLinkKind detects github repository', () => {
  assert.equal(classifyLinkKind('https://github.com/org/repo'), 'repository');
});

test('assertPublicHttpsUrl rejects loopback', () => {
  assert.equal(assertPublicHttpsUrl('http://example.com').ok, false);
  assert.equal(assertPublicHttpsUrl('https://127.0.0.1/x').ok, false);
  assert.equal(assertPublicHttpsUrl('https://github.com/a/b').ok, true);
});

test('fallbackTitleFromUrl parses github path', () => {
  assert.equal(fallbackTitleFromUrl('https://github.com/webmoon/vabes'), 'webmoon/vabes');
});
