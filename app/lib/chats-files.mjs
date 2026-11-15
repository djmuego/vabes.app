import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { resolveChatDispatchDir } from './chat-sessions.mjs';
import { validWorkspaceName, withinWorkspace, locateWorkspacePath } from './project-workspace-file-guard.mjs';
import { ALL_PROJECTS_SCOPE, normalizeWorkspaceSettings, validateProjectsRoot } from './projects-root.mjs';
import { createChatFilesListCache } from './chats-files-list-cache.mjs';

const listDirCache = createChatFilesListCache();

const MAX_UPLOAD = 25 * 1024 * 1024;
const MAX_TEXT = 512 * 1024;
const MAX_IMAGE = 4 * 1024 * 1024;
const IMAGES = new Map([['.png', 'image/png'], ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'], ['.gif', 'image/gif'], ['.webp', 'image/webp']]);

function json(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
}

async function preview(file, size) {
  const image = IMAGES.get(path.extname(file).toLowerCase());
  if (image && size <= MAX_IMAGE) return { kind: 'image', mime: image, base64: (await fs.readFile(file)).toString('base64') };
  if (size > MAX_TEXT) return { kind: 'download' };
  const data = await fs.readFile(file);
  if (data.includes(0)) return { kind: 'download' };
  try { return { kind: 'text', text: new TextDecoder('utf-8', { fatal: true }).decode(data) }; }
  catch { return { kind: 'download' }; }
}

async function upload(req, root, directory, name) {
  const tmp = path.join(directory, '.vabes-upload-' + randomUUID());
  const final = path.join(directory, name);
  const chunks = [];
  let size = 0;
  for await (const data of req) {
    size += data.length;
    if (size <= MAX_UPLOAD) chunks.push(data);
  }
  if (size > MAX_UPLOAD) return { status: 413, error: 'too-large' };
  if (!withinWorkspace(root, await fs.realpath(directory))) return { status: 403, error: 'invalid-path' };
  await fs.writeFile(tmp, Buffer.concat(chunks), { flag: 'wx', mode: 0o600 });
  try {
    await fs.link(tmp, final);
    return { status: 201 };
  } catch (error) {
    if (error.code === 'EEXIST') return { status: 409, error: 'file-exists' };
    throw error;
  } finally { await fs.unlink(tmp).catch(() => {}); }
}

/**
 * @param {{ token: string, projects: object, workspace?: () => { projectsRoot?: string, hidden?: string[] } }} options
 * `project=all` (W196) opens the owner's projects folder from Settings instead of one project.
 */
export async function handleChatFiles(req, res, { token, projects, workspace }) {
  const host = req.headers.host || '';
  if (!token || req.headers['x-loops-token'] !== token ||
      !/^(127\.0\.0\.1|localhost):\d+$/.test(host) ||
      (req.headers.origin && req.headers.origin !== 'http://' + host)) {
    json(res, 403, { ok: false, error: 'forbidden' });
    return;
  }
  const url = new URL(req.url, 'http://127.0.0.1');
  const scopeAll = url.searchParams.get('project') === ALL_PROJECTS_SCOPE;
  const allSettings = scopeAll ? normalizeWorkspaceSettings(typeof workspace === 'function' ? workspace() : null) : null;
  let folder = '';
  if (scopeAll) {
    if (!allSettings.projectsRoot) { json(res, 404, { ok: false, error: 'projects-root-unset' }); return; }
    const checked = validateProjectsRoot(allSettings.projectsRoot);
    if (!checked.ok) { json(res, 404, { ok: false, error: 'projects-root-unavailable' }); return; }
    folder = checked.path;
  } else {
    const project = resolveChatDispatchDir(url.searchParams.get('project'), projects);
    if (!project.ok) { json(res, project.httpStatus, { ok: false, error: project.error }); return; }
    folder = project.pr.folder || path.dirname(project.dispatchDir);
  }
  const relative = url.searchParams.get('path') || '';
  const parts = relative ? relative.split('/') : [];
  const view = url.searchParams.get('view') || 'list';
  const name = url.searchParams.get('name') || '';
  if (relative.length > 2048 || parts.some(part => !validWorkspaceName(part)) || (req.method === 'PUT' && !validWorkspaceName(name))) {
    json(res, 400, { ok: false, error: 'invalid-path' }); return;
  }
  try {
    if (!path.isAbsolute(folder)) { json(res, 404, { ok: false, error: 'workspace-unavailable' }); return; }
    if (scopeAll && parts.length && allSettings.hidden.some(name => name.toLowerCase() === parts[0].toLowerCase())) {
      json(res, 404, { ok: false, error: 'not-found' }); return;
    }
    const root = await fs.realpath(folder);
    const target = await locateWorkspacePath(root, parts);
    const stat = await fs.stat(target);
    if (req.method === 'PUT' && stat.isDirectory()) {
      if (scopeAll && !parts.length) { json(res, 403, { ok: false, error: 'upload-root' }); return; }
      const result = await upload(req, root, target, name);
      json(res, result.status, { ok: !result.error, error: result.error });
      return;
    }
    if (req.method !== 'GET') { json(res, 405, { ok: false, error: 'method-not-allowed' }); return; }
    if (view === 'list' && stat.isDirectory()) {
      const cacheKey = `${root}\0${target}`;
      const cached = listDirCache.get(cacheKey);
      if (cached) {
        json(res, 200, cached);
        return;
      }
      const entries = (await fs.readdir(target, { withFileTypes: true }))
        .filter(entry => validWorkspaceName(entry.name) && (entry.isDirectory() || entry.isFile()))
        .filter(entry => !(scopeAll && !parts.length && allSettings.hidden.some(name => name.toLowerCase() === entry.name.toLowerCase())))
        .map(entry => ({ name: entry.name, directory: entry.isDirectory() }))
        .sort((a, b) => Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name, undefined, { numeric: true }));
      const cap = listDirCache.LIST_CAP;
      const payload = {
        ok: true,
        entries: entries.slice(0, cap),
        truncated: entries.length > cap,
        ...(entries.length > cap ? { note: 'показаны первые 2000' } : {}),
      };
      listDirCache.set(cacheKey, payload);
      json(res, 200, payload);
      return;
    }
    if (view === 'preview' && stat.isFile()) {
      json(res, 200, { ok: true, size: stat.size, ...await preview(target, stat.size) });
      return;
    }
    if (view === 'download' && stat.isFile()) {
      const file = await fs.open(target, 'r');
      const encoded = encodeURIComponent(path.basename(target)).replace(/[!'()*]/g, char => '%' + char.charCodeAt(0).toString(16));
      res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': stat.size,
        'content-disposition': "attachment; filename*=UTF-8''" + encoded, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      await pipeline(file.createReadStream(), res);
      return;
    }
    json(res, 404, { ok: false, error: 'not-found' });
  } catch (error) {
    if (res.headersSent) return;
    const status = error.status || (error.code === 'ENOENT' ? 404 : error.code === 'EACCES' || error.code === 'EPERM' ? 403 : 500);
    json(res, status, { ok: false, error: status === 404 ? 'not-found' : status === 403 ? 'invalid-path' : 'file-error' });
  }
}
