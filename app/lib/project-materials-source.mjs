/** Build catalogue records from a trusted project binding and an injected workspace guard.
 * Call only on the server after authentication and project authorization. */
import path from 'node:path';
import { createHash } from 'node:crypto';

const PROJECT = /^[a-z0-9_-]{1,64}$/i;
const CATEGORIES = Object.freeze([
  ['prompts','knowledge/prompts'], ['skills','knowledge/skills'],
  ['methodologies','knowledge/methodologies'], ['owner-prompts','knowledge/owner-prompts'],
  ['repos','knowledge/repos'], ['stacks','knowledge/stacks'],
]);
const DOCUMENT = /\.(?:md|txt)$/i;
const SAFE_NAME = /^[^\u0000-\u001f\u007f/\\]+$/u;

/** `scope` is server-owned, never decoded from the client's request. */
export async function loadProjectMaterials({ requestProject, scope, listWorkspaceFiles } = {}) {
  const unavailable = () => ({ snapshot: { projectId: typeof requestProject === 'string' && PROJECT.test(requestProject) ? requestProject : null, state:'unavailable', items:[] }, references:new Map() });
  if (typeof requestProject !== 'string' || !PROJECT.test(requestProject) || !scope || scope.authorized !== true || scope.projectId !== requestProject || !['owner','project'].includes(scope.role) || typeof scope.workspaceRoot !== 'string' || !path.isAbsolute(scope.workspaceRoot) || typeof listWorkspaceFiles !== 'function') return unavailable();
  const env = { VABES_MCP_WORKSPACE_PROJECT:requestProject, VABES_MCP_ALLOWED_PROJECTS:requestProject, VABES_MCP_KNOWLEDGE_ROOT:scope.workspaceRoot };
  async function list(relativePath) {
    const data = await listWorkspaceFiles({project:requestProject,path:relativePath},{env});
    if (!data || data.project !== requestProject || data.path !== relativePath || data.truncated !== false || !Array.isArray(data.entries)) throw new Error('invalid-listing');
    return data.entries;
  }
  try {
    await list(''); // Establish that the registered workspace is reachable before treating missing folders as empty.
    const items = [], references = new Map();
    for (const [category, folder] of CATEGORIES) {
      if (category === 'owner-prompts' && scope.role !== 'owner') continue;
      let entries;
      try { entries = await list(folder); }
      catch (error) { if (error?.code === 'not-found') continue; throw error; }
      for (const entry of entries) {
        if (!entry || typeof entry.name !== 'string' || !SAFE_NAME.test(entry.name) || typeof entry.directory !== 'boolean') throw new Error('invalid-entry');
        if (entry.directory || !DOCUMENT.test(entry.name)) continue;
        const relativePath = `${folder}/${entry.name}`;
        const digest = createHash('sha256').update(`${requestProject}\0${relativePath}`).digest('hex');
        const openId = `doc:${digest}`;
        if (references.has(openId)) throw new Error('duplicate-entry');
        references.set(openId, {projectId:requestProject, path:relativePath});
        items.push({projectId:requestProject,id:`doc-${digest.slice(0,48)}`,category,title:entry.name,description:'',tags:[],visibility:category==='owner-prompts'?'owner':'project',kind:'file',sourceState:'available',openId});
      }
    }
    return {snapshot:{projectId:requestProject,state:'ready',ownerAuthorized:scope.role==='owner',items},references};
  } catch { return unavailable(); }
}
