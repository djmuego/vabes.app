import test from 'node:test';
import assert from 'node:assert/strict';
import { projectRegistryProviderDetails, managedProviderIdsFromDetails } from './project-provider-registry.mjs';

test('missing installed flag marks connection missing, quota block is not missing', () => {
  const rows = projectRegistryProviderDetails({
    cursor: { installed: false },
    codex: { installed: true, blockedUntil: new Date(Date.now() + 60_000).toISOString() },
    claude: { installed: true },
  }, 'en');
  const cursor = rows.find(r => r.id === 'cursor');
  const codex = rows.find(r => r.id === 'codex');
  assert.equal(cursor.connection, 'missing');
  assert.equal(codex.connection, 'configured');
  assert.equal(codex.available, false);
  assert.equal(rows.find(r => r.id === 'claude').available, true);
  assert.deepEqual(managedProviderIdsFromDetails(rows), ['codex', 'claude']);
});

test('unknown installation is not labeled configured', () => {
  const rows = projectRegistryProviderDetails({ codex: {} }, 'en');
  const codex = rows.find((r) => r.id === 'codex');
  assert.equal(codex.connection, 'unknown');
  assert.equal(codex.installed, null);
  assert.ok(managedProviderIdsFromDetails(rows).includes('codex'));
});