import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildLibraryIndex, parseEntryFrontMatter, runLibraryIndex } from './build-library-index.mjs';

const H = (text) => createHash('sha256').update(text).digest('hex');

async function fixture(callback) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'vabes-library-index-'));
  await mkdir(path.join(root, 'library', 'entries'), { recursive: true });
  await mkdir(path.join(root, 'library', 'stacks'), { recursive: true });
  try { return await callback(root); } finally { await rm(root, { recursive: true, force: true }); }
}
function entryText({ id = 'mcp-example', status = 'approved', pin = '1.2.3', license = 'MIT', licenseConditions = 'Use and redistribute with attribution.', audience = 'learners', kid = 'yes', vendored = false, hashes = new Map([['README.md', H('source')]]), flow = false, tokens = 0, hooks = 'none' } = {}) {
  const hashLines = flow
    ? `file_hashes: {${[...hashes].map(([file, hash]) => `${file}: ${hash}`).join(', ')}}`
    : `file_hashes:\n${[...hashes].map(([file, hash]) => `  ${file}: ${hash}`).join('\n')}`;
  return `---
id: ${id}
type: mcp
status: ${status}
source_url: https://example.invalid/${id}
pinned_ref: ${pin}
${hashLines}
license: ${license}
license_conditions: ${licenseConditions}
vendored: ${vendored}
audience: ${audience}
kid_safe: ${kid}
session_cost: low
always_on_tokens: ${tokens}
hooks: ${hooks}
postinstall_scripts: none
install_scope: project
disable_command: remove package
audited_on: 2026-11-01
audited_by: Test Curator
next_review_on: 2027-01-01
---
# Тестовый материал

Вымышленный пример для проверки генератора.
`;
}
function auditText({ id = 'mcp-example', pin = '1.2.3', license = 'MIT', licenseConditions = 'Use and redistribute with attribution.', hashes = new Map([['README.md', H('source')]]), verdict = 'safe', safety = true } = {}) {
  return `# Audit: ${id}

## Provenance
Pinned ref: ${pin}
Source: fabricated test fixture.

## License
License: ${license}
Conditions: ${licenseConditions}
Distribution reviewed.

## Code read
${[...hashes].map(([file, hash]) => `- ${file}: ${hash}`).join('\n')}
Dependencies reviewed.

## Network/secrets/delete/hooks
No network, secrets, deletion or hooks in test fixture.

## Prompt-injection check
No instruction override in test fixture.

## Data collected
${safety ? 'Accounts: no\nPersonal data: no\nTracking: no\nChat with strangers: no' : 'Collection unknown.'}

## Kid safety
${safety ? 'Account/sign-up/email/social profile required: no\nLearner personal data collected/sent/stored: no\nAnalytics/tracking: no\nMandatory third-party service gate: no\nAds/referrals/monetization hooks: no\nStranger chat/community: no\nHuman age-appropriateness review: yes' : 'Learner publication not approved.'}

## Verdict
${verdict}

## Conditions
Reaudit every changed ref, hash or permission.
`;
}
async function putEntry(root, options = {}) {
  const id = options.id ?? 'mcp-example';
  const folder = path.join(root, 'library', 'entries', id);
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, 'entry.md'), entryText(options));
  if (options.status === undefined || options.status === 'approved' || options.audit) await writeFile(path.join(folder, 'audit.md'), auditText(options));
  return folder;
}
async function putStack(root, rows, extra = '') {
  const lines = ['# Пример стэка', '', '| entry_id | pinned_ref | purpose |', '| --- | --- | --- |', ...rows, '', extra];
  await writeFile(path.join(root, 'library', 'stacks', 'example.md'), lines.join('\n'));
}

test('empty catalog has an honest deterministic state and --check detects drift', async () => fixture(async (root) => {
  const first = await runLibraryIndex({ root });
  assert.match(first, /Проверенных записей пока нет/);
  assert.equal(await runLibraryIndex({ root, check: true }), first);
  await writeFile(path.join(root, 'library', 'INDEX.md'), 'edited\n');
  await assert.rejects(runLibraryIndex({ root, check: true }), /differs/);
  assert.equal(await readFile(path.join(root, 'library', 'INDEX.md'), 'utf8'), 'edited\n');
}));

test('approved safe pinned and audited entry appears once; learner projection is distinct', async () => fixture(async (root) => {
  await putEntry(root, { flow: true });
  const result = await buildLibraryIndex(root);
  assert.equal(result.approved.length, 1);
  assert.equal(result.learnerEntries.length, 1);
  assert.equal(result.content.match(/\[mcp-example\]/g)?.length, 1);
  assert.match(result.content, /Для учеников/);
  assert.match(result.content, /low · 0 токенов всегда/);
  await putEntry(root, { id: 'mcp-internal', audience: 'internal', kid: 'no' });
  const internal = await buildLibraryIndex(root);
  assert.equal(internal.approved.length, 2);
  assert.equal(internal.learnerEntries.length, 1);
  assert.match(internal.content, /mcp-internal.*\| нет \|/);
}));

