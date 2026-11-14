import { createHash } from 'node:crypto';
import { readFile, readdir, lstat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// This intentionally supports only a small, unambiguous YAML front-matter subset.
const FIELDS = ['id', 'type', 'status', 'source_url', 'pinned_ref', 'file_hashes', 'license', 'license_conditions', 'vendored', 'audience', 'kid_safe', 'session_cost', 'always_on_tokens', 'hooks', 'postinstall_scripts', 'install_scope', 'disable_command', 'audited_on', 'audited_by', 'next_review_on'];
const TYPES = new Set(['skill', 'mcp', 'plugin', 'prompt', 'mod']);
const STATUSES = new Set(['quarantine', 'audited', 'approved', 'deprecated']);
const AUDIENCES = new Set(['learners', 'teachers', 'internal']);
const COSTS = new Set(['low', 'medium', 'high']);
const SCOPES = new Set(['project', 'global']);
const AUDIT_HEADINGS = ['provenance', 'license', 'code read', 'network/secrets/delete/hooks', 'prompt-injection check', 'data collected', 'kid safety', 'verdict', 'conditions'];
const KID_CHECKS = [
  ['Account/sign-up/email/social profile required', 'no'],
  ['Learner personal data collected/sent/stored', 'no'],
  ['Analytics/tracking', 'no'],
  ['Mandatory third-party service gate', 'no'],
  ['Ads/referrals/monetization hooks', 'no'],
  ['Stranger chat/community', 'no'],
  ['Human age-appropriateness review', 'yes'],
];
const VENDOR_LICENSES = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'CC0-1.0']);
const SHA256 = /^[a-fA-F0-9]{64}$/;
const COMMIT = /^(?:[a-fA-F0-9]{40}|[a-fA-F0-9]{64})$/;
const VERSION = /^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z][0-9A-Za-z.-]*)?(?:\+[0-9A-Za-z][0-9A-Za-z.-]*)?$/;

