import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildLibraryApprovedView } from './library-approved-view.mjs';

const HASH = createHash('sha256').update('fabricated source bytes').digest('hex');
async function fixture(callback) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'vabes-library-view-'));
  await mkdir(path.join(root, 'library', 'entries'), { recursive: true });
  await mkdir(path.join(root, 'library', 'stacks'), { recursive: true });
  try { return await callback(root); } finally { await rm(root, { recursive: true, force: true }); }
}
async function entry(root, { id, audience = 'learners', kid = 'yes', status = 'approved', body = '# Пример\n\nПомогает изучать проверенные методы.', tokens = 12, hooks = 'on_open@once', verdict = 'safe', licenseConditions = 'Use and redistribute with attribution.', postinstallScripts = 'none', disableCommand = 'remove package' }) {
  const dir = path.join(root, 'library', 'entries', id);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'entry.md'), `---
id: ${id}
type: mcp
status: ${status}
source_url: https://example.invalid/${id}
pinned_ref: 1.2.3
file_hashes: {README.md: ${HASH}}
license: MIT
license_conditions: ${licenseConditions}
vendored: false
audience: ${audience}
kid_safe: ${kid}
session_cost: low
always_on_tokens: ${tokens}
hooks: ${hooks}
postinstall_scripts: ${postinstallScripts}
install_scope: project
disable_command: ${disableCommand}
audited_on: 2026-11-01
audited_by: Fabricated Curator
next_review_on: 2027-01-01
---
${body}
`);
  if (status === 'approved') await writeFile(path.join(dir, 'audit.md'), `# Audit

## Provenance
Pinned ref: 1.2.3
Fabricated source record.

## License
License: MIT
Conditions: ${licenseConditions}

## Code read
- README.md: ${HASH}

## Network/secrets/delete/hooks
No external access in this fixture.

## Prompt-injection check
No injection in this fixture.

## Data collected
No data in this fixture.

## Kid safety
Account/sign-up/email/social profile required: no
Learner personal data collected/sent/stored: no
Analytics/tracking: no
Mandatory third-party service gate: no
Ads/referrals/monetization hooks: no
Stranger chat/community: no
Human age-appropriateness review: yes

## Verdict
${verdict}

## Conditions
Review after changes.
`);
}
async function stack(root, name, rows) {
  await writeFile(path.join(root, 'library', 'stacks', `${name}.md`), `# ${name}\n\nПодборка проверенных инструментов.\n\n| entry_id | pinned_ref | purpose |\n| --- | --- | --- |\n${rows.map(([id, purpose]) => `| ${id} | 1.2.3 | ${purpose} |`).join('\n')}\n`);
}

test('empty catalog and invalid audience are honest', async () => fixture(async (root) => {
  assert.deepEqual(await buildLibraryApprovedView({ root }), { audience: 'learners', entries: [], stacks: [], empty: true });
  await assert.rejects(buildLibraryApprovedView({ root, audience: 'unknown' }), /Unknown Library audience/);
}));

test('learner view contains only safe learner entries and fully eligible stacks', async () => fixture(async (root) => {
  await entry(root, { id: 'mcp-learner' });
  await entry(root, { id: 'mcp-other-learner' });
  await entry(root, { id: 'mcp-teacher', audience: 'teachers', kid: 'no' });
  await entry(root, { id: 'mcp-internal', audience: 'internal', kid: 'no' });
  await entry(root, { id: 'mcp-learner-unsuitable', kid: 'no' });
  await entry(root, { id: 'mcp-quarantine', status: 'quarantine', body: 'quarantine-private-marker' });
  await stack(root, 'learners', [['mcp-learner', 'Читать курс.'], ['mcp-other-learner', 'Сравнить примеры.']]);
  await stack(root, 'mixed', [['mcp-learner', 'Читать курс.'], ['mcp-teacher', 'Подготовить урок.']]);
  const view = await buildLibraryApprovedView({ root, audience: 'learners' });
  assert.deepEqual(view.entries.map((item) => item.id), ['mcp-learner', 'mcp-other-learner']);
  assert.deepEqual(view.stacks.map((item) => item.id), ['learners']);
  assert.deepEqual(view.stacks[0].members.map((member) => [member.id, member.pinnedRef]), [['mcp-learner', '1.2.3'], ['mcp-other-learner', '1.2.3']]);
  const encoded = JSON.stringify(view);
  assert.ok(!encoded.includes('mcp-quarantine'));
  assert.ok(!encoded.includes('quarantine-private-marker'));
  assert.ok(!encoded.includes('audit.md'));
  assert.ok(!encoded.includes('Fabricated Curator'));
  const teacher = await buildLibraryApprovedView({ root, audience: 'teachers' });
  assert.ok(teacher.entries.some((item) => item.id === 'mcp-teacher'));
  assert.ok(!teacher.entries.some((item) => item.id === 'mcp-internal'));
  assert.ok(teacher.stacks.some((item) => item.id === 'mixed'));
  const internal = await buildLibraryApprovedView({ root, audience: 'internal' });
  assert.ok(internal.entries.some((item) => item.id === 'mcp-internal'));
}));

test('projection exposes exact safe metadata while omitting contact text and raw audit', async () => fixture(async (root) => {
  await entry(root, { id: 'mcp-contact', body: '# Проверенный помощник\n\nКонтакт: curator@example.invalid\n\nПомогает изучать методы без записи данных.', tokens: 35, hooks: 'on_open@once; on_close@once' });
  const view = await buildLibraryApprovedView({ root });
  const item = view.entries[0];
  assert.equal(item.title, 'Проверенный помощник');
  assert.equal(item.description, 'Помогает изучать методы без записи данных.');
  assert.equal(item.purpose, item.description);
  assert.equal(item.pinnedRef, '1.2.3');
  assert.equal(item.sourceUrl, 'https://example.invalid/mcp-contact');
  assert.equal(item.licenseConditions, 'Use and redistribute with attribution.');
  assert.equal(item.sessionCost, 'low');
  assert.equal(item.alwaysOnTokens, 35);
  assert.deepEqual(item.hooks, ['on_open@once', 'on_close@once']);
  assert.equal(item.postinstallScripts, 'none');
  assert.equal(item.disableCommand, 'remove package');
  assert.equal(item.auditedOn, '2026-11-01');
  assert.equal(item.nextReviewOn, '2027-01-01');
  assert.ok(!JSON.stringify(view).includes('curator@example.invalid'));
  assert.ok(!JSON.stringify(view).includes('Fabricated Curator'));
}));

test('public metadata refuses contact or credential-like material in display commands', async () => fixture(async (root) => {
  await entry(root, { id: 'mcp-contact-command', postinstallScripts: 'contact curator@example.invalid' });
  await assert.rejects(buildLibraryApprovedView({ root }), /unsuitable public metadata/);
  await entry(root, { id: 'mcp-contact-command', postinstallScripts: 'none', disableCommand: 'api_key: fabricated-value' });
  await assert.rejects(buildLibraryApprovedView({ root }), /unsuitable public metadata/);
}));

test('stack with unsafe free-text purpose is withheld from every audience', async () => fixture(async (root) => {
  await entry(root, { id: 'mcp-example' });
  await stack(root, 'unsafe-purpose', [['mcp-example', 'Пишите curator@example.invalid']]);
  for (const audience of ['learners', 'teachers', 'internal']) {
    const view = await buildLibraryApprovedView({ root, audience });
    assert.equal(view.entries.length, 1);
    assert.equal(view.stacks.length, 0);
  }
}));