test('quarantine, audited, deprecated and suspicious drafts never appear', async () => fixture(async (root) => {
  await putEntry(root, { id: 'mcp-quarantine', status: 'quarantine' });
  await putEntry(root, { id: 'mcp-audited', status: 'audited' });
  await putEntry(root, { id: 'mcp-deprecated', status: 'deprecated' });
  await putEntry(root, { id: 'mcp-suspicious', status: 'audited', verdict: 'suspicious', audit: true });
  const result = await buildLibraryIndex(root);
  assert.equal(result.approved.length, 0);
  for (const id of ['mcp-quarantine', 'mcp-audited', 'mcp-deprecated', 'mcp-suspicious']) assert.ok(!result.content.includes(id));
}));

test('approved entry cannot keep an old audit after pin, hash or license changes', async () => fixture(async (root) => {
  const folder = await putEntry(root);
  await writeFile(path.join(folder, 'entry.md'), entryText({ pin: '1.2.4' }));
  await assert.rejects(buildLibraryIndex(root), /pinned ref differs/);
  await writeFile(path.join(folder, 'entry.md'), entryText({ hashes: new Map([['README.md', H('changed')]]) }));
  await assert.rejects(buildLibraryIndex(root), /recorded hash/);
  await writeFile(path.join(folder, 'entry.md'), entryText({ license: 'Apache-2.0' }));
  await assert.rejects(buildLibraryIndex(root), /license differs/);
  await writeFile(path.join(folder, 'entry.md'), entryText());
  await writeFile(path.join(folder, 'audit.md'), auditText({ verdict: 'suspicious' }));
  await assert.rejects(buildLibraryIndex(root), /safe verdict/);
}));

test('approved learner entry requires explicit safety findings', async () => fixture(async (root) => {
  const folder = await putEntry(root, { safety: false });
  await assert.rejects(buildLibraryIndex(root), /kid safety checklist/);
  await writeFile(path.join(folder, 'entry.md'), entryText({ kid: 'no' }));
  const result = await buildLibraryIndex(root);
  assert.equal(result.approved.length, 1);
  assert.equal(result.learnerEntries.length, 0);
}));

test('cost and licensing fields reject ambiguous or stale claims', async () => fixture(async (root) => {
  const folder = await putEntry(root);
  await writeFile(path.join(folder, 'entry.md'), entryText({ tokens: -1 }));
  await assert.rejects(buildLibraryIndex(root), /always_on_tokens/);
  await writeFile(path.join(folder, 'entry.md'), entryText({ hooks: 'on_prompt@every_prompt' }));
  await assert.rejects(buildLibraryIndex(root), /high session_cost/);
  await writeFile(path.join(folder, 'entry.md'), entryText({ hooks: 'on_open@once; on_prompt@every_prompt' }));
  await assert.rejects(buildLibraryIndex(root), /high session_cost/);
  await writeFile(path.join(folder, 'entry.md'), entryText({ hooks: 'on_open@once; on_close@once' }));
  assert.equal((await buildLibraryIndex(root)).approved.length, 1);
  await writeFile(path.join(folder, 'entry.md'), entryText({ licenseConditions: 'Redistribution prohibited.' }));
  await assert.rejects(buildLibraryIndex(root), /license conditions differ/);
}));

test('strict supported YAML subset rejects ambiguous metadata', () => {
  assert.throws(() => parseEntryFrontMatter('---\nid: a\nid: b\n---'), /duplicate/);
  assert.throws(() => parseEntryFrontMatter('---\nid: a\nfile_hashes: [x]\n---'), /missing|map/);
});

test('stacks contain only exact approved pinned IDs and one-line purposes', async () => fixture(async (root) => {
  await putEntry(root);
  await putStack(root, ['| mcp-example | 1.2.3 | Проверка метода |']);
  assert.equal((await buildLibraryIndex(root)).stacks.length, 1);
  await putStack(root, ['| mcp-example | 1.2.4 | Проверка метода |']);
  await assert.rejects(buildLibraryIndex(root), /unpinned/);
  await putStack(root, ['| mcp-example | 1.2.3 | Проверка метода |', '| mcp-example | 1.2.3 | Дубликат |']);
  await assert.rejects(buildLibraryIndex(root), /duplicate/);
  await putStack(root, ['| https://example.invalid/item | 1.2.3 | Ссылка |']);
  await assert.rejects(buildLibraryIndex(root), /loose stack member/);
  await putStack(root, ['| mcp-example | 1.2.3 | Проверка метода |'], 'https://example.invalid/loose');
  await assert.rejects(buildLibraryIndex(root), /loose link/);
}));

test('vendored content requires permissive license, copied LICENSE, and exact local hashes', async () => fixture(async (root) => {
  const files = new Map([['README.md', H('source')], ['LICENSE', H('MIT license test text')]]);
  const folder = await putEntry(root, { vendored: true, hashes: files });
  await writeFile(path.join(folder, 'README.md'), 'source');
  await assert.rejects(buildLibraryIndex(root), /LICENSE: missing/);
  await writeFile(path.join(folder, 'LICENSE'), 'MIT license test text');
  assert.equal((await buildLibraryIndex(root)).approved.length, 1);
  await writeFile(path.join(folder, 'README.md'), 'upstream changed');
  await assert.rejects(buildLibraryIndex(root), /hash differs/);
  await writeFile(path.join(folder, 'entry.md'), entryText({ vendored: true, hashes: files, license: 'All rights reserved' }));
  await assert.rejects(buildLibraryIndex(root), /license differs|permission/);
}));
