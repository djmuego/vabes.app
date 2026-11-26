import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const FILE = 'owner-emails.json';

function normalize(email) {
  return String(email || '').trim().toLowerCase();
}

export function ownerConfigPath(dataDir) {
  return join(dataDir, FILE);
}

export function readOwnerEmails(dataDir) {
  const file = ownerConfigPath(dataDir);
  if (!existsSync(file)) return [];
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'));
    const list = Array.isArray(data?.emails) ? data.emails : [];
    return list.map(normalize).filter(Boolean);
  } catch {
    return [];
  }
}

export function writeOwnerEmails(dataDir, emails) {
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const unique = [...new Set(emails.map(normalize).filter(Boolean))];
  writeFileSync(ownerConfigPath(dataDir), JSON.stringify({ emails: unique, updatedAt: new Date().toISOString() }, null, 2), { mode: 0o600 });
  return unique;
}

export function isOwnerEmail(dataDir, email) {
  if (!email) return false;
  return readOwnerEmails(dataDir).includes(normalize(email));
}

export function capabilitiesForUser(dataDir, email, { licenseConfigured = false } = {}) {
  const owner = isOwnerEmail(dataDir, email);
  if (!owner) {
    return {
      viewOwnerCabinet: false,
      manageLicences: false,
      webMoonManagementUrl: null,
      verifiedOwnerEntitlement: false,
    };
  }
  return {
    viewOwnerCabinet: true,
    manageLicences: licenseConfigured,
    webMoonManagementUrl: null,
    verifiedOwnerEntitlement: true,
  };
}