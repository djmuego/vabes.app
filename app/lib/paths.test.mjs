import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { defaultOwlDir, parentOfCodeRoot, resolveVabesPaths } from './paths.mjs';

test('resolveVabesPaths defaults owl and logs under state', () => {
  const appDir = 'C:\\repo\\app';
  const env = { LOCALAPPDATA: 'C:\\Users\\x\\AppData\\Local' };
  const p = resolveVabesPaths({ appDir, env, workspace: {}, runtime: {} });
  assert.equal(p.codeRoot, path.resolve('C:\\repo'));
  assert.equal(p.owlDir, path.join(env.LOCALAPPDATA, 'Vabes'));
  assert.equal(p.stateRoot, p.owlDir);
  assert.equal(p.logsDir, path.join(p.stateRoot, 'logs'));
  assert.deepEqual(p.toolDirs, []);
});

test('resolveVabesPaths honors LOGS_ROOT and projectsRoot', () => {
  const p = resolveVabesPaths({
    appDir: '/repo/app',
    env: { LOGS_ROOT: '/custom/logs' },
    workspace: { projectsRoot: '/projects' },
  });
  assert.equal(p.logsDir, path.resolve('/custom/logs'));
  assert.equal(p.projectsRoot, '/projects');
});

test('resolveVabesPaths uses projectsRoot logs when LOGS_ROOT unset', () => {
  const p = resolveVabesPaths({
    appDir: '/repo/app',
    env: {},
    workspace: { projectsRoot: 'D:\\work' },
  });
  assert.equal(p.logsDir, path.join('D:\\work', 'logs'));
});

test('resolveVabesPaths reads runtime.toolDirs', () => {
  const p = resolveVabesPaths({
    appDir: '/repo/app',
    runtime: { toolDirs: [' D:\\tools\\node ', ''] },
  });
  assert.equal(p.toolDirs.length, 1);
  assert.equal(p.toolDirs[0], path.resolve('D:\\tools\\node'));
});

test('defaultOwlDir prefers VABES_OWL_DIR', () => {
  assert.equal(defaultOwlDir({ VABES_OWL_DIR: 'E:\\owl' }), path.resolve('E:\\owl'));
});

test('parentOfCodeRoot', () => {
  assert.equal(parentOfCodeRoot('D:\\project\\vabes.app'), 'D:\\project');
});