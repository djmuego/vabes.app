import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createProjectMaterialsOpenRoute } from './project-materials-open-route.mjs';
import { createProjectMaterialsAuthorizer } from './project-materials-authorizer.mjs';

const token = 'fixture-token';
const port = 7302;
const base = `http://127.0.0.1:${port}`;
const guide = 'doc:' + 'a'.repeat(64);
const foreign = 'doc:' + 'b'.repeat(64);
const privateId = 'doc:' + 'c'.repeat(64);
let directory, roots, actor, route, capturedScope;
const projects = () => ({ alpha: { folder: roots.alpha }, beta: { folder: roots.beta } });
const actorFor = (projectId = 'alpha', role = 'project', expiresAt = 2_000) =>
  ({ actorId: 'account-1', projectId, workspaceRoot: roots[projectId], role, expiresAt });
const openUrl = (project, id) => '/api/project-materials/open?' + new URLSearchParams({ project, id });

async function invoke(url, { method = 'GET', requestToken = token, origin = base, host = `127.0.0.1:${port}` } = {}, handler = route) {
  const req = { url, method, headers: { host, origin, 'x-loops-token': requestToken } };
  const res = {
    headersSent: false, status: null, headers: null, data: null,
    writeHead(status, headers) { this.status = status; this.headers = headers; this.headersSent = true; },
    end(value) { this.data = JSON.parse(value); },
  };
  await handler(req, res);
  return res;
}

before(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), 'vabes-materials-route-'));
  roots = { alpha: path.join(directory, 'alpha'), beta: path.join(directory, 'beta') };
  for (const root of Object.values(roots)) await fs.mkdir(path.join(root, 'knowledge/prompts'), { recursive: true });
  await fs.mkdir(path.join(roots.alpha, 'knowledge/owner-prompts'), { recursive: true });
  await fs.writeFile(path.join(roots.alpha, 'knowledge/prompts/guide.md'), '# Alpha guide\n');
  await fs.writeFile(path.join(roots.beta, 'knowledge/prompts/guide.md'), '# Beta guide\n');
  await fs.writeFile(path.join(roots.alpha, 'knowledge/owner-prompts/private.md'), '# Private\n');
  actor = actorFor();
  route = createProjectMaterialsOpenRoute({ token, port, projects,
    authorizeProject: async () => actor,
    now: () => 1_000,
    listWorkspaceFiles: () => [],
    loadMaterials: async ({ requestProject, scope }) => {
      capturedScope = scope;
      assert.equal(scope.workspaceRoot, roots[requestProject]);
      const references = new Map([[requestProject === 'alpha' ? guide : foreign,
        { projectId: requestProject, path: 'knowledge/prompts/guide.md' }]]);
      if (scope.role === 'owner' && requestProject === 'alpha') {
        references.set(privateId, { projectId: requestProject, path: 'knowledge/owner-prompts/private.md' });
      }
      return { snapshot: { state: 'ready' }, references };
    },
  });
});
after(async () => { if (directory) await fs.rm(directory, { recursive: true, force: true }); });

test('registered project document opens with a server-owned scope and no-store response', async () => {
  const result = await invoke(openUrl('alpha', guide));
  assert.equal(result.status, 200);
  assert.equal(result.data.text, '# Alpha guide\n');
  assert.equal(result.data.kind, 'text');
  assert.equal(result.headers['cache-control'], 'no-store');
  assert.equal(result.headers['x-content-type-options'], 'nosniff');
  assert.deepEqual(capturedScope, { authorized: true, projectId: 'alpha', role: 'project', workspaceRoot: roots.alpha });
  assert.equal(JSON.stringify(result.data).includes(directory), false);
});

test('preview remains bound to the authorized root if the registry changes during listing', async () => {
  const mutableRegistry = { alpha: { folder: roots.alpha } };
  const bound = createProjectMaterialsOpenRoute({ token, port, projects: mutableRegistry,
    authorizeProject: async () => actorFor(), now: () => 1_000,
    listWorkspaceFiles: () => [],
    loadMaterials: async () => {
      mutableRegistry.alpha.folder = roots.beta;
      return { snapshot: { state: 'ready' },
        references: new Map([[guide, { projectId: 'alpha', path: 'knowledge/prompts/guide.md' }]]) };
    },
  });
  const result = await invoke(openUrl('alpha', guide), {}, bound);
  assert.equal(result.status, 200);
  assert.equal(result.data.text, '# Alpha guide\n');
});

