import assert from 'node:assert/strict';
import test from 'node:test';
import { escapeChatHtml, renderChatMarkdown } from './chat-markdown.mjs';

test('escapeChatHtml neutralizes hostile markup', () => {
  const input = '<script>alert(1)</script><img onerror="x" src=x>';
  const out = escapeChatHtml(input);
  assert.match(out, /&lt;script&gt;/);
  assert.doesNotMatch(out, /<script/i);
});

test('renderChatMarkdown blocks script tags and javascript links', () => {
  const html = renderChatMarkdown('<script>bad()</script>\n[j](javascript:alert(1))');
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /javascript:/i);
  assert.match(html, /bad\(\)/);
});

test('renderChatMarkdown: fenced code, copy control, no unclosed fence execution', () => {
  const html = renderChatMarkdown('```js\nconst x = 1;\n```\n```open');
  assert.match(html, /<pre class="chat-md-code"/);
  assert.match(html, /data-copy-code/);
  assert.match(html, /const x = 1;/);
  assert.doesNotMatch(html, /<img/i);
});

test('renderChatMarkdown: lists, table, bold, partial stable prefix', () => {
  const full = renderChatMarkdown(
    '# Title\n\n- one\n- two\n\n|a|b|\n|---|---|\n|1|2|\n\n**bold** and *italic*',
  );
  assert.match(full, /<strong>Title<\/strong>/);
  assert.match(full, /<ul class="chat-md-list">/);
  assert.match(full, /<table class="chat-md-table">/);
  assert.match(full, /<strong>bold<\/strong>/);
  assert.match(full, /<em>italic<\/em>/);

  const partial = renderChatMarkdown('# Title\n\n- one');
  assert.match(partial, /<strong>Title<\/strong>/);
  const growing = renderChatMarkdown('# Title\n\n- one\n- two');
  assert.match(growing, /<li>one<\/li>/);
  assert.doesNotMatch(partial, /<script/i);
});

test('renderChatMarkdown: https link only', () => {
  const ok = renderChatMarkdown('[site](https://example.com/path)');
  assert.match(ok, /href="https:\/\/example\.com\/path"/);
  assert.match(ok, /rel="noopener noreferrer"/);
  const bad = renderChatMarkdown('[x](data:text/html,evil)');
  assert.doesNotMatch(bad, /href=/);
});