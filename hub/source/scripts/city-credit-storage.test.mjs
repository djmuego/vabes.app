import test from 'node:test';
import assert from 'node:assert/strict';
import { createCityCreditStorage } from '../src/live/cityCreditStorage.ts';

function fixture() {
  const values = new Map();
  const tails = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const lock = (name, run) => {
    const result = (tails.get(name) ?? Promise.resolve()).then(run);
    tails.set(name, result.catch(() => {}));
    return result;
  };
  return { values, storage, lock, ledger: createCityCreditStorage(storage, lock) };
}
const evidence = (eventId, projectId = 'moon') => ({
  eventId, projectId, verified: true, kind: 'project-result', outcome: 'accepted', evidenceRef: 'evidence:' + eventId,
});

test('unknown remains missing until explicit initialization, and projects are isolated', async () => {
  const { ledger } = fixture();
  assert.equal(ledger.read('moon').status, 'missing');
  assert.equal((await ledger.earn('moon', 0, evidence('one'))).status, 'missing');
  assert.equal((await ledger.initialize('moon')).snapshot.revision, 0);
  assert.equal((await ledger.initialize('sun')).snapshot.ledger.balance, 0);
  assert.equal((await ledger.earn('sun', 0, evidence('one'))).status, 'wrong-project');
  assert.equal((await ledger.earn('moon', 0, evidence('one'))).snapshot.ledger.balance, 1);
  assert.equal(ledger.read('sun').snapshot.ledger.balance, 0);
});

test('two adapters sharing the same storage and lock cannot commit the same revision', async () => {
  const { ledger, storage, lock } = fixture();
  const otherTab = createCityCreditStorage(storage, lock);
  await ledger.initialize('moon');
  const writes = await Promise.all([ledger.earn('moon', 0, evidence('one')), otherTab.earn('moon', 0, evidence('two'))]);
  assert.equal(writes[0].result.status, 'applied');
  assert.equal(writes[1].status, 'revision-conflict');
  assert.equal(otherTab.read('moon').snapshot.ledger.balance, 1);
  assert.equal((await otherTab.earn('moon', 1, evidence('two'))).result.status, 'applied');
  const purchases = await Promise.all([
    ledger.spend('moon', 2, 'ice-a', 'ice-cream'), otherTab.spend('moon', 2, 'ice-b', 'ice-cream'),
  ]);
  assert.equal(purchases[0].result.status, 'applied');
  assert.equal(purchases[1].status, 'revision-conflict');
  assert.equal(otherTab.read('moon').snapshot.ledger.balance, 0);
});

test('a lost acknowledgement is safely replayed with the original revision after reload', async () => {
  const { ledger, storage, lock } = fixture();
  await ledger.initialize('moon');
  await ledger.earn('moon', 0, evidence('one'));
  await ledger.earn('moon', 1, evidence('two'));
  await ledger.spend('moon', 2, 'order', 'ice-cream');
  const reloaded = createCityCreditStorage(storage, lock);
  assert.equal((await reloaded.earn('moon', 0, evidence('one'))).result.status, 'duplicate');
  assert.equal((await reloaded.spend('moon', 2, 'order', 'ice-cream')).result.status, 'duplicate');
  assert.equal((await reloaded.spend('moon', 3, 'order', 'club-invitation')).result.status, 'id-conflict');
  assert.equal(reloaded.read('moon').snapshot.revision, 3);
  assert.equal(reloaded.read('moon').snapshot.ledger.balance, 0);
});

test('invalid, foreign, future and inconsistent journals are never overwritten', async () => {
  const { ledger, values } = fixture();
  await ledger.initialize('moon');
  const [key] = values.keys();
  const empty = JSON.parse(values.get(key));
  for (const [raw,status] of [
    ['{', 'corrupt'], [JSON.stringify({...empty, version: 2}), 'unsupported-version'],
    [JSON.stringify({...empty, projectId: 'sun'}), 'corrupt'],
    [JSON.stringify({...empty, ledger: {...empty.ledger, balance: 99}}), 'corrupt'],
    [JSON.stringify({...empty, revision: 1, ledger: {balance: -2, transactions: [{type:'spend', requestId:'x', itemId:'ice-cream', amount:2}]}}), 'corrupt'],
  ]) {
    values.set(key, raw);
    assert.equal(ledger.read('moon').status, status);
    assert.equal((await ledger.initialize('moon')).status, status);
    assert.equal((await ledger.earn('moon', 0, evidence('one'))).status, status);
    assert.equal(values.get(key), raw);
  }
});

test('failed writes and hosts without a lock report unavailability without an applied result', async () => {
  const { ledger, storage, lock } = fixture();
  await ledger.initialize('moon');
  const failing = createCityCreditStorage({...storage, setItem() { throw new Error('quota'); }}, lock);
  assert.equal((await failing.earn('moon', 0, evidence('one'))).status, 'unavailable');
  assert.equal(ledger.read('moon').snapshot.revision, 0);
  const unlocked = createCityCreditStorage(storage, null);
  assert.equal(unlocked.read('moon').status, 'ready');
  assert.equal((await unlocked.earn('moon', 0, evidence('one'))).status, 'unavailable');
  assert.equal((await ledger.earn('moon', 5, evidence('one'))).status, 'revision-conflict');
});
