import path from 'node:path';

export const NODE_REJECTED_PATH_FRAGMENT = 'AI-Assistant-Luna';

export function nodeMajorVersion(versionString) {
  const v = String(versionString || '').trim().replace(/^v/, '');
  const major = Number.parseInt(v.split('.')[0], 10);
  return Number.isFinite(major) ? major : 0;
}

export function isNodeRuntimeSupported(versionString) {
  return nodeMajorVersion(versionString) >= 24;
}

export function buildNodeCandidates(root, { toolDirs = [] } = {}) {
  const extra = (Array.isArray(toolDirs) ? toolDirs : [])
    .map((dir) => path.join(path.resolve(String(dir)), 'node.exe'));
  const bases = [path.join(root, 'node', 'node.exe'), ...extra];
  return bases.filter((entry) => !String(entry).includes(NODE_REJECTED_PATH_FRAGMENT));
}