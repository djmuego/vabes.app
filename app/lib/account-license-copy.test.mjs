import test from 'node:test';
import assert from 'node:assert/strict';
import { formatLicenseInstant, licenseCopy } from './account-license-copy.mjs';

test('licenseCopy returns Russian and English strings', () => {
  assert.equal(licenseCopy('trial', 'ru', 'state'), 'Пробный период');
  assert.equal(licenseCopy('trial', 'en', 'state'), 'Trial');
  assert.equal(licenseCopy('network', 'en', 'reason'), 'No connection to WebMoon. Check the network and try again.');
  assert.equal(licenseCopy('signInWebmoon', 'en', 'actions'), 'Sign in through WebMoon');
  assert.equal(licenseCopy('signInWebmoon', 'ru', 'actions'), 'Войти через WebMoon');
});

test('formatLicenseInstant respects locale', () => {
  const iso = '2026-06-15T12:30:00.000Z';
  assert.match(formatLicenseInstant(iso, 'ru'), /2026/);
  assert.match(formatLicenseInstant(iso, 'en'), /2026/);
  assert.equal(formatLicenseInstant(null, 'en'), '—');
});