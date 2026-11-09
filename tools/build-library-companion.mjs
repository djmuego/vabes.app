/** Embeds app/lib/library-companion.mjs into index.html for the stack library page. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { assertNoScriptNesting } from '../app/lib/script-nesting.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.join(root, 'app', 'lib', 'library-companion.mjs');
const htmlPath = path.join(root, 'app', 'index.html');
const markerStart = '<!-- VABES_LIBRARY_COMPANION_START -->';
const markerEnd = '<!-- VABES_LIBRARY_COMPANION_END -->';

function companionSnippet(companionJs) {
  return `${markerStart}
<script>
${companionJs}
</script>
${markerEnd}`;
}

/** Close/resume surrounding inline script blocks so companion is not nested inside another script. */
export function ensureLibraryCompanionScriptBoundaries(html) {
  const start = html.indexOf(markerStart);
  const end = html.indexOf(markerEnd);
  if (start === -1 || end === -1) return html;
  const endPos = end + markerEnd.length;
  let before = html.slice(0, start).replace(/\s+$/, '');
  let after = html.slice(endPos).replace(/^\s+/, '');
  if (!before.endsWith('</script>')) {
    before += '\n</script>\n';
  }
  if (!after.startsWith('<script')) {
    after = `<script>\n${after}`;
  }
  return `${before}\n${html.slice(start, endPos)}\n${after}`;
}

export function embedLibraryCompanionInHtml(html, companionJs) {
  const snippet = companionSnippet(companionJs);
  let out = String(html ?? '');
  const start = out.indexOf(markerStart);
  const end = out.indexOf(markerEnd);
  if (start === -1 || end === -1) {
    const anchor = 'const STACK_LIB_TEXT=';
    const pos = out.indexOf(anchor);
    if (pos === -1) throw new Error('STACK_LIB_TEXT anchor not found');
    const before = out.slice(0, pos).replace(/\s+$/, '');
    const after = out.slice(pos);
    const needsClose = !before.endsWith('</script>');
    out =
      before +
      (needsClose ? '\n</script>\n\n' : '\n') +
      snippet +
      '\n<script>\n' +
      after;
  } else {
    out = out.slice(0, start) + snippet + out.slice(end + markerEnd.length);
    out = ensureLibraryCompanionScriptBoundaries(out);
  }
  assertNoScriptNesting(out);
  return out;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const source = fs.readFileSync(sourcePath, 'utf8').replace(/^export /gm, '');
  const html = embedLibraryCompanionInHtml(fs.readFileSync(htmlPath, 'utf8'), source);
  fs.writeFileSync(htmlPath, html);
  console.log('Embedded library companion in index.html');
}
