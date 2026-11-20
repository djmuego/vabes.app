import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { writeOwnerEmails, isOwnerEmail, capabilitiesForUser } from './account-owner-config.mjs';

test('owner emails are normalized and capabilities are server-side only', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vabes-owner-'));
  try {
    writeOwnerEmails(dir, ['Owner@Example.COM']);
    assert.equal(isOwnerEmail(dir, 'owner@example.com'), true);
    assert.equal(isOwnerEmail(dir, 'other@example.com'), false);
    const caps = capabilitiesForUser(dir, 'owner@example.com', { licenseConfigured: false });
    assert.equal(caps.viewOwnerCabinet, true);
    assert.equal(caps.verifiedOwnerEntitlement, true);
    assert.equal(capabilitiesForUser(dir, 'user@x.com').viewOwnerCabinet, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});