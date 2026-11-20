import path from 'node:path';

const PROJECT = /^[a-z0-9_-]{1,64}$/i;

function expiryMs(value) {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'string') return Date.parse(value);
  return Number.isSafeInteger(value) ? value : NaN;
}

/**
 * Candidate bridge for server-owned session and project-grant lookups.
 * Neither lookup is implemented here; missing dependencies deny all requests.
 */
export function createProjectMaterialsAuthorizer({ getSession, getProjectGrant, projects, now = Date.now } = {}) {
  return async function authorizeProject(req, projectId) {
    if (typeof getSession !== 'function' || typeof getProjectGrant !== 'function' ||
        typeof now !== 'function' || typeof projectId !== 'string' ||
        !PROJECT.test(projectId) || /^all$/i.test(projectId)) return null;
    let registry, workspaceRoot;
    try {
      registry = typeof projects === 'function' ? projects() : projects;
      if (!registry || !Object.hasOwn(registry, projectId)) return null;
      workspaceRoot = registry[projectId]?.folder;
    } catch { return null; }
    if (typeof workspaceRoot !== 'string' || !path.isAbsolute(workspaceRoot)) return null;
    try {
      const session = await getSession(req);
      const actorId = session?.user?.id;
      const expiresAt = expiryMs(session?.session?.expiresAt);
      if (typeof actorId !== 'string' || !actorId.trim() || actorId !== actorId.trim() ||
          actorId.length > 128 || !Number.isFinite(expiresAt) || expiresAt <= now()) return null;
      const role = await getProjectGrant({ actorId, projectId, workspaceRoot });
      if (role !== 'owner' && role !== 'project') return null;
      return { actorId, projectId, role, expiresAt };
    } catch { return null; }
  };
}