function fail(message) { throw new Error(message); }
function scalar(value, label) {
  const trimmed = value.trim();
  if (!trimmed || /^[>|[&*!]/.test(trimmed)) fail(`${label}: unsupported or empty scalar`);
  if (trimmed.startsWith('"') || trimmed.startsWith("'")) {
    const quote = trimmed[0];
    if (!trimmed.endsWith(quote) || trimmed.length < 2) fail(`${label}: unclosed quote`);
    const inner = trimmed.slice(1, -1);
    if (quote === '"') {
      try { return JSON.parse(trimmed); } catch { fail(`${label}: invalid JSON-style quoted scalar`); }
    }
    return inner.replace(/''/g, "'");
  }
  if (/[#{}\[\]]/.test(trimmed)) fail(`${label}: quote special characters`);
  return trimmed;
}
function safeRelative(file, label) {
  if (!file || file.includes('\\') || file.startsWith('/') || file.split('/').some((part) => !part || part === '.' || part === '..') || /[:*?"<>|\r\n]/.test(file)) fail(`${label}: invalid relative path`);
  return file;
}
function hashPairs(raw, label) {
  const result = new Map();
  for (const [rawPath, rawHash] of raw) {
    const file = safeRelative(scalar(rawPath, label), label);
    const hash = scalar(rawHash, label).toLowerCase();
    if (!SHA256.test(hash) || result.has(file)) fail(`${label}: duplicate path or invalid SHA256`);
    result.set(file, hash);
  }
  if (!result.size) fail(`${label}: at least one hash is required`);
  return result;
}
function flowHashMap(value, label) {
  const body = value.slice(1, -1).trim();
  if (!body) fail(`${label}: empty map`);
  const pairs = [];
  // Paths and hashes cannot contain commas under the supported subset.
  for (const part of body.split(',')) {
    const match = part.trim().match(/^([^:]+):\s*(.+)$/);
    if (!match) fail(`${label}: invalid flow-map pair`);
    pairs.push([match[1].trim(), match[2].trim()]);
  }
  return hashPairs(pairs, label);
}
export function parseEntryFrontMatter(source, label = 'entry.md') {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  if (lines[0] !== '---') fail(`${label}: front matter must start on line 1`);
  const end = lines.indexOf('---', 1);
  if (end < 0) fail(`${label}: front matter is not closed`);
  const data = new Map();
  let hashes = null;
  for (let index = 1; index < end; index++) {
    const line = lines[index];
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (/^[ \t]/.test(line)) {
      if (data.get('file_hashes') !== '' || hashes === null) fail(`${label}: unexpected indentation at line ${index + 1}`);
      const match = line.match(/^  ([^:]+):\s*(.+)$/);
      if (!match) fail(`${label}: invalid file_hashes mapping at line ${index + 1}`);
      hashes.push([match[1], match[2]]);
      continue;
    }
    const match = line.match(/^([a-z_]+):(?:\s*(.*))?$/);
    if (!match || !FIELDS.includes(match[1]) || data.has(match[1])) fail(`${label}: unknown, duplicate or malformed field at line ${index + 1}`);
    const [, key, raw = ''] = match;
    data.set(key, raw);
    if (key === 'file_hashes') hashes = [];
  }
  for (const key of FIELDS) if (!data.has(key)) fail(`${label}: missing ${key}`);
  const entry = Object.fromEntries([...data].filter(([key]) => key !== 'file_hashes').map(([key, value]) => [key, scalar(value, `${label}:${key}`)]));
  const rawHashes = data.get('file_hashes').trim();
  entry.file_hashes = rawHashes.startsWith('{') && rawHashes.endsWith('}')
    ? flowHashMap(rawHashes, `${label}:file_hashes`)
    : rawHashes === '' ? hashPairs(hashes, `${label}:file_hashes`) : fail(`${label}: file_hashes must be an indented or flow map`);
  return { entry, body: lines.slice(end + 1).join('\n').trim() };
}
function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}
function validateEntry(entry, dirName) {
  if (!/^(skill|mcp|plugin|prompt|mod)-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.id) || entry.id !== dirName || !TYPES.has(entry.type) || !entry.id.startsWith(`${entry.type}-`)) fail(`${dirName}: invalid id/type`);
  if (!STATUSES.has(entry.status)) fail(`${dirName}: invalid status`);
  let url;
  try { url = new URL(entry.source_url); } catch { fail(`${dirName}: invalid source_url`); }
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) fail(`${dirName}: source_url must be HTTPS without credentials`);
  if (!COMMIT.test(entry.pinned_ref) && !VERSION.test(entry.pinned_ref)) fail(`${dirName}: pinned_ref must be a full commit SHA or exact package version`);
  if (!AUDIENCES.has(entry.audience) || !['yes', 'no'].includes(entry.kid_safe) || !COSTS.has(entry.session_cost) || !SCOPES.has(entry.install_scope) || !['true', 'false'].includes(entry.vendored)) fail(`${dirName}: invalid enum field`);
  if (!validDate(entry.audited_on) || !validDate(entry.next_review_on) || entry.next_review_on < entry.audited_on) fail(`${dirName}: invalid audit dates`);
  if (!entry.license || !entry.license_conditions || !entry.audited_by || !entry.disable_command || /[\r\n]/.test(entry.license_conditions) || /[\r\n]/.test(entry.disable_command)) fail(`${dirName}: missing or multiline audit identity, license conditions or disable command`);
  if (!/^(?:0|[1-9]\d*)$/.test(entry.always_on_tokens) || !Number.isSafeInteger(Number(entry.always_on_tokens))) fail(`${dirName}: always_on_tokens must be a nonnegative integer`);
  const hooks = entry.hooks === 'none' ? [] : entry.hooks.split(';').map((hook) => hook.trim());
  if (hooks.some((hook) => !/^[a-z][a-z0-9_-]*@[a-z][a-z0-9_-]*$/.test(hook)) || (entry.hooks !== 'none' && !hooks.length) || new Set(hooks).size !== hooks.length) fail(`${dirName}: hooks must be none or unique event@frequency pairs separated by semicolons`);
  if (hooks.some((hook) => hook.endsWith('@every_prompt')) && entry.session_cost !== 'high') fail(`${dirName}: every-prompt hooks require high session_cost`);
  if (entry.postinstall_scripts !== 'none' && (!entry.postinstall_scripts.trim() || /[\r\n]/.test(entry.postinstall_scripts))) fail(`${dirName}: postinstall_scripts must be none or exact one-line commands`);
}
function parseAudit(source, id) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const sections = new Map();
  let active = null;
  for (const line of lines) {
    const match = line.match(/^##\s+(.+?)\s*$/);
    if (match) {
      active = match[1].toLowerCase();
      if (!AUDIT_HEADINGS.includes(active) || sections.has(active)) fail(`${id}: unknown or duplicate audit section`);
      sections.set(active, []);
    } else if (active) sections.get(active).push(line);
  }
  for (const heading of AUDIT_HEADINGS) if (!sections.get(heading)?.join('').trim()) fail(`${id}: missing or empty audit section ${heading}`);
  return Object.fromEntries([...sections].map(([key, value]) => [key, value.join('\n').trim()]));
}
function ensureNoSecrets(text, id) {
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:ghp_|github_pat_|xox[baprs]-|sk-proj-|sk-live-)[A-Za-z0-9_-]{8,}/i.test(text)) fail(`${id}: credential-like material in catalog metadata`);
}
function validateAudit(audit, entry) {
  const id = entry.id;
  const verdict = audit.verdict.match(/^(safe|suspicious|dangerous)\b/i)?.[1]?.toLowerCase();
  if (verdict !== 'safe') fail(`${id}: approved entry requires a safe verdict`);
  if (!audit.provenance.split('\n').some((line) => /^Pinned ref:\s*(.+)\s*$/i.test(line.trim()) && line.trim().replace(/^Pinned ref:\s*/i, '') === entry.pinned_ref)) fail(`${id}: audit pinned ref differs from entry`);
  const licenseLine = audit.license.split('\n').some((line) => new RegExp(`^License:\\s*${entry.license.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i').test(line.trim()));
  if (!licenseLine) fail(`${id}: audit license differs from entry`);
  if (!audit.license.split('\n').some((line) => line.trim() === `Conditions: ${entry.license_conditions}`)) fail(`${id}: audit license conditions differ from entry`);
  const reviewed = new Map();
  for (const line of audit['code read'].split('\n')) {
    const match = line.trim().match(/^-\s+([^:]+):\s*([a-fA-F0-9]{64})$/);
    if (match) reviewed.set(match[1].trim(), match[2].toLowerCase());
  }
  for (const [file, hash] of entry.file_hashes) if (reviewed.get(file) !== hash) fail(`${id}: audit does not match recorded hash for ${file}`);
  if (entry.audience === 'learners' && entry.kid_safe === 'yes') {
    for (const [label, expected] of KID_CHECKS) {
      if (!audit['kid safety'].split('\n').some((line) => line.trim() === `${label}: ${expected}`)) fail(`${id}: kid safety checklist missing ${label}: ${expected}`);
    }
  }
}
async function regularFile(file, label) {
  const stat = await lstat(file).catch(() => null);
  if (!stat?.isFile() || stat.isSymbolicLink()) fail(`${label}: missing or non-regular file`);
}
async function validateVendor(root, entry) {
  if (entry.vendored !== 'true') return;
  if (!VENDOR_LICENSES.has(entry.license)) fail(`${entry.id}: vendoring permission is not established by recorded license`);
  if (!entry.file_hashes.has('LICENSE')) fail(`${entry.id}: LICENSE must be hashed`);
  for (const [file, hash] of entry.file_hashes) {
    const segments = file.split('/');
    let cursor = root;
    for (const segment of segments.slice(0, -1)) {
      cursor = path.join(cursor, segment);
      const stat = await lstat(cursor).catch(() => null);
      if (!stat?.isDirectory() || stat.isSymbolicLink()) fail(`${entry.id}: unsafe vendored path`);
    }
    cursor = path.join(cursor, segments.at(-1));
    await regularFile(cursor, `${entry.id}:${file}`);
    const bytes = await readFile(cursor);
    if (!bytes.length || createHash('sha256').update(bytes).digest('hex') !== hash) fail(`${entry.id}: vendored file hash differs for ${file}`);
  }
}
function tableCells(line) { return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim()); }
function parseStack(source, name, approved) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const headerIndex = lines.findIndex((line) => line.trim().startsWith('|') && tableCells(line).join('|').toLowerCase() === 'entry_id|pinned_ref|purpose');
  if (headerIndex < 0 || !/^\|?\s*:?-{3,}:?\s*\|\s*:?-{3,}:?\s*\|\s*:?-{3,}:?\s*\|?$/.test(lines[headerIndex + 1]?.trim() ?? '')) fail(`${name}: expected entry_id | pinned_ref | purpose table`);
  const ids = new Set();
  let count = 0;
  let index = headerIndex + 2;
  for (; index < lines.length && lines[index].trim().startsWith('|'); index++) {
    const cells = tableCells(lines[index]);
    if (cells.length !== 3) fail(`${name}: malformed stack row`);
    const [id, pin, purpose] = cells;
    if (!approved.has(id) || ids.has(id) || approved.get(id).pinned_ref !== pin || !purpose || /https?:\/\/|\[[^\]]+\]\(/i.test(purpose)) fail(`${name}: unapproved, duplicate, unpinned or loose stack member`);
    ids.add(id);
    count++;
  }
  if (!count) fail(`${name}: stack is empty`);
  for (const [lineIndex, line] of lines.entries()) {
    if (lineIndex >= headerIndex && lineIndex < index) continue;
    if (/https?:\/\/|\[[^\]]+\]\(|^\s*\|/.test(line)) fail(`${name}: loose link or extra table outside exact stack membership`);
  }
  return { name: path.basename(name, '.md'), entries: [...ids] };
}
async function children(dir) {
  const result = await readdir(dir, { withFileTypes: true }).catch((error) => error.code === 'ENOENT' ? [] : Promise.reject(error));
  return result.sort((a, b) => a.name.localeCompare(b.name, 'en'));
}
function markdown(value) { return String(value).replace(/[|\r\n]/g, ' ').replace(/([\\`*_[\]<>])/g, '\\$1'); }
function renderIndex(approved, stacks) {
  const rows = [...approved.values()].sort((a, b) => a.id.localeCompare(b.id, 'en'));
  const lines = ['# Проверенная библиотека Vabes', '', 'Этот файл создаётся командой `node tools/build-library-index.mjs`. Записи добавляются только после аудита; черновики и карантин здесь не показываются.', ''];
  if (!rows.length) lines.push('Проверенных записей пока нет.', '');
  else {
    lines.push('| Запись | Тип | Версия | Лицензия | Доступ | Для учеников | Контекст | Следующая проверка |', '| --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const entry of rows) lines.push(`| [${markdown(entry.id)}](entries/${entry.id}/entry.md) | ${entry.type} | ${markdown(entry.pinned_ref)} | ${markdown(entry.license)} | ${entry.audience} | ${entry.audience === 'learners' && entry.kid_safe === 'yes' ? 'да' : 'нет'} | ${entry.session_cost} · ${entry.always_on_tokens} токенов всегда | ${entry.next_review_on} |`);
    lines.push('');
  }
  lines.push('## Стэки', '');
  if (!stacks.length) lines.push('Проверенных стэков пока нет.', '');
  else {
    lines.push('| Стэк | Записи |', '| --- | --- |');
    for (const stack of stacks.sort((a, b) => a.name.localeCompare(b.name, 'en'))) lines.push(`| [${markdown(stack.name)}](stacks/${stack.name}.md) | ${stack.entries.map(markdown).join(', ')} |`);
    lines.push('');
  }
  return `${lines.join('\n').trimEnd()}\n`;
}
export async function buildLibraryIndex(root) {
  const library = path.join(root, 'library');
  const approved = new Map();
  for (const dirent of await children(path.join(library, 'entries'))) {
    if (!dirent.isDirectory()) { if (dirent.name !== 'README.md') fail(`entries/${dirent.name}: expected a real directory`); else continue; }
    const folder = path.join(library, 'entries', dirent.name);
    const file = path.join(folder, 'entry.md');
    await regularFile(file, `${dirent.name}:entry.md`);
    const source = await readFile(file, 'utf8');
    // Drafts are not published. A malformed draft cannot be promoted by accident.
    const statusLines = source.match(/^status:\s*(\S+)\s*$/gm) ?? [];
    if (statusLines.length !== 1) fail(`${dirent.name}: missing or ambiguous status`);
    const status = statusLines[0].replace(/^status:\s*/, '').trim();
    if (!STATUSES.has(status)) fail(`${dirent.name}: invalid status`);
    if (status !== 'approved') continue;
    const { entry, body } = parseEntryFrontMatter(source, `${dirent.name}:entry.md`);
    validateEntry(entry, dirent.name);
    if (entry.status !== 'approved' || !body) fail(`${dirent.name}: approved entry needs description`);
    ensureNoSecrets(source, dirent.name);
    if (approved.has(entry.id)) fail(`${entry.id}: duplicate approved id`);
    const auditFile = path.join(folder, 'audit.md');
    await regularFile(auditFile, `${entry.id}:audit.md`);
    const auditSource = await readFile(auditFile, 'utf8');
    ensureNoSecrets(auditSource, entry.id);
    validateAudit(parseAudit(auditSource, entry.id), entry);
    await validateVendor(folder, entry);
    approved.set(entry.id, entry);
  }
  const stacks = [];
  for (const dirent of await children(path.join(library, 'stacks'))) {
    if (dirent.name === 'README.md') continue;
    if (!dirent.isFile() || !/^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(dirent.name)) fail(`stacks/${dirent.name}: invalid stack file`);
    stacks.push(parseStack(await readFile(path.join(library, 'stacks', dirent.name), 'utf8'), dirent.name, approved));
  }
  return { content: renderIndex(approved, stacks), approved: [...approved.values()], learnerEntries: [...approved.values()].filter((entry) => entry.audience === 'learners' && entry.kid_safe === 'yes'), stacks };
}
export async function runLibraryIndex({ root, check = false }) {
  const target = path.join(root, 'library', 'INDEX.md');
  const { content } = await buildLibraryIndex(root);
  if (check) {
    const actual = await readFile(target, 'utf8').catch((error) => error.code === 'ENOENT' ? null : Promise.reject(error));
    if (actual !== content) fail('library/INDEX.md differs from generated content; run node tools/build-library-index.mjs');
  } else await writeFile(target, content, 'utf8');
  return content;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  if (args.some((arg) => arg !== '--check')) fail('Usage: node tools/build-library-index.mjs [--check]');
  runLibraryIndex({ root: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), check })
    .then(() => process.stdout.write(`library/INDEX.md ${check ? 'matches' : 'generated'}\n`))
    .catch((error) => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
}
