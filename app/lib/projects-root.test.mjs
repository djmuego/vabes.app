import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  validateProjectsRoot, normalizeHiddenNames, suggestProjectsRoot, projectsOutsideRoot,
  projectsRootStatus, projectsRootMessage, normalizeWorkspaceSettings,
} from './projects-root.mjs';

function fakeWindowsFs(dirs, files = []) {
  const lower = new Set(dirs.map((d) => d.toLowerCase()));
  const fileSet = new Set(files.map((f) => f.toLowerCase()));
  const exists = (p) => lower.has(path.win32.resolve(p).toLowerCase()) || fileSet.has(path.win32.resolve(p).toLowerCase());
  const realpathSync = (p) => { if (!exists(p)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' }); return path.win32.resolve(p); };
  return {
    realpathSync,
    statSync: (p) => ({ isDirectory: () => lower.has(path.win32.resolve(p).toLowerCase()) }),
  };
}
const WIN_ENV = { SystemRoot: 'C:\\Windows', ProgramFiles: 'C:\\Program Files', 'ProgramFiles(x86)': 'C:\\Program Files (x86)',
  ProgramData: 'C:\\ProgramData', APPDATA: 'C:\\Users\\alex\\AppData\\Roaming', LOCALAPPDATA: 'C:\\Users\\alex\\AppData\\Local' };
const win = (fsImpl) => ({ platform: 'win32', env: WIN_ENV, home: 'C:\\Users\\alex', fsImpl });

test('Windows: D:\\project is accepted; drive roots, system, home, relative and missing folders are refused', () => {
  const fsImpl = fakeWindowsFs(['D:\\', 'D:\\project', 'D:\\project\\luna', 'C:\\', 'C:\\Windows', 'C:\\Windows\\System32',
    'C:\\Users\\alex', 'C:\\Users\\alex\\AppData\\Roaming\\x', 'C:\\Program Files\\Vabes'], ['D:\\project\\notes.txt']);
  const o = win(fsImpl);
  assert.deepEqual(validateProjectsRoot('D:\\project', o), { ok: true, path: 'D:\\project' });
  assert.deepEqual(validateProjectsRoot('  "D:\\project\\"  ', o), { ok: true, path: 'D:\\project' });
  assert.deepEqual(validateProjectsRoot('', o), { ok: true, path: '' });
  assert.equal(validateProjectsRoot('D:\\', o).error, 'drive-root');
  assert.equal(validateProjectsRoot('C:\\', o).error, 'drive-root');
  assert.equal(validateProjectsRoot('C:\\Windows\\System32', o).error, 'system');
  assert.equal(validateProjectsRoot('c:\\program files\\vabes', o).error, 'system');
  assert.equal(validateProjectsRoot('C:\\Users\\alex\\AppData\\Roaming\\x', o).error, 'system');
  assert.equal(validateProjectsRoot('C:\\Users\\alex', o).error, 'home');
  assert.equal(validateProjectsRoot('project', o).error, 'relative');
  assert.equal(validateProjectsRoot('\\project', o).error, 'relative');
  assert.equal(validateProjectsRoot('D:\\missing', o).error, 'not-found');
  assert.equal(validateProjectsRoot('D:\\project\\notes.txt', o).error, 'not-directory');
  assert.match(projectsRootMessage('drive-root', 'ru'), /Корень диска/);
  assert.match(projectsRootMessage('drive-root', 'en'), /drive root/);
});

test('POSIX: a real temp folder is accepted, a file and / are refused', { skip: process.platform === 'win32' && 'POSIX paths' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-root-'));
  try {
    fs.writeFileSync(path.join(dir, 'f.txt'), 'x');
    const o = { platform: 'linux', env: {}, home: '/home/nobody-vabes' };
    assert.deepEqual(validateProjectsRoot(dir, o), { ok: true, path: fs.realpathSync(dir) });
    assert.equal(validateProjectsRoot(path.join(dir, 'f.txt'), o).error, 'not-directory');
    assert.equal(validateProjectsRoot('/', o).error, 'drive-root');
    assert.equal(validateProjectsRoot('/etc', o).error, 'system');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('suggestion is the deepest common parent of the project folders, never a drive root', () => {
  const fsImpl = fakeWindowsFs(['D:\\', 'D:\\project', 'D:\\project\\vabes.app', 'D:\\project\\luna', 'E:\\', 'E:\\x']);
  const o = win(fsImpl);
  const folders = [{ key: 'vabes', folder: 'D:\\project\\vabes.app' }, { key: 'luna', folder: 'D:\\project\\luna' },
    { key: 'pulsatoria', folder: 'D:\\Project\\pulsatoria' }];
  assert.equal(suggestProjectsRoot(folders, o), 'D:\\project');
  assert.equal(suggestProjectsRoot([{ key: 'a', folder: 'D:\\project\\vabes.app' }], o), 'D:\\project');
  assert.equal(suggestProjectsRoot([{ key: 'a', folder: 'D:\\project\\luna' }, { key: 'b', folder: 'E:\\x\\y' }], o), '');
  assert.equal(suggestProjectsRoot([{ key: 'a', folder: 'D:\\luna' }], o), '');
  assert.equal(suggestProjectsRoot([], o), '');
  assert.deepEqual(projectsOutsideRoot('D:\\project', [...folders, { key: 'redhub', folder: 'E:\\x\\redhub' }], o), ['redhub']);
});

test('hidden names keep plain folder names only; status exposes name, suggestion and outside projects', () => {
  assert.deepEqual(normalizeHiddenNames('vibes.app, _ПУЛЬТ ;..; a/b; VIBES.APP\n C:\\x'), ['vibes.app', '_ПУЛЬТ']);
  assert.deepEqual(normalizeWorkspaceSettings({ projectsRoot: ' D:\\project ', hidden: ['x', 'x'] }), { projectsRoot: 'D:\\project', hidden: ['x'] });
  assert.deepEqual(normalizeWorkspaceSettings(null), { projectsRoot: '', hidden: [] });
  const fsImpl = fakeWindowsFs(['D:\\', 'D:\\project', 'D:\\project\\luna']);
  const status = projectsRootStatus({ projectsRoot: 'D:\\project', hidden: ['vibes.app'] }, [{ key: 'luna', folder: 'D:\\project\\luna' }], win(fsImpl));
  assert.deepEqual(status, { projectsRoot: 'D:\\project', name: 'project', available: true, error: null, hidden: ['vibes.app'], suggested: 'D:\\project', outside: [] });
  const gone = projectsRootStatus({ projectsRoot: 'D:\\gone' }, [], win(fsImpl));
  assert.equal(gone.available, false);
  assert.equal(gone.error, 'not-found');
});
