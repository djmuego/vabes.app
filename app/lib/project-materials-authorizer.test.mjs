import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { createAccountAuth } from './account-auth.mjs';
import { createProjectMaterialsAuthorizer } from './project-materials-authorizer.mjs';
import { createProjectMaterialsOpenRoute } from './project-materials-open-route.mjs';

const require = createRequire(import.meta.url);
let chromium;
for (const moduleName of ['playwright', path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')]) {
  try { ({ chromium } = require(moduleName)); break; } catch {}
}
const baseURL = 'http://127.0.0.1:7302';
const token = 'synthetic-local-token';
const guideId = 'doc:' + 'a'.repeat(64);
const privateId = 'doc:' + 'c'.repeat(64);
const openUrl = id => '/api/project-materials/open?' + new URLSearchParams({ project: 'alpha', id });
let directory, account, roots, projects, grants, users, authorizeProject, route;

async function signUp(name) {
  const response = await account.auth.handler(new Request(baseURL + '/api/auth/sign-up/email', {
    method: 'POST', headers: { origin: baseURL, 'content-type': 'application/json', 'x-vabes-client-ip': '127.0.0.1' },
    body: JSON.stringify({ name, email: `${name.toLowerCase()}@example.test`, password: 'synthetic-password-42' }),
  }));
  assert.equal(response.status, 200);
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  assert.match(cookie || '', /session_token/);
  const session = await account.auth.api.getSession({ headers: new Headers({ cookie }) });
  assert.ok(session?.user?.id);
  return { cookie, id: session.user.id };
}

async function invoke(url, cookie = '') {
  const req = { url, method: 'GET', headers: {
    host: '127.0.0.1:7302', origin: baseURL, 'x-loops-token': token,
    ...(cookie ? { cookie } : {}),
  } };
  const res = { headersSent: false, status: 500, headers: {}, data: null,
    writeHead(status, headers) { this.status = status; this.headers = headers; this.headersSent = true; },
    end(body) { this.data = JSON.parse(body); },
  };
  await route(req, res);
  return res;
}

before(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), 'vabes-materials-adapter-'));
  roots = { alpha: path.join(directory, 'alpha'), beta: path.join(directory, 'beta') };
  projects = { alpha: { folder: roots.alpha }, beta: { folder: roots.beta } };
  await fs.mkdir(path.join(roots.alpha, 'knowledge/prompts'), { recursive: true });
  await fs.mkdir(path.join(roots.alpha, 'knowledge/owner-prompts'), { recursive: true });
  await fs.mkdir(roots.beta, { recursive: true });
  await fs.writeFile(path.join(roots.alpha, 'knowledge/prompts/guide.md'), '# Alpha guide\n');
  await fs.writeFile(path.join(roots.alpha, 'knowledge/owner-prompts/private.md'), '# Owner document\n');
  account = await createAccountAuth({ databasePath: ':memory:', secret: randomBytes(48).toString('base64url'), baseURL });
  users = { owner: await signUp('Owner'), member: await signUp('Member'), foreign: await signUp('Foreign') };
  grants = new Map([
    [users.owner.id, new Map([['alpha', 'owner']])],
    [users.member.id, new Map([['alpha', 'project']])],
    [users.foreign.id, new Map([['beta', 'project']])],
  ]);
  authorizeProject = createProjectMaterialsAuthorizer({
    getSession: req => account.auth.api.getSession({ headers: new Headers(req.headers) }),
    getProjectGrant: ({ actorId, projectId, workspaceRoot }) =>
      projects[projectId]?.folder === workspaceRoot ? grants.get(actorId)?.get(projectId) : null,
    projects: () => projects,
  });
  route = createProjectMaterialsOpenRoute({ token, port: 7302, projects: () => projects, authorizeProject,
    listWorkspaceFiles: () => [],
    loadMaterials: async ({ requestProject, scope }) => {
      assert.equal(scope.workspaceRoot, roots[requestProject]);
      const references = new Map([[guideId, { projectId: 'alpha', path: 'knowledge/prompts/guide.md' }]]);
      if (scope.role === 'owner') references.set(privateId, { projectId: 'alpha', path: 'knowledge/owner-prompts/private.md' });
      return { snapshot: { state: 'ready' }, references };
    },
  });
});
after(async () => {
  account?.close();
  if (directory) {
    const resolved = path.resolve(directory);
    if (path.dirname(resolved) !== path.resolve(os.tmpdir()) || !path.basename(resolved).startsWith('vabes-materials-adapter-')) throw Error('Unsafe fixture cleanup target');
    await fs.rm(resolved, { recursive: true, force: true });
  }
});