test('each open uses one registered folder for the grant, catalogue and preview', async () => {
  let registeredFolder = roots.alpha;
  let registryReads = 0;
  const grantFolders = [], catalogueFolders = [];
  const authorizeProject = createProjectMaterialsAuthorizer({
    getSession: async () => ({ user: { id: 'member' }, session: { expiresAt: 2000 } }),
    getProjectGrant: ({ workspaceRoot }) => {
      grantFolders.push(workspaceRoot);
      return workspaceRoot === roots.alpha ? 'project' : null;
    },
    now: () => 1000,
  });
  const handler = createProjectMaterialsOpenRoute({
    token, port, authorizeProject, now: () => 1000,
    projects() {
      registryReads++;
      return { alpha: { folder: registeredFolder } };
    },
    listWorkspaceFiles: () => [],
    async loadMaterials({ scope }) {
      catalogueFolders.push(scope.workspaceRoot);
      return { snapshot: { state: 'ready' },
        references: new Map([[guide, { projectId: 'alpha', path: 'knowledge/prompts/guide.md' }]]) };
    },
  });
  const url = openUrl('alpha', guide);
  const allowed = await invoke(url, {}, handler);
  assert.equal(allowed.status, 200);
  assert.equal(allowed.data.text, '# Alpha guide\n');
  registeredFolder = roots.beta;
  const denied = await invoke(url, {}, handler);
  assert.deepEqual([denied.status, denied.data], [403, { ok: false, error: 'forbidden' }]);
  assert.equal(registryReads, 2);
  assert.deepEqual(grantFolders, [roots.alpha, roots.beta]);
  assert.deepEqual(catalogueFolders, [roots.alpha]);
});

test('missing trusted account/session authorizer fails closed', async () => {
  const closed = createProjectMaterialsOpenRoute({ token, port, projects, loadMaterials: () => { throw Error('must not run'); }, listWorkspaceFiles: () => [] });
  const result = await invoke(openUrl('alpha', guide), {}, closed);
  assert.equal(result.status, 403);
  assert.equal(result.data.error, 'forbidden');
});

test('expired, foreign and unbound actors are refused before file access', async () => {
  for (const denied of [actorFor('alpha', 'project', 1_000), actorFor('beta'), { ...actorFor(), actorId: '' }, actorFor('alpha', 'viewer'),
    { ...actorFor(), workspaceRoot: roots.beta }, { ...actorFor(), workspaceRoot: undefined }]) {
    actor = denied;
    const result = await invoke(openUrl('alpha', guide));
    assert.equal(result.status, 403);
    assert.equal(result.data.error, 'forbidden');
  }
  actor = actorFor();
});

test('foreign and owner-only opaque handles do not resolve in the project scope', async () => {
  for (const id of [foreign, privateId]) {
    const result = await invoke(openUrl('alpha', id));
    assert.equal(result.status, 404);
    assert.equal(result.data.error, 'not-found');
  }
  actor = actorFor('alpha', 'owner');
  assert.equal((await invoke(openUrl('alpha', privateId))).data.text, '# Private\n');
  actor = actorFor();
});

test('deleted file returns a stable missing-document response', async () => {
  await fs.unlink(path.join(roots.alpha, 'knowledge/prompts/guide.md'));
  const result = await invoke(openUrl('alpha', guide));
  assert.equal(result.status, 404);
  assert.deepEqual(result.data, { ok: false, error: 'not-found' });
});

test('request shape, local gate and read-only method are enforced', async () => {
  const baseUrl = openUrl('alpha', guide);
  for (const url of [baseUrl + '&path=secret', baseUrl + '&id=' + foreign, openUrl('all', guide), openUrl('alpha', 'doc:../x')]) {
    assert.equal((await invoke(url)).status, 400);
  }
  assert.equal((await invoke(baseUrl, { method: 'PUT' })).status, 405);
  assert.equal((await invoke(baseUrl, { requestToken: 'wrong' })).status, 403);
  assert.equal((await invoke(baseUrl, { origin: 'https://outside.test' })).status, 403);
  assert.equal((await invoke(baseUrl, { host: 'outside.test' })).status, 403);
});
