import test from 'node:test';
import assert from 'node:assert/strict';
import { projectRegistryProviderDetails } from './project-provider-registry.mjs';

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
});