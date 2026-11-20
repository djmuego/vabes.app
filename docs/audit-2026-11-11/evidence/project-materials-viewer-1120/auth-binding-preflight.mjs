import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { createAccountAuth } from '../../../../app/lib/account-auth.mjs';
import { createProjectMaterialsOpenRoute } from '../../../../app/lib/project-materials-open-route.mjs';
import { listMcpWorkspaceFiles } from '../../../../app/lib/project-workspace-file-guard.mjs';

const root = path.resolve(import.meta.dirname, '../../../..');
const libraryRoot = path.resolve(process.argv[2] || path.join(root, '../codex-library-ux-1119'));
const { loadProjectMaterials } = await import(pathToFileURL(path.join(libraryRoot, 'app/lib/project-materials-source.mjs')));
const output = path.join(root, '.tmp/project-materials-viewer-1120/auth-binding-preflight');
const baseURL = 'http://127.0.0.1:7302';
const token = 'synthetic-local-token';
const results = [];
await fs.mkdir(output, { recursive: true });
const directory = await fs.mkdtemp(path.join(output, 'roots-'));
const roots = { alpha: path.join(directory, 'alpha'), beta: path.join(directory, 'beta') };
let account;

function check(name, actual, status, error) {
  assert.equal(actual.status, status, name);
  if (error) assert.equal(actual.data.error, error, name);
  results.push({ name, status });
}
function openUrl(project, id) {
  return '/api/project-materials/open?' + new URLSearchParams({ project, id });
}
async function signUp(name) {
  const response = await account.auth.handler(new Request(baseURL + '/api/auth/sign-up/email', {
    method: 'POST', headers: { origin: baseURL, 'content-type': 'application/json', 'x-vabes-client-ip': '127.0.0.1' },
    body: JSON.stringify({ name, email: `${name.toLowerCase()}@example.test`, password: 'synthetic-password-42' }),
  }));
  assert.equal(response.status, 200, `synthetic ${name} signup`);
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  assert.match(cookie || '', /session_token/);
  const session = await account.auth.api.getSession({ headers: new Headers({ cookie }) });
  assert.ok(session?.user?.id && session?.session?.expiresAt);
  return { cookie, id: session.user.id };
}
async function invoke(route, url, cookie = '', method = 'GET') {
  const req = { url, method, headers: {
    host: '127.0.0.1:7302', origin: baseURL, 'x-loops-token': token,
    ...(cookie ? { cookie } : {}),
  } };
  const res = {
    headersSent: false, status: 500, headers: {}, data: null,
    writeHead(status, headers) { this.status = status; this.headers = headers; this.headersSent = true; },
    end(value) { this.data = JSON.parse(value); },
  };
  await route(req, res);
  return res;
}

