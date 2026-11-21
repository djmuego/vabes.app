import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { handleChatFiles } from '../../../../app/lib/chats-files.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.VABES_PLAYWRIGHT_PATH || path.join(os.homedir(),
  '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const root = path.resolve(import.meta.dirname, '../../../..');
const [candidatePath, scriptPath] = process.argv.slice(2);
const candidate = candidatePath ? await fs.readFile(candidatePath, 'utf8') : null;
const script = await fs.readFile(scriptPath || path.join(root, 'app/chats-files-ui.js'));
const sha256 = data => createHash('sha256').update(data).digest('hex');
const origin = 'http://127.0.0.1:7302';
const token = 'fixture-token';
let section = `<section data-project="sample"><div class="chats-files-bar"><button data-files-root></button><span data-files-directory></span>
<button data-files-select></button><input type="file" data-files-upload hidden></div>
<div data-files-status></div><div><div data-files-tree></div><div data-files-preview></div></div></section>`;
if (candidate) {
  assert.match(candidate, /src="\/chat-workspace\/files\.js"/);
  section = candidate.match(/<section class="chats-files" data-chat-files[\s\S]*?<\/section>/)?.[0];
  assert.ok(section, 'composed Chats Files markup');
  section = section.replace(/\$\{[^}]+\}/g, '').replace('data-project=""', 'data-project="sample"');
}
const html = `<!doctype html><meta charset="utf-8">${section}
<script src="/chat-workspace/files.js"></script>
<script>VabesChatsFiles.mount(document.querySelector('section'),{token:'fixture-token',language:'ru'})</script>`;
const textSample = 'Тестовое вложение';
const samples = {
  'note.txt': textSample,
  'guide.md': '# Справка',
  'pixel.png': Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGSsAAAAASUVORK5CYII=', 'base64'),
  'archive.bin': Buffer.from([0, 65, 66]),
};
let browser;
const project = await fs.mkdtemp(path.join(os.tmpdir(), 'vabes-files-preview-'));
try {
  for (const [name, bytes] of Object.entries(samples)) await fs.writeFile(path.join(project, name), bytes);
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  const errors = [], checks = [], requests = [];
  let denyPreview = false;
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async intercepted => {
    const url = new URL(intercepted.request().url());
    if (url.origin !== origin) return intercepted.abort();
    if (url.pathname === '/') return intercepted.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    if (url.pathname === '/chat-workspace/files.js') return intercepted.fulfill({ contentType: 'application/javascript', body: script });
    if (url.pathname !== '/api/chat-files') return intercepted.fulfill({ status: 404, body: '' });
    const req = { method: 'GET', url: url.pathname + url.search,
      headers: { ...intercepted.request().headers(), host: url.host } };
    if (denyPreview && url.searchParams.get('view') === 'preview') delete req.headers['x-loops-token'];
    let status, headers, body;
    await handleChatFiles(req, {
      writeHead(code, values) { status = code; headers = values; this.headersSent = true; },
      end(value) { body = value; },
    }, { token, projects: { sample: { folder: project } } });
    requests.push({ name: url.searchParams.get('path'), view: url.searchParams.get('view'), status });
    return intercepted.fulfill({ status, headers, body });
  });
  await page.goto(origin);
  const panel = page.locator('[data-files-preview]');
  const close = async () => {
    await panel.getByRole('button', { name: 'Закрыть просмотр' }).click();
    await panel.waitFor({ state: 'hidden' });
  };
  const open = name => page.getByRole('button', { name, exact: true }).click();
  for (const [name, content] of Object.entries(samples)) {
    for (let attempt = 0; attempt < 2; attempt++) {
      await open(name);
      if (typeof content === 'string') await panel.locator('pre').getByText(content, { exact: true }).waitFor();
      else if (name.endsWith('.png')) await page.waitForFunction(() => document.querySelector('[data-files-preview] img')?.naturalWidth === 1);
      else await panel.getByText('Этот файл доступен для скачивания.', { exact: true }).waitFor();
      assert.equal(await panel.getByRole('button', { name: 'Скачать' }).isEnabled(), true);
      await close();
    }
    assert.equal(requests.filter(row => row.name === name && row.view === 'preview' && row.status === 200).length, 2);
    checks.push(`${name} opens and reopens`);
  }
  await fs.unlink(path.join(project, 'note.txt'));
  await open('note.txt');
  await panel.getByText('Файл или папка больше недоступны.', { exact: true }).waitFor();
  assert.equal(await panel.locator('pre,img').count(), 0);
  assert.equal(requests.at(-1).status, 404);
  assert.equal(await panel.getByRole('button', { name: 'Скачать' }).isDisabled(), true, 'removed file still offers Download');
  await close();
  await open('guide.md');
  await panel.locator('pre').getByText(samples['guide.md'], { exact: true }).waitFor();
  checks.push('removed file clears preview, disables download and leaves other files usable');
  denyPreview = true;
  await open('pixel.png');
  await panel.getByText('Нет доступа к файлам проекта.', { exact: true }).waitFor();
  assert.equal(requests.at(-1).status, 403);
  assert.equal(await panel.locator('pre,img').count(), 0);
  assert.equal(await panel.getByRole('button', { name: 'Скачать' }).isDisabled(), true);
  assert.equal((await panel.innerText()).includes(project), false);
  await close();
  denyPreview = false;
  await open('pixel.png');
  await page.waitForFunction(() => document.querySelector('[data-files-preview] img')?.naturalWidth === 1);
  checks.push('403 gives a safe error and no download, then an authorized retry decodes the image');
  assert.deepEqual(errors, []);
  const output = path.join(root, '.tmp/project-materials-viewer-1120',
    candidate ? 'chat-files-composed-1121' : 'chat-files-preview-1121');
  await fs.mkdir(output, { recursive: true });
  await fs.writeFile(path.join(output, 'result.json'), JSON.stringify({
    candidateSha256: candidate && sha256(candidate), scriptSha256: sha256(script), checks, requests, errors,
  }, null, 2) + '\n');
  console.log(`${checks.length}/${checks.length} chat Files browser checks passed`);
} finally {
  await browser?.close();
  if (path.dirname(project) === path.resolve(os.tmpdir()) && path.basename(project).startsWith('vabes-files-preview-')) {
    await fs.rm(project, { recursive: true, force: true });
  }
}
