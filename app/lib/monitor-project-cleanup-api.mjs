import { authorizeLocalRequest } from './local-request-auth.mjs';

const MAX_BODY_BYTES = 4096;

function json(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

function readBoundedBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let length = 0;
    let oversized = false;
    req.on('data', (chunk) => {
      length += chunk.length;
      if (length > MAX_BODY_BYTES) { oversized = true; return; }
      if (!oversized) chunks.push(chunk);
    });
    req.on('end', () => oversized ? reject(new Error('body-too-large')) : resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', () => reject(new Error('request-error')));
  });
}

function authorized(req, token, port) {
  return authorizeLocalRequest(req, { token, port, requireToken: true }).ok;
}

function parseJson(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}

/**
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {{ token: string, port?: number, cleanup: ReturnType<import('./project-cleanup.mjs').createProjectCleanup>, projects: Record<string, unknown>, cycles: Array<unknown> }} ctx
 */
export async function handleMonitorProjectCleanupApi(req, res, ctx) {
  const pathname = req.url?.split('?')[0] || '';
  if (!pathname.startsWith('/api/project-cleanup/')) return false;
  const port = Number(ctx.port ?? 7090);
  if (!authorized(req, ctx.token, port)) {
    json(res, 403, { ok: false, error: 'forbidden' });
    return true;
  }

  if (pathname === '/api/project-cleanup/scan' && req.method === 'POST') {
    let body;
    try { body = parseJson(await readBoundedBody(req)); } catch (e) {
      json(res, e.message === 'body-too-large' ? 413 : 400, { ok: false, error: e.message });
      return true;
    }
    const projectKey = body?.project;
    const record = ctx.projects?.[projectKey];
    if (!projectKey || !record) {
      json(res, 400, { ok: false, error: 'unknown-project' });
      return true;
    }
    const cycles = (ctx.cycles || []).filter((c) => c?.project === projectKey);
    const job = ctx.cleanup.createJob(projectKey);
    void (async () => {
      const plan = await ctx.cleanup.scanProject(projectKey, record, cycles);
      await ctx.cleanup.finishScan(job, plan);
    })();
    json(res, 200, { ok: true, jobId: job.id });
    return true;
  }

  if (pathname === '/api/project-cleanup/apply' && req.method === 'POST') {
    let body;
    try { body = parseJson(await readBoundedBody(req)); } catch (e) {
      json(res, e.message === 'body-too-large' ? 413 : 400, { ok: false, error: e.message });
      return true;
    }
    const ownerHeader = String(req.headers?.['x-vabes-owner-action'] || '');
    try {
      const job = await ctx.cleanup.applyPlan(body?.jobId, Number(body?.confirmCount), { ownerHeader });
      json(res, 200, { ok: true, state: job.state, result: job.result });
    } catch (error) {
      const code = error.code || 'apply-failed';
      const status = code === 'owner-action-required' || code === 'confirm-mismatch' || code === 'plan-expired' ? 403 : 400;
      json(res, status, { ok: false, error: code });
    }
    return true;
  }

  if (pathname === '/api/project-cleanup/job' && req.method === 'GET') {
    const id = new URL(req.url, 'http://127.0.0.1').searchParams.get('id');
    const job = id ? ctx.cleanup.getJob(id) : null;
    if (!job) {
      json(res, 404, { ok: false, error: 'job-not-found' });
      return true;
    }
    json(res, 200, {
      ok: true,
      id: job.id,
      state: job.state,
      projectKey: job.projectKey,
      plan: job.plan,
      progress: job.progress,
      result: job.result,
      applied: job.applied,
    });
    return true;
  }

  res.setHeader('Allow', 'GET, POST');
  json(res, 405, { ok: false, error: 'method-not-allowed' });
  return true;
}