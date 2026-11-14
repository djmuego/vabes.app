/** AUD-01 review: surgical index.html patches only (no UI bundle rebuild). */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'app', 'index.html');

function replaceCounted(html, from, to, count, label) {
  const n = html.split(from).length - 1;
  if (n !== count) throw new Error(`${label}: expected ${count} matches, got ${n}`);
  return html.split(from).join(to);
}

let html = fs.readFileSync(htmlPath, 'utf8');

html = replaceCounted(
  html,
  "const PLANNING_DEFAULT_ARCHITECT_CHANNEL = 'codex';",
  "const PLANNING_DEFAULT_ARCHITECT_CHANNEL = 'claude';",
  2,
  'PLANNING_DEFAULT_ARCHITECT_CHANNEL',
);

const clipHelpers = `const OWL_PLANNING_HISTORY_MAX_CHARS = 4000;
function clipPlanningHistoryText(text, maxChars = OWL_PLANNING_HISTORY_MAX_CHARS) {
  if (typeof text !== 'string') return '';
  return text.length > maxChars ? text.slice(0, maxChars) : text;
}
function clipPlanningHistoryRows(rows, maxChars = OWL_PLANNING_HISTORY_MAX_CHARS) {
  return (Array.isArray(rows) ? rows : []).map(row => {
    if (!row || typeof row !== 'object') return row;
    const next = { ...row };
    if (typeof next.text === 'string') next.text = clipPlanningHistoryText(next.text, maxChars);
    return next;
  });
}
`;

const ctxAnchor = 'function planningContextRows(messages, limit, compact) {';
const ctxCount = html.split(ctxAnchor).length - 1;
if (ctxCount !== 1) throw new Error(`planningContextRows anchor: expected 1, got ${ctxCount}`);
html = html.replace(ctxAnchor, clipHelpers + ctxAnchor);

const oldReturn =
  '  return boundary >= 0 ? [{ role: \'user\', text: compact.summary, contextSummary: true }, ...recent] : recent;';
const newReturn = `  const rows = boundary >= 0 ? [{ role: 'user', text: compact.summary, contextSummary: true }, ...recent] : recent;
  return clipPlanningHistoryRows(rows);`;
html = replaceCounted(html, oldReturn, newReturn, 1, 'planningContextRows return');

html = replaceCounted(
  html,
  "const activeProvider=threadId==='architect'?(selectedProvider||'codex'):selectedProvider;",
  'const activeProvider=selectedProvider||undefined;',
  1,
  'activeProvider',
);

fs.writeFileSync(htmlPath, html, 'utf8');
execSync('node tools/build-planning-owl-request.mjs', { cwd: root, stdio: 'inherit' });
console.log('AUD-01 index patches applied');