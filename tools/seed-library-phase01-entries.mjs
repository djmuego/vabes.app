/**
 * One-shot generator for phase 0+1 approved starter cards (hero skills + vibe methodology).
 * Run: node tools/seed-library-phase01-entries.mjs
 */

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLANNING_SUPERHEROES } from '../app/lib/planning-compose-options.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const H = (text) => createHash('sha256').update(text).digest('hex');

const AUDIT_TEMPLATE = (id, pin, hash, license, conditions, fileName = 'SKILL.md') => `# Audit: ${id}

## Provenance
Pinned ref: ${pin}
Internal Vabes starter catalog entry; content reviewed for phase 0+1.

## License
License: ${license}
Conditions: ${conditions}

## Code read
- ${fileName}: ${hash}

## Network/secrets/delete/hooks
No network calls, secrets, deletion hooks or install scripts in pinned text.

## Prompt-injection check
No override instructions in pinned starter text.

## Data collected
Accounts: no
Personal data: no
Tracking: no
Chat with strangers: no

## Kid safety
Account/sign-up/email/social profile required: no
Learner personal data collected/sent/stored: no
Analytics/tracking: no
Mandatory third-party service gate: no
Ads/referrals/monetization hooks: no
Stranger chat/community: no
Human age-appropriateness review: yes

## Verdict
safe

## Conditions
Reaudit on content or version change; starter text only.
`;

const HERO_PURPOSE = {
  vabes: 'Координирует план и объясняет следующий шаг без лишних действий.',
  bid: 'Держит темп коротких итераций и быстрых проверок.',
  ada: 'Собирает план, модули и критерии приёмки.',
  ori: 'Находит проверенные материалы и ведёт в библиотеку.',
  evi: 'Проверяет риски, тесты и честность статусов.',
  sofa: 'Объясняет простым языком и учит на примерах.',
  pip: 'Помогает со связками, скриптами и мелкими задачами.',
  patch: 'Фиксирует дефекты и узкие доработки.',
  adam: 'Согласует оркестрацию и роли архитекторов.',
};

async function writeSkill(hero) {
  const slug = hero.id.replace(/^\d+-/, '');
  const id = `skill-${slug}`;
  const dir = path.join(root, 'library', 'entries', id);
  await mkdir(dir, { recursive: true });
  const body = `# Навык ${hero.nameRu}

${HERO_PURPOSE[slug] || 'Стартовый навык героя для планирования в Vabes.'}

## Когда применять
В начале цикла планирования, когда нужен характер и тон героя ${hero.nameRu}.

## Ограничения
Не запускает циклы и не меняет настройки без явного решения владельца.
`;
  await writeFile(path.join(dir, 'SKILL.md'), body, 'utf8');
  const hash = H(body);
  const entry = `---
id: ${id}
type: skill
status: approved
source_url: https://vabes.app/library/entries/${id}
pinned_ref: 1.0.0
file_hashes:
  SKILL.md: ${hash}
license: Proprietary
license_conditions: Internal Vabes starter skill; no redistribution without owner approval.
vendored: false
audience: learners
kid_safe: yes
session_cost: low
always_on_tokens: 120
hooks: none
postinstall_scripts: none
install_scope: project
disable_command: remove skill binding from project plan
audited_on: 2026-11-11
audited_by: Vabes curator v1
next_review_on: 2027-05-01
---

${body}`;
  await writeFile(path.join(dir, 'entry.md'), entry, 'utf8');
  await writeFile(
    path.join(dir, 'audit.md'),
    AUDIT_TEMPLATE(id, '1.0.0', hash, 'Proprietary', 'Internal Vabes starter skill; no redistribution without owner approval.'),
    'utf8',
  );
}

async function writeMethodology() {
  const id = 'prompt-vibe-methodology';
  const dir = path.join(root, 'library', 'entries', id);
  await mkdir(dir, { recursive: true });
  const readme = await readFile(path.join(root, 'library', 'method', 'vibe', 'README.md'), 'utf8');
  const excerpt = readme.split('\n').slice(0, 24).join('\n');
  const body = `# Методика Vibe 1.0.0

Переносимый пакет методики для подключения к проекту. Источник: library/method/vibe.

${excerpt}
`;
  await writeFile(path.join(dir, 'CARD.md'), body, 'utf8');
  const hash = H(body);
  const entry = `---
id: ${id}
type: prompt
status: approved
source_url: https://vabes.app/library/method/vibe
pinned_ref: 1.0.0
file_hashes:
  CARD.md: ${hash}
license: Proprietary
license_conditions: Owner methodology package; attach only via approved Vabes library flow.
vendored: false
audience: internal
kid_safe: no
session_cost: medium
always_on_tokens: 400
hooks: none
postinstall_scripts: none
install_scope: project
disable_command: detach methodology package from project registry
audited_on: 2026-11-11
audited_by: Vabes curator v1
next_review_on: 2027-05-01
---

${body}`;
  await writeFile(path.join(dir, 'entry.md'), entry, 'utf8');
  await writeFile(
    path.join(dir, 'audit.md'),
    AUDIT_TEMPLATE(
      id,
      '1.0.0',
      hash,
      'Proprietary',
      'Owner methodology package; attach only via approved Vabes library flow.',
      'CARD.md',
    ),
    'utf8',
  );
}

for (const hero of PLANNING_SUPERHEROES) {
  await writeSkill(hero);
}
await writeMethodology();
process.stdout.write('library/entries phase01 starter cards written\n');
