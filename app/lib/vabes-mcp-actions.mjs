/** Bounded MCP write: an untrusted architect note, never an executable task. */
import fs from 'node:fs';
import path from 'node:path';
import { normalizeMcpProjectKey, readBoardStatus, workProjectAllowed } from './vabes-mcp-board-status.mjs';
import { maskMcpSecrets } from './vabes-mcp-secret-mask.mjs';

const PROJECT_KEY = /^[a-z0-9_-]{1,64}$/i;
const REQUEST_KEY = /^[a-z0-9][a-z0-9_-]{15,63}$/i;

export async function writeProjectNote(input, {
  root = process.env.VABES_MCP_KNOWLEDGE_ROOT || path.resolve(import.meta.dirname, '..', '..'),
  env = process.env,
  readStatus = readBoardStatus,
  io = fs,
} = {}) {
  const project = input?.project;
  const text = input?.text;
  const requestId = input?.requestId;
  if (typeof project !== 'string' || !PROJECT_KEY.test(project)
    || typeof text !== 'string' || text.trim().length < 2 || text.length > 800
    || typeof requestId !== 'string' || !REQUEST_KEY.test(requestId)) {
    throw new Error('Invalid project, note, or request ID');
  }
  const norm = normalizeMcpProjectKey(project);
  if (!workProjectAllowed(norm, env)) {
    throw new Error('Project is not available in this connector scope');
  }
  const workEnv = { ...env };
  delete workEnv.VABES_MCP_STATUS_PROJECTS;
  const status = await readStatus(norm, { env: workEnv });
  if (!status?.project || normalizeMcpProjectKey(status.project.key) !== norm || status.error) {
    throw new Error('Project is not available in this connector scope');
  }
  const dir = path.join(root, '.dispatch', 'mcp-architect-notes');
  io.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${requestId}.json`);
  const record = {
    v: 1,
    source: 'mcp-agent-untrusted',
    project,
    requestId,
    text: maskMcpSecrets(text.trim()),
    createdAt: new Date().toISOString(),
  };
  try {
    io.writeFileSync(file, JSON.stringify(record) + '\n', { encoding: 'utf8', flag: 'wx' });
    return { saved: true, duplicate: false, project, requestId };
  } catch (error) {
    if (error?.code === 'EEXIST') return { saved: true, duplicate: true, project, requestId };
    throw error;
  }
}
