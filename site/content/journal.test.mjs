import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { journalEntries, renderJournalArticle } from './journal.mjs';

const routes = new Set(journalEntries.map(entry => entry.route));
const renderedEntries = journalEntries.filter(entry => entry.route !== 'journal/one-clear-loop/');

test('journal navigation exposes unique canonical routes with complete bilingual metadata', () => {
  assert.equal(routes.size, journalEntries.length);
  assert.ok(routes.has('journal/one-clear-loop/'));
  assert.equal(renderedEntries.length, 2);
  for (const entry of journalEntries) {
    assert.match(entry.route, /^journal\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/);
    assert.ok(['workflow', 'control'].includes(entry.category));
    for (const language of ['en', 'ru']) for (const field of ['title', 'description', 'author']) assert.ok(typeof entry[field][language] === 'string' && entry[field][language].trim());
    assert.notEqual(entry.title.en, entry.title.ru);
    assert.match(entry.published, /^\d{4}-\d{2}-\d{2}$/); assert.match(entry.updated, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Date.parse(entry.updated) >= Date.parse(entry.published));
  }
});

test('the preserved guide keeps its existing heading and does not get a replacement body', () => {
  const entry = journalEntries.find(entry => entry.route === 'journal/one-clear-loop/');
  const source = fs.readFileSync(new URL('../journal/one-clear-loop/index.html', import.meta.url), 'utf8');
  const heading = source.match(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/);
  assert.ok(heading);
  assert.equal(entry.title.en, heading[2].trim());
  assert.equal(entry.title.ru, heading[1].match(/\bdata-ru="([^"]+)"/)[1]);
  assert.equal(renderJournalArticle(entry.route, 'en'), null);
  assert.equal(renderJournalArticle(entry.route, 'ru'), null);
});

test('both new articles render complete semantic bodies and locale-correct internal links', () => {
  for (const entry of renderedEntries) for (const language of ['en', 'ru']) {
    const article = renderJournalArticle(entry.route, language);
    for (const field of ['title', 'description', 'eyebrow', 'heading', 'lead', 'body']) assert.ok(typeof article[field] === 'string' && article[field].trim(), field);
    assert.equal(article.title, entry.title[language]); assert.equal(article.description, entry.description[language]);
    assert.match(article.body, /^<div class="content-stack">/); assert.match(article.body, /<\/div>$/);
    assert.ok((article.body.match(/<h2>/g) || []).length >= 3);
    assert.ok((article.body.match(/<section class="content-card">/g) || []).length >= 3);
    assert.ok((article.body.match(/<p>/g) || []).length >= 5);
    const hrefs = [...article.body.matchAll(/\bhref="([^"]+)"/g)].map(match => match[1]);
    assert.ok(hrefs.length >= 2);
    for (const href of hrefs) {
      const prefix = language === 'ru' ? '/ru/' : '/';
      assert.ok(href.startsWith(prefix));
      const route = href.slice(prefix.length); assert.ok(routes.has(route), 'unknown journal destination: ' + href);
      assert.notEqual(route, entry.route, 'related reading must lead to another article');
      if (language === 'en') assert.equal(href.startsWith('/ru/'), false);
    }
    assert.doesNotMatch(article.body, /<script\b|\bon\w+\s*=|javascript:|file:\/\/|localhost|127\.0\.0\.1/i);
  }
});

test('unknown routes remain absent and an unsupported language falls back to English', () => {
  assert.equal(renderJournalArticle('journal/missing/'), null);
  assert.equal(renderJournalArticle('../private/'), null);
  for (const entry of renderedEntries) assert.deepEqual(renderJournalArticle(entry.route, 'unsupported'), renderJournalArticle(entry.route, 'en'));
});
