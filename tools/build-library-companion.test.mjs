import assert from 'node:assert/strict';
import test from 'node:test';
import { embedLibraryCompanionInHtml, ensureLibraryCompanionScriptBoundaries } from './build-library-companion.mjs';
import { scriptNestingProblems } from '../app/lib/script-nesting.mjs';

const markerStart = '<!-- VABES_LIBRARY_COMPANION_START -->';
const markerEnd = '<!-- VABES_LIBRARY_COMPANION_END -->';

test('library companion embed closes and resumes inline script', () => {
  const html = `<html><body><script>
const BATCH_UI=1;
const STACK_LIB_TEXT={};
</script></body></html>`;
  const out = embedLibraryCompanionInHtml(
    html.replace('const STACK_LIB_TEXT', `${markerStart}<script>const X=1;</script>${markerEnd}\nconst STACK_LIB_TEXT`),
    'const COMPANION=1;',
  );
  assert.equal(scriptNestingProblems(out).length, 0);
  assert.match(out, /\/script>\s*\n<!-- VABES_LIBRARY_COMPANION_START -->/);
  assert.match(out, /<!-- VABES_LIBRARY_COMPANION_END -->\s*\n<script>\s*\nconst STACK_LIB_TEXT/);
});

test('ensureLibraryCompanionScriptBoundaries repairs nested companion block', () => {
  const broken = `<script>\na();\n${markerStart}\n<script>\nb();\n</script>\n${markerEnd}\nconst STACK_LIB_TEXT={};\n</script>`;
  const fixed = ensureLibraryCompanionScriptBoundaries(broken);
  assert.equal(scriptNestingProblems(fixed).length, 0);
});
