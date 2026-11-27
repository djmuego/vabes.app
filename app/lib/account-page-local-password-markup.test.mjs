import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('account page hides password markup until local password is enabled', () => {
  const html = fs.readFileSync(path.join(root, 'account', 'index.html'), 'utf8');
  assert.match(html, /id="signedOut"[^>]*\bhidden\b/);
  assert.match(html, /id="signInForm"[^>]*\bhidden\b/);
  assert.match(html, /id="signUpForm"[^>]*\bhidden\b/);
  assert.match(html, /id="passwordForm"[^>]*\bhidden\b/);
  const js = fs.readFileSync(path.join(root, 'account', 'account.js'), 'utf8');
  assert.match(js, /showLocalPasswordUi/);
  assert.match(js, /removeAttribute\('hidden'\)/);
});