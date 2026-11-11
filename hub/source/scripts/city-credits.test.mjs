import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_SHOP, earnCityCredit, newCityCreditLedger, spendCityCredits } from '../src/live/cityCredits.ts';

const result = (id, overrides = {}) => ({
  kind: 'project-result', outcome: 'validated', verified: true, eventId: id,
  projectId: 'project:webmoon', evidenceRef: 'evidence:' + id, ...overrides,
});

test('only verified results with canonical identity and evidence earn fictional credits', () => {
  const empty = newCityCreditLedger();
  for (const event of [null, { kind: 'work' }, result('a', { verified: false }),
    result('a', { outcome: 'working' }), result('a', { evidenceRef: '' }), result(' a ')]) {
    assert.deepEqual(earnCityCredit(empty, event), { status: 'unverified-work', ledger: empty });
  }
  const award = earnCityCredit(empty, result('a'));
  assert.equal(award.status, 'applied');
  assert.equal(award.ledger.balance, 1);
  assert.equal(award.transaction.evidenceRef, 'evidence:a');
  assert.deepEqual(empty, { balance: 0, transactions: [] });
});

test('result retries and later acceptance cannot award the same result twice', () => {
  const { ledger } = earnCityCredit(newCityCreditLedger(), result('a'));
  const reloaded = JSON.parse(JSON.stringify(ledger));
  const repeated = earnCityCredit(reloaded, result('a', { outcome: 'accepted', evidenceRef: 'acceptance:a' }));
  assert.equal(repeated.status, 'duplicate');
  assert.equal(repeated.ledger, reloaded);
  assert.equal(repeated.transaction.evidenceRef, 'evidence:a');
  assert.deepEqual(earnCityCredit(ledger, result('a', { projectId: 'project:other' })), { status: 'id-conflict', ledger });
});

test('unknown balances, invalid purchases and insufficient funds leave the ledger untouched', () => {
  const ledger = newCityCreditLedger();
  assert.deepEqual(earnCityCredit(null, result('a')), { status: 'unknown-balance', ledger: null });
  assert.deepEqual(spendCityCredits(null, 'a', 'ice-cream'), { status: 'unknown-balance', ledger: null });
  assert.deepEqual(spendCityCredits(ledger, '', 'ice-cream'), { status: 'invalid-request', ledger });
  assert.deepEqual(spendCityCredits(ledger, 'a', 'constructor'), { status: 'unknown-item', ledger });
  assert.deepEqual(spendCityCredits(ledger, 'a', 'ice-cream'), { status: 'insufficient-balance', ledger });
  assert.equal(ledger.balance, 0);
  assert.equal(ledger.transactions.length, 0);
});

test('a paid order is idempotent even after reload and the balance reaches zero', () => {
  const initial = newCityCreditLedger();
  const funded = ['a', 'b'].reduce((ledger, id) => earnCityCredit(ledger, result(id)).ledger, initial);
  const purchase = spendCityCredits(funded, 'a', 'ice-cream');
  assert.equal(purchase.status, 'applied');
  assert.equal(purchase.transaction.amount, CITY_SHOP['ice-cream'].cost);
  assert.equal(purchase.ledger.balance, 0);
  assert.equal(funded.balance, 2);
  const reloaded = JSON.parse(JSON.stringify(purchase.ledger));
  assert.equal(spendCityCredits(reloaded, 'a', 'ice-cream').status, 'duplicate');
  assert.deepEqual(spendCityCredits(reloaded, 'a', 'club-invitation'), { status: 'id-conflict', ledger: reloaded });
  assert.deepEqual(spendCityCredits(reloaded, 'new-order', 'ice-cream'), { status: 'insufficient-balance', ledger: reloaded });
});

test('overflow is explicitly rejected without recording a transaction', () => {
  const ledger = { balance: Number.MAX_SAFE_INTEGER, transactions: [] };
  assert.deepEqual(earnCityCredit(ledger, result('a')), { status: 'balance-limit', ledger });
});
