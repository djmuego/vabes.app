import path from 'node:path';

/** Absolute Node candidates in search order after bundled `node/node.exe`. Luna path is intentionally excluded. */
export const NODE_CANDIDATE_ABSOLUTES = [
  'D:\\project\\tools\\node\\node-v24.20.0-win-x64\\node.exe',
  'Z:\\tools\\node\\node-v24.20.0-win-x64\\node.exe',
];

export const NODE_REJECTED_PATH_FRAGMENT = 'AI-Assistant-Luna';

export function nodeMajorVersion(versionString) {
  const v = String(versionString || '').trim().replace(/^v/, '');
  const major = Number.parseInt(v.split('.')[0], 10);
  return Number.isFinite(major) ? major : 0;
}

export function isNodeRuntimeSupported(versionString) {
  return nodeMajorVersion(versionString) >= 24;
}

export function buildNodeCandidates(root) {
  const bases = [
    path.join(root, 'node', 'node.exe'),
    ...NODE_CANDIDATE_ABSOLUTES,
  ];
  return bases.filter((entry) => !String(entry).includes(NODE_REJECTED_PATH_FRAGMENT));
}