test('trusted session and synthetic grant resolve only registered project roles', async () => {
  const request = cookie => ({ headers: { cookie } });
  const owner = await authorizeProject(request(users.owner.cookie), 'alpha');
  assert.equal(owner.role, 'owner');
  assert.equal(owner.actorId, users.owner.id);
  assert.ok(owner.expiresAt > Date.now());
  assert.equal((await authorizeProject(request(users.member.cookie), 'alpha')).role, 'project');
  assert.equal(await authorizeProject(request(users.foreign.cookie), 'alpha'), null);
  assert.equal(await authorizeProject(request(users.owner.cookie), 'guessed'), null);
  assert.equal(await authorizeProject(request(users.owner.cookie), 'ALL'), null);
  assert.equal(await authorizeProject(request(''), 'alpha'), null);
  assert.equal(await authorizeProject(request('better-auth.session_token=forged'), 'alpha'), null);
  const noGrant = createProjectMaterialsAuthorizer({ getSession: async () => ({ user: { id: users.owner.id }, session: { expiresAt: new Date(Date.now() + 1000) } }), projects });
  assert.equal(await noGrant(request(users.owner.cookie), 'alpha'), null);
  const noSession = createProjectMaterialsAuthorizer({ getProjectGrant: async () => 'owner', projects });
  assert.equal(await noSession(request(users.owner.cookie), 'alpha'), null);
  const expired = createProjectMaterialsAuthorizer({
    getSession: async () => ({ user: { id: users.owner.id }, session: { expiresAt: new Date(0) } }),
    getProjectGrant: async () => 'owner', projects,
  });
  assert.equal(await expired(request(users.owner.cookie), 'alpha'), null);
  const brokenGrant = createProjectMaterialsAuthorizer({
    getSession: async () => ({ user: { id: users.owner.id }, session: { expiresAt: new Date(Date.now() + 1000) } }),
    getProjectGrant: async () => { throw Error('grant source unavailable'); }, projects,
  });
  assert.equal(await brokenGrant(request(users.owner.cookie), 'alpha'), null);
  const missingRoot = createProjectMaterialsAuthorizer({
    getSession: async () => ({ user: { id: users.owner.id }, session: { expiresAt: new Date(Date.now() + 1000) } }),
    getProjectGrant: async () => 'owner', projects: { alpha: { folder: 'relative' } },
  });
  assert.equal(await missingRoot(request(users.owner.cookie), 'alpha'), null);
  const brokenRegistry = createProjectMaterialsAuthorizer({
    getSession: async () => ({ user: { id: users.owner.id }, session: { expiresAt: new Date(Date.now() + 1000) } }),
    getProjectGrant: async () => 'owner', projects: () => { throw Error('registry unavailable'); },
  });
  assert.equal(await brokenRegistry(request(users.owner.cookie), 'alpha'), null);
  assert.equal((await invoke(openUrl(guideId), users.owner.cookie)).status, 200);
  assert.equal((await invoke(openUrl(guideId), users.member.cookie)).status, 200);
  assert.equal((await invoke(openUrl(guideId), users.foreign.cookie)).status, 403);
  assert.equal((await invoke(openUrl(privateId), users.member.cookie)).status, 404);
});

test('actual viewer shows allowed document and denied or missing feedback in-page', { skip: !chromium || process.platform !== 'win32' }, async () => {
  const viewerBytes = await fs.readFile(path.resolve(import.meta.dirname, '../project-materials-viewer-ui.js'));
  const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><main id="list">Материалы</main><section id="viewer"></section>
    <script src="/viewer.js"></script><script>
    const list=document.querySelector('#list');
    const viewer=VabesProjectMaterialsViewer.mount({host:document.querySelector('#viewer'),listHost:list,
      captureContext:()=>({projectId:'alpha',section:'materials',category:'all',query:''}),
      restoreContext:context=>{window.returned=context},
      fetchPreview:async({projectId,openId,signal})=>{const response=await fetch('/api/project-materials/open?'+new URLSearchParams({project:projectId,id:openId}),{headers:{'x-loops-token':'synthetic-local-token'},signal});return {...await response.json(),status:response.status}},
    });
    window.openDocument=(id)=>viewer.open({projectId:'alpha',item:{title:'Document',open:{kind:'file',id}}});
    </script></html>`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [], popups = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('popup', popup => popups.push(popup));
    await page.route('**/*', async intercepted => {
      const url = new URL(intercepted.request().url());
      if (url.origin !== baseURL) return intercepted.abort();
      if (url.pathname === '/') return intercepted.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
      if (url.pathname === '/viewer.js') return intercepted.fulfill({ contentType: 'text/javascript; charset=utf-8', body: viewerBytes });
      if (url.pathname === '/api/project-materials/open') {
        const headers = intercepted.request().headers();
        const response = await invoke(url.pathname + url.search, headers.cookie || '');
        return intercepted.fulfill({ status: response.status, headers: response.headers, json: response.data });
      }
      return intercepted.fulfill({ status: 404, body: '' });
    });
    const useCookie = async cookie => {
      await context.clearCookies();
      if (cookie) {
        const split = cookie.indexOf('=');
        await context.addCookies([{ name: cookie.slice(0, split), value: cookie.slice(split + 1), url: baseURL }]);
      }
    };
    await page.goto(baseURL + '/');
    await useCookie(users.member.cookie);
    await page.evaluate(id => window.openDocument(id), guideId);
    await page.locator('#viewer pre').getByText('# Alpha guide').waitFor();
    await page.locator('#viewer .project-materials-viewer-back').click();
    await page.locator('#list').waitFor({ state: 'visible' });
    assert.equal((await page.evaluate(() => window.returned)).projectId, 'alpha');
    await page.evaluate(id => window.openDocument(id), privateId);
    await page.getByText('Файл больше недоступен. Вернитесь к материалам и обновите список.', { exact: true }).waitFor();
    await page.locator('#viewer .project-materials-viewer-back').click();
    await page.locator('#list').waitFor({ state: 'visible' });
    await useCookie(users.foreign.cookie);
    await page.evaluate(id => window.openDocument(id), guideId);
    await page.getByText('Нет доступа к документу. Вернитесь к материалам и выберите другой файл.', { exact: true }).waitFor();
    await page.locator('#viewer .project-materials-viewer-back').click();
    await page.locator('#list').waitFor({ state: 'visible' });
    await useCookie('');
    await page.evaluate(id => window.openDocument(id), guideId);
    await page.getByText('Нет доступа к документу. Вернитесь к материалам и выберите другой файл.', { exact: true }).waitFor();
    assert.deepEqual(errors, []);
    assert.equal(popups.length, 0);
  } finally { await browser.close(); }
});
