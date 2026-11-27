import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { stripModuleSyntax } from '../../tools/build-project-plan-launch.mjs';

test('stripModuleSyntax removes a multi-line import statement', () => {
  const source = `import {
  PROJECT_NAV_V2_SECTIONS,
  resolveLegacyProjectSub,
  nextActions,
} from './project-nav-model.mjs';

export const PROJECT_NAV_CHAT = 1;
`;
  const stripped = stripModuleSyntax(source);
  assert.doesNotMatch(stripped, /\bimport\b/);
  assert.doesNotMatch(stripped, /from ['"]\.\/project-nav-model\.mjs['"]/);
  assert.match(stripped, /const PROJECT_NAV_CHAT = 1;/);
});

test('stripModuleSyntax removes export-reexport from project-nav-model', () => {
  const source = `export { projectNavModel, nextActions } from './project-nav-model.mjs';\nconst Y = 2;\n`;
  const stripped = stripModuleSyntax(source);
  assert.doesNotMatch(stripped, /project-nav-model/);
  assert.match(stripped, /const Y = 2;/);
});

test('stripModuleSyntax preserves exported declarations before a re-export', () => {
  const source = `export const PROJECT_NAV_CHAT = Object.freeze({ id: 'chat' });\nexport { projectNavModel } from './project-nav-model.mjs';\nexport const PROJECT_WORKSPACE_NAV = Object.freeze([PROJECT_NAV_CHAT]);\n`;
  const stripped = stripModuleSyntax(source);
  assert.match(stripped, /const PROJECT_NAV_CHAT = Object\.freeze/);
  assert.match(stripped, /const PROJECT_WORKSPACE_NAV = Object\.freeze\(\[PROJECT_NAV_CHAT\]\)/);
  assert.doesNotMatch(stripped, /project-nav-model/);
  assert.doesNotThrow(() => new vm.Script(stripped));
});

test('multiline import tail regression is caught by the strip acceptance check', () => {
  const source = `import {\n  PROJECT_NAV_V2_SECTIONS,\n  resolveLegacyProjectSub,\n} from './project-nav-model.mjs';\n\nexport const PROJECT_NAV_CHAT = 1;\n`;
  const assertValidStrip = (output) => {
    assert.doesNotMatch(output, /project-nav-model/);
    assert.doesNotThrow(() => new vm.Script(output));
  };

  const stripped = stripModuleSyntax(source);
  assertValidStrip(stripped);
  assert.match(stripped, /const PROJECT_NAV_CHAT = 1;/);

  const multilineTailMutation = source.replace(/^import\s+\{[^\n]*\n/, '');
  assert.throws(() => assertValidStrip(multilineTailMutation));
});
