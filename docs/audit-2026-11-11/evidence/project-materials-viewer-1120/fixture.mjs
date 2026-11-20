import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { Readable } from 'node:stream';
import { handleChatFiles } from '../../../../app/lib/chats-files.mjs';
import { listMcpWorkspaceFiles } from '../../../../app/lib/project-workspace-file-guard.mjs';

// The catalogue/source candidate remains owned by the library chat. Pass its checkout
// as argv[2] to inspect the exact current candidate without copying or editing it.
const libraryRoot = path.resolve(process.argv[2] || '../codex-library-ux-1119');
const { loadProjectMaterials } = await import(pathToFileURL(path.join(libraryRoot, 'app/lib/project-materials-source.mjs')));
const { projectMaterialsView } = await import(pathToFileURL(path.join(libraryRoot, 'app/lib/project-materials-catalog.mjs')));
const base = path.resolve(import.meta.dirname, '../../../../.tmp/project-materials-viewer-1120');
await fs.mkdir(base, { recursive: true });
const fixture = path.join(base, `case-${randomUUID()}`);
const roots = { alpha: path.join(fixture, 'alpha'), beta: path.join(fixture, 'beta') };
const checks = [];
function check(name, fn) { fn(); checks.push(name); }

async function preview(project, relativePath) {
  const req = Readable.from([]);
  req.method = 'GET';
  req.url = '/api/chat-files?' + new URLSearchParams({ project, path: relativePath, view: 'preview' });
  req.headers = { host: '127.0.0.1:7090', 'x-loops-token': 'fixture-token' };
  let status = 500;
  let body = '';
  const res = {
    headersSent: false,
    writeHead(code) { status = code; this.headersSent = true; },
    end(value) { body = String(value ?? ''); },
  };
  await handleChatFiles(req, res, {
    token: 'fixture-token',
    projects: Object.fromEntries(Object.entries(roots).map(([key, folder]) => [key, { folder }])),
  });
  return { status, data: JSON.parse(body) };
}

function serverScope(project) {
  return { authorized: true, role: 'project', projectId: project, workspaceRoot: roots[project] };
}
async function catalogue(project) {
  return loadProjectMaterials({ requestProject: project, scope: serverScope(project), listWorkspaceFiles: listMcpWorkspaceFiles });
}
// Reference seam only: production must reauthorize and resolve the opaque handle
// server-side before calling the existing project-scoped preview route.
async function openHandle(project, handle) {
  const current = await catalogue(project);
  const ref = current.references.get(handle);
  if (!ref || ref.projectId !== project) return { status: 404, data: { ok: false, error: 'not-found' } };
  return preview(project, ref.path);
}

// The Materials router is not integrated. This small contract model captures the
// state the project UI owner must save before opening the in-app viewer.
function openState(state, handle) {
  assert.equal(state.section, 'materials');
  return { ...state, viewer: { handle }, returnTo: { projectId: state.projectId, section: state.section, category: state.category, query: state.query } };
}
function backState(state) {
  const { returnTo } = state;
  return { ...returnTo, viewer: null };
}

try {
  await fs.mkdir(path.join(roots.alpha, 'knowledge/prompts'), { recursive: true });
  await fs.mkdir(path.join(roots.beta, 'knowledge/prompts'), { recursive: true });
  await fs.writeFile(path.join(roots.alpha, 'knowledge/prompts/guide.md'), '# Alpha guide\n', 'utf8');
  await fs.writeFile(path.join(roots.alpha, 'knowledge/prompts/notes.txt'), 'Alpha notes\n', 'utf8');
  await fs.writeFile(path.join(roots.beta, 'knowledge/prompts/private.md'), '# Beta private\n', 'utf8');

  const alpha = await catalogue('alpha');
  check('scoped catalogue exposes only alpha documents', () => {
    assert.equal(alpha.snapshot.state, 'ready');
    assert.deepEqual(alpha.snapshot.items.map(item => item.title).sort(), ['guide.md', 'notes.txt']);
    assert.ok(alpha.snapshot.items.every(item => item.projectId === 'alpha' && item.openId.startsWith('doc:')));
  });
  const filtered = projectMaterialsView({ projectId: 'alpha', snapshot: alpha.snapshot, category: 'prompts', query: 'guide' });
  const guideHandle = filtered.items[0]?.open?.id;
  check('Materials category and query select the Markdown handle', () => {
    assert.equal(filtered.state, 'ready');
    assert.deepEqual(filtered.items.map(item => item.title), ['guide.md']);
    assert.equal(typeof guideHandle, 'string');
  });
  const initial = { projectId: 'alpha', section: 'materials', category: 'prompts', query: 'guide' };
  const opened = openState(initial, guideHandle);
  const guide = await openHandle('alpha', guideHandle);
  check('existing project preview API reads the scoped Markdown file', () => {
    assert.equal(guide.status, 200);
    assert.deepEqual({ kind: guide.data.kind, text: guide.data.text }, { kind: 'text', text: '# Alpha guide\n' });
    assert.deepEqual(backState(opened), { ...initial, viewer: null });
  });
  const noteHandle = alpha.snapshot.items.find(item => item.title === 'notes.txt')?.openId;
  const note = await openHandle('alpha', noteHandle);
  check('existing project preview API reads the scoped plain-text file', () => {
    assert.equal(note.status, 200);
    assert.equal(note.data.text, 'Alpha notes\n');
    assert.deepEqual(backState(openState(initial, noteHandle)), { ...initial, viewer: null });
  });
  await fs.unlink(path.join(roots.alpha, 'knowledge/prompts/guide.md'));
  const missing = await openHandle('alpha', guideHandle);
  const missingRoute = await preview('alpha', 'knowledge/prompts/guide.md');
  check('deleted document is unavailable and Back retains Materials filter', () => {
    assert.equal(missing.status, 404);
    assert.equal(missing.data.error, 'not-found');
    assert.equal(missingRoute.status, 404);
    assert.deepEqual(backState(opened), { ...initial, viewer: null });
  });
  const beta = await catalogue('beta');
  const betaHandle = beta.snapshot.items[0]?.openId;
  const foreign = await openHandle('alpha', betaHandle);
  const foreignPath = await preview('alpha', 'knowledge/prompts/private.md');
  check('foreign project handle and path cannot open from alpha', () => {
    assert.equal(foreign.status, 404);
    assert.equal(foreignPath.status, 404);
    assert.deepEqual(backState(openState(initial, betaHandle)), { ...initial, viewer: null });
  });
  const wrongScope = await loadProjectMaterials({ requestProject: 'alpha', scope: serverScope('beta'), listWorkspaceFiles: listMcpWorkspaceFiles });
  check('source rejects a server scope bound to another project', () => {
    assert.equal(wrongScope.snapshot.state, 'unavailable');
    assert.equal(wrongScope.references.size, 0);
  });
  console.log(`${checks.length}/${checks.length} project Materials viewer fixture checks passed`);
  for (const name of checks) console.log(`PASS ${name}`);
} finally {
  const resolved = path.resolve(fixture);
  if (path.dirname(resolved) !== base || !path.basename(resolved).startsWith('case-')) throw new Error('Unsafe fixture cleanup target');
  await fs.rm(resolved, { recursive: true, force: true });
}
