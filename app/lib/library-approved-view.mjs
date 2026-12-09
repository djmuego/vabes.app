import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { buildLibraryIndex, parseEntryFrontMatter } from '../../tools/build-library-index.mjs';

// Access is cumulative: teachers also see learner entries; internal sees all approved entries.
const AUDIENCE_ACCESS = {
  learners: new Set(['learners']),
  teachers: new Set(['learners', 'teachers']),
  internal: new Set(['learners', 'teachers', 'internal']),
};
const CONTACT_OR_SECRET = /https?:\/\/|www\.|mailto:|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\d\s().-]{8,}\d)|(?:^|[\/\\])quarantine(?:[\/\\]|$)|\b(?:api[_-]?key|password|passphrase|secret|token)\s*[:=]\s*\S+|(?:ghp_|github_pat_|xox[baprs]-|sk-proj-|sk-live-)[a-z0-9_-]{8,}/i;
const SENSITIVE_METADATA = /[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\d\s().-]{8,}\d)|(?:^|[\/\\])quarantine(?:[\/\\]|$)|\b(?:api[_-]?key|password|passphrase|secret|token)\s*[:=]\s*\S+|(?:ghp_|github_pat_|xox[baprs]-|sk-proj-|sk-live-)[a-z0-9_-]{8,}/i;

function safePlainText(value) {
  if (CONTACT_OR_SECRET.test(value)) return '';
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/!?\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function summary(markdown, fallbackTitle) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const heading = lines.find((line) => /^#\s+/.test(line));
  const title = safePlainText(heading?.replace(/^#\s+/, '') ?? '') || fallbackTitle;
  const paragraphs = markdown.split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter((part) => part && !/^#|^\||^```/.test(part));
  const description = paragraphs.map(safePlainText).find(Boolean) ?? '';
  const purpose = description.split(/(?<=[.!?])\s/u)[0] ?? '';
  return { title, purpose, description };
}

function sourceUrl(value) {
  const parsed = new URL(value);
  const decoded = decodeURIComponent(value);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || SENSITIVE_METADATA.test(decoded) || /(?:token|secret|password|key|auth|signature|session|code)=/i.test(decodeURIComponent(parsed.search))) {
    throw new Error('Approved Library source URL is unsuitable for the view');
  }
  return value;
}

function publicMetadata(value, id) {
  if (SENSITIVE_METADATA.test(value) || /[\r\n<>]/.test(value)) throw new Error(`Approved Library entry ${id} has unsuitable public metadata`);
  return value;
}

function tableCells(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
}

async function viewStack(root, validatedStack, allowed) {
  const source = await readFile(path.join(root, 'library', 'stacks', `${validatedStack.name}.md`), 'utf8');
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const header = lines.findIndex((line) => line.trim().startsWith('|') && tableCells(line).join('|').toLowerCase() === 'entry_id|pinned_ref|purpose');
  if (header < 0) throw new Error(`Validated stack ${validatedStack.name} changed while building view`);
  const members = [];
  for (let i = header + 2; i < lines.length && lines[i].trim().startsWith('|'); i++) {
    const [id, pinnedRef, rawPurpose] = tableCells(lines[i]);
    if (!allowed.has(id) || allowed.get(id).pinnedRef !== pinnedRef) return null;
    const purpose = safePlainText(rawPurpose);
    if (!purpose) return null;
    members.push({ id, pinnedRef, purpose });
  }
  if (!members.length || members.map((member) => member.id).join('\0') !== validatedStack.entries.join('\0')) return null;
  const beforeTable = lines.slice(0, header).join('\n');
  const { title, description } = summary(beforeTable, validatedStack.name);
  return { id: validatedStack.name, title, description, members };
}

/** Read-only, allowlisted projection. No audit body or local catalog path is returned. */
export async function buildLibraryApprovedView({ root, audience = 'learners' }) {
  if (!AUDIENCE_ACCESS[audience]) throw new Error('Unknown Library audience');
  const validated = await buildLibraryIndex(root);
  const entries = [];
  for (const entry of validated.approved) {
    if (!AUDIENCE_ACCESS[audience].has(entry.audience)) continue;
    if (audience === 'learners' && entry.kid_safe !== 'yes') continue;
    const source = await readFile(path.join(root, 'library', 'entries', entry.id, 'entry.md'), 'utf8');
    const { entry: current, body } = parseEntryFrontMatter(source, `${entry.id}:entry.md`);
    const metadataChanged = Object.keys(entry).some((key) => key !== 'file_hashes' && current[key] !== entry[key]);
    const hashesChanged = current.file_hashes.size !== entry.file_hashes.size || [...entry.file_hashes].some(([file, hash]) => current.file_hashes.get(file) !== hash);
    if (metadataChanged || hashesChanged) throw new Error(`Approved Library entry ${entry.id} changed while building view`);
    for (const value of [entry.license, entry.license_conditions, entry.postinstall_scripts, entry.disable_command]) publicMetadata(value, entry.id);
    const { title, purpose, description } = summary(body, entry.id);
    entries.push({
      id: entry.id,
      type: entry.type,
      title,
      purpose,
      description,
      pinnedRef: entry.pinned_ref,
      sourceUrl: sourceUrl(entry.source_url),
      license: publicMetadata(entry.license, entry.id),
      licenseConditions: publicMetadata(entry.license_conditions, entry.id),
      audience: entry.audience,
      kidSafe: entry.kid_safe === 'yes',
      sessionCost: entry.session_cost,
      alwaysOnTokens: Number(entry.always_on_tokens),
      hooks: entry.hooks === 'none' ? [] : entry.hooks.split(';').map((hook) => hook.trim()),
      installScope: entry.install_scope,
      postinstallScripts: publicMetadata(entry.postinstall_scripts, entry.id),
      disableCommand: publicMetadata(entry.disable_command, entry.id),
      auditedOn: entry.audited_on,
      nextReviewOn: entry.next_review_on,
    });
  }
  entries.sort((a, b) => a.id.localeCompare(b.id, 'en'));
  const allowed = new Map(entries.map((entry) => [entry.id, entry]));
  const stacks = (await Promise.all(validated.stacks.map((stack) => viewStack(root, stack, allowed))))
    .filter(Boolean)
    .sort((a, b) => a.id.localeCompare(b.id, 'en'));
  return { audience, entries, stacks, empty: entries.length === 0 };
}
