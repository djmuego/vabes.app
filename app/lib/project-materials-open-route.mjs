import path from 'node:path';
import { Readable } from 'node:stream';
import { authorizeLocalRequest } from './local-request-auth.mjs';
import { handleChatFiles } from './chats-files.mjs';

const PROJECT = /^[a-z0-9_-]{1,64}$/i;
const HANDLE = /^doc:[a-f0-9]{64}$/;
const HEADERS = Object.freeze({
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
});

function send(res, status, errorOrPayload) {
  res.writeHead(status, HEADERS);
  res.end(JSON.stringify(status === 200 ? errorOrPayload : { ok: false, error: errorOrPayload }));
}

async function existingPreview(req, { project, relativePath, token, projects, previewFiles }) {
  const inner = Readable.from([]);
  inner.method = 'GET';
  inner.url = '/api/chat-files?' + new URLSearchParams({ project, path: relativePath, view: 'preview' });
  inner.headers = {
    host: req.headers.host,
    ...(req.headers.origin ? { origin: req.headers.origin } : {}),
    'x-loops-token': token,
  };
  let status = 500;
  let body = '';
  const capture = {
    headersSent: false,
    writeHead(code) { status = code; this.headersSent = true; },
    end(value) { body = String(value ?? ''); },
  };
  await previewFiles(inner, capture, { token, projects });
  let payload;
  try { payload = JSON.parse(body); } catch { return { status: 503 }; }
  return { status, payload };
}

/**
 * The caller must supply a trusted account/session plus project-role authorizer.
 * Its result is never read from request fields. An absent authorizer denies all opens.
 */
export function createProjectMaterialsOpenRoute({
  token, port, projects, authorizeProject, loadMaterials, listWorkspaceFiles,
  previewFiles = handleChatFiles, now = Date.now,
} = {}) {
  return async function openProjectMaterial(req, res) {
    if (req.method !== 'GET') return send(res, 405, 'method-not-allowed');
    if (!authorizeLocalRequest(req, { token, port, requireToken: true, strictFetchSite: true }).ok) {
      return send(res, 403, 'forbidden');
    }
    if (typeof authorizeProject !== 'function') return send(res, 403, 'forbidden');
    let url;
    try { url = new URL(req.url, `http://${req.headers.host}`); }
    catch { return send(res, 400, 'invalid-request'); }
    const keys = [...url.searchParams.keys()].sort();
    if (url.pathname !== '/api/project-materials/open' || url.hash || keys.length !== 2 ||
        keys[0] !== 'id' || keys[1] !== 'project') return send(res, 400, 'invalid-request');
    const project = url.searchParams.get('project');
    const id = url.searchParams.get('id');
    if (!PROJECT.test(project || '') || /^all$/i.test(project) || !HANDLE.test(id || '')) {
      return send(res, 400, 'invalid-request');
    }
    // Capture the registered folder before the first asynchronous lookup.
    let record;
    try {
      const registry = typeof projects === 'function' ? projects() : projects;
      if (!registry || !Object.hasOwn(registry, project)) return send(res, 403, 'forbidden');
      const folder = registry[project]?.folder;
      if (typeof folder !== 'string' || !path.isAbsolute(folder)) return send(res, 403, 'forbidden');
      record = Object.freeze({ projectId: project, workspaceRoot: folder });
    } catch { return send(res, 503, 'source-unavailable'); }
    let actor;
    try { actor = await authorizeProject(req, record); }
    catch { return send(res, 403, 'forbidden'); }
    if (!actor || typeof actor.actorId !== 'string' || !actor.actorId ||
        actor.projectId !== project || actor.workspaceRoot !== record.workspaceRoot ||
        !['project', 'owner'].includes(actor.role) ||
        !Number.isFinite(actor.expiresAt) || actor.expiresAt <= now()) {
      return send(res, 403, 'forbidden');
    }
    const root = record.workspaceRoot;
    if (typeof loadMaterials !== 'function' || typeof listWorkspaceFiles !== 'function') {
      return send(res, 503, 'source-unavailable');
    }
    let current;
    try {
      current = await loadMaterials({ requestProject: project,
        scope: { authorized: true, projectId: project, role: actor.role, workspaceRoot: root },
        listWorkspaceFiles });
    } catch { return send(res, 503, 'source-unavailable'); }
    if (current?.snapshot?.state !== 'ready' || !(current.references instanceof Map)) {
      return send(res, 503, 'source-unavailable');
    }
    const ref = current.references.get(id);
    if (!ref || ref.projectId !== project || typeof ref.path !== 'string') return send(res, 404, 'not-found');
    // Keep the preview on the exact root used for the authorized catalogue.
    const boundProjects = { [project]: { folder: root } };
    let result;
    try {
      result = await existingPreview(req, { project, relativePath: ref.path, token, projects: boundProjects, previewFiles });
    } catch { return send(res, 503, 'source-unavailable'); }
    if (result.status === 404 || result.status === 403) return send(res, 404, 'not-found');
    if (result.status !== 200 || result.payload?.ok !== true) return send(res, 503, 'source-unavailable');
    if (result.payload.kind !== 'text' && result.payload.kind !== 'image') {
      return send(res, 415, 'preview-unavailable');
    }
    return send(res, 200, result.payload);
  };
}
