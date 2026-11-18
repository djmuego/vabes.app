import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(appDir, 'index.html'), 'utf8');

test('registry list offers remove only for user-sourced projects', () => {
  assert.match(html, /if\(project\.source==='user'\)addButton\(projectText\('Убрать из табло'/);
  assert.match(html, /badge\.textContent=project\.source==='user'\?projectText\('Твой проект'/);
});

function projectSettingsFunctions() {
  const start = html.indexOf('function formatProjectFolderChangeWarning');
  const end = html.indexOf('async function saveProjectWizard', start);
  assert.ok(start >= 0 && end > start, 'wizard settings functions exist');
  return html.slice(start, end);
}

test('formatProjectFolderChangeWarning lists empty and detailed warnings', () => {
  const LANG = 'ru';
  const projectText = (ru) => ru;
  const ctx = vm.createContext({ projectText, LANG });
  vm.runInContext(`${projectSettingsFunctions()}\nthis.format = formatProjectFolderChangeWarning;`, ctx);
  const format = ctx.format;
  assert.equal(format([]), '');
  const text = format([
    { kind: 'legacy-cycle', n: 1, name: 'Legacy', folder: 'D:\\old\\lane', launcher: 'D:\\old\\lane\\go.cmd' },
    { kind: 'user-cycle', n: 1000, name: 'Agent', folder: 'D:\\old\\agent', launcher: 'D:\\old\\agent\\go.cmd' },
  ]);
  assert.match(text, /Цикл №1: Legacy/);
  assert.match(text, /D:\\old\\lane/);
  assert.match(text, /Агент №1000: Agent/);
  assert.match(text, /D:\\old\\agent\\go\.cmd/);
});

test('project edit click opens the wizard without opening the workspace', () => {
  const calls = [];
  const handler = html.match(/const pedit=t\.closest\('\[data-project-edit\]'\); if\(pedit\)\{e\.stopPropagation\(\);void openProjectWizard\('edit',pedit\.dataset\.projectEdit\);return\}/);
  assert.ok(handler, 'project edit click handler exists');
  const context = vm.createContext({
    openProjectWizard: (mode, key) => { calls.push({ mode, key }); },
    openProjectWorkspace: () => { calls.push('workspace'); },
  });
  const target = { dataset: { projectEdit: 'vabes' } };
  const e = { stopPropagation() {} };
  const t = { closest(sel) { return sel === '[data-project-edit]' ? target : null; } };
  vm.runInContext(`(function (e, t) { ${handler[0]} })`, context).call(context, e, t);
  assert.deepEqual(calls, [{ mode: 'edit', key: 'vabes' }]);
});