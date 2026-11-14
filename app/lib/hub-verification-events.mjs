import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const MAX_EVENTS = 40;
const RETENTION_MS = 10 * 60 * 1000;
const FILE_SIZE_LIMIT = 1024;
const UUID_PATTERN = '[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}';
const FILE_PATTERN = new RegExp('^(\\d{13})-(' + UUID_PATTERN + ')\\.json$');
const HASH = /^[a-f0-9]{64}$/;

export function hubVerificationDirectory(repoRoot) {
  return path.join(repoRoot, '.tmp', 'hub-verification-events');
}

function hasExactKeys(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function validReceipt(event, completedAt, id) {
  if (!hasExactKeys(event, ['id', 'kind', 'projectKey', 'completedAt', 'revision', 'evidence']) ||
      event.id !== id || event.projectKey !== 'vabes' || event.completedAt !== completedAt ||
      typeof event.revision !== 'string' || !HASH.test(event.revision)) return false;
  if (event.kind === 'system.build.passed') {
    return hasExactKeys(event.evidence, ['artifactSha256']) &&
      typeof event.evidence.artifactSha256 === 'string' && HASH.test(event.evidence.artifactSha256);
  }
  return event.kind === 'system.tests.passed' && hasExactKeys(event.evidence, ['suite']) &&
    event.evidence.suite === 'hub-required';
}

function receiptFiles(directory) {
  try {
    return fs.readdirSync(directory, { withFileTypes: true })
      .filter(entry => entry.isFile() && FILE_PATTERN.test(entry.name))
      .map(entry => entry.name)
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

export function readHubVerificationEvents(directory, now = Date.now()) {
  const events = [];
  const files = receiptFiles(directory).slice(0, MAX_EVENTS * 2);
  for (const name of files) {
    const [, timestamp, id] = name.match(FILE_PATTERN);
    const completedAt = Number(timestamp);
    if (completedAt > now || completedAt < now - RETENTION_MS) continue;
    try {
      const file = path.join(directory, name);
      if (fs.statSync(file).size > FILE_SIZE_LIMIT) continue;
      const event = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (validReceipt(event, completedAt, id)) events.push(event);
      if (events.length === MAX_EVENTS) break;
    } catch {
      // An interrupted read or invalid receipt cannot produce an announcement.
    }
  }
  return events.reverse();
}

export function recordHubVerificationEvent(directory, { kind, revision, evidence }, completedAt = Date.now()) {
  const event = { id: randomUUID(), kind, projectKey: 'vabes', completedAt, revision, evidence };
  const name = completedAt + '-' + event.id + '.json';
  if (!FILE_PATTERN.test(name) || !validReceipt(event, completedAt, event.id)) throw new TypeError('Invalid Hub verification receipt');
  fs.mkdirSync(directory, { recursive: true });
  const file = path.join(directory, name);
  const staging = file + '.tmp';
  try {
    fs.writeFileSync(staging, JSON.stringify(event) + '\n', { flag: 'wx' });
    fs.renameSync(staging, file);
  } finally {
    fs.rmSync(staging, { force: true });
  }

  for (const [index, prior] of receiptFiles(directory).entries()) {
    const time = Number(prior.slice(0, 13));
    if (index < MAX_EVENTS && time >= completedAt - RETENTION_MS) continue;
    try { fs.unlinkSync(path.join(directory, prior)); } catch { /* Another completed run may have pruned it. */ }
  }
  return event;
}