try {
  for (const folder of Object.values(roots)) await fs.mkdir(path.join(folder, 'knowledge/prompts'), { recursive: true });
  await fs.mkdir(path.join(roots.alpha, 'knowledge/owner-prompts'), { recursive: true });
  await fs.writeFile(path.join(roots.alpha, 'knowledge/prompts/guide.md'), '# Registered Alpha\n');
  await fs.writeFile(path.join(roots.beta, 'knowledge/prompts/guide.md'), '# Registered Beta\n');
  await fs.writeFile(path.join(roots.alpha, 'knowledge/owner-prompts/private.md'), '# Owner Alpha\n');

  account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(48).toString('base64url'), baseURL });
  const owner = await signUp('Owner');
  const member = await signUp('Member');
  const foreign = await signUp('Foreign');
  const grants = new Map([
    [owner.id, new Map([['alpha', 'owner']])],
    [member.id, new Map([['alpha', 'project']])],
    [foreign.id, new Map([['beta', 'project']])],
  ]);
  const projects = { alpha: { folder: roots.alpha }, beta: { folder: roots.beta } };
  const authorizeProject = async (req, projectId) => {
    const session = await account.auth.api.getSession({ headers: new Headers(req.headers) });
    const actorId = session?.user?.id;
    const expiresAt = new Date(session?.session?.expiresAt).getTime();
    const role = grants.get(actorId)?.get(projectId);
    return actorId && Number.isFinite(expiresAt) && expiresAt > Date.now() && role
      ? { actorId, projectId, role, expiresAt } : null;
  };
  const route = createProjectMaterialsOpenRoute({ token, port: 7302,
    projects: () => projects, authorizeProject,
    loadMaterials: loadProjectMaterials, listWorkspaceFiles: listMcpWorkspaceFiles,
  });
  const catalogue = (projectId, role) => loadProjectMaterials({ requestProject: projectId,
    scope: { authorized: true, projectId, role, workspaceRoot: projects[projectId].folder },
    listWorkspaceFiles: listMcpWorkspaceFiles });
  const alpha = await catalogue('alpha', 'project');
  const beta = await catalogue('beta', 'project');
  const ownerAlpha = await catalogue('alpha', 'owner');
  assert.equal(alpha.snapshot.state, 'ready');
  assert.equal(beta.snapshot.state, 'ready');
  assert.equal(ownerAlpha.snapshot.state, 'ready');
  const alphaId = alpha.snapshot.items.find(item => item.title === 'guide.md').openId;
  const betaId = beta.snapshot.items.find(item => item.title === 'guide.md').openId;
  const privateId = ownerAlpha.snapshot.items.find(item => item.title === 'private.md').openId;
  assert.notEqual(alphaId, betaId);
  results.push({ name: 'registered project keys produce distinct opaque handles', status: 200 });

  const ownerOpen = await invoke(route, openUrl('alpha', alphaId), owner.cookie);
  check('authenticated owner opens registered alpha document', ownerOpen, 200);
  assert.equal(ownerOpen.data.text, '# Registered Alpha\n');
  check('authenticated owner opens owner-only alpha document', await invoke(route, openUrl('alpha', privateId), owner.cookie), 200);
  const memberOpen = await invoke(route, openUrl('alpha', alphaId), member.cookie);
  check('authenticated alpha member opens registered document', memberOpen, 200);
  assert.equal(memberOpen.data.text, '# Registered Alpha\n');
  check('alpha member cannot open owner-only handle', await invoke(route, openUrl('alpha', privateId), member.cookie), 404, 'not-found');
  check('alpha member cannot open beta by guessing its key and handle', await invoke(route, openUrl('beta', betaId), member.cookie), 403, 'forbidden');
  check('foreign beta member cannot open alpha', await invoke(route, openUrl('alpha', alphaId), foreign.cookie), 403, 'forbidden');
  const foreignOpen = await invoke(route, openUrl('beta', betaId), foreign.cookie);
  check('beta member opens its own registered document', foreignOpen, 200);
  assert.equal(foreignOpen.data.text, '# Registered Beta\n');
  check('unknown guessed key is refused', await invoke(route, openUrl('guessed', alphaId), owner.cookie), 403, 'forbidden');
  check('missing account identity is refused', await invoke(route, openUrl('alpha', alphaId)), 403, 'forbidden');
  check('forged account cookie is refused', await invoke(route, openUrl('alpha', alphaId), 'better-auth.session_token=forged'), 403, 'forbidden');
  check('foreign opaque handle under registered alpha is missing', await invoke(route, openUrl('alpha', betaId), owner.cookie), 404, 'not-found');
  check('client path and role fields are refused', await invoke(route, openUrl('alpha', alphaId) + '&role=owner&path=knowledge/owner-prompts/private.md', member.cookie), 400, 'invalid-request');

  const signout = await account.auth.handler(new Request(baseURL + '/api/auth/sign-out', {
    method: 'POST', headers: { origin: baseURL, cookie: member.cookie, 'content-type': 'application/json', 'x-vabes-client-ip': '127.0.0.1' }, body: '{}',
  }));
  assert.equal(signout.status, 200);
  check('revoked account session is refused', await invoke(route, openUrl('alpha', alphaId), member.cookie), 403, 'forbidden');
  assert.equal(JSON.stringify(results).includes(directory), false);
  await fs.writeFile(path.join(output, 'result.json'), JSON.stringify({ checks: results }, null, 2) + '\n');
  console.log(`${results.length}/${results.length} account/workspace binding checks passed`);
  for (const item of results) console.log(`PASS ${item.name}`);
} finally {
  account?.close();
  const resolved = path.resolve(directory);
  if (path.dirname(resolved) !== output || !path.basename(resolved).startsWith('roots-')) {
    throw new Error('Unsafe fixture cleanup target');
  }
  await fs.rm(resolved, { recursive: true, force: true });
}
