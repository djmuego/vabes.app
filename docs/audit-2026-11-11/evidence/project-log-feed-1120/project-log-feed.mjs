const eventKinds = new Set([
  'AUDIT', 'BLOCKED', 'DONE', 'ERROR', 'FAIL', 'HOLD', 'IDLE', 'LOG',
  'MODULE_DONE', 'PAUSE', 'READY', 'RELEASE', 'REVIEW', 'VERDICT',
]);

function eventSeverity(row, kind) {
  if (row.timeout === true || (Number.isInteger(row.exit) && row.exit !== 0) ||
      kind === 'ERROR' || kind === 'FAIL') return 'error';
  return kind === 'BLOCKED' || kind === 'HOLD' ? 'warning' : 'info';
}

function cycleFolders(snapshot, projectKey) {
  const projects = snapshot.projectRegistry?.projects;
  const project = Array.isArray(projects) ? projects.find(row => row?.key === projectKey) : null;
  const cycles = Array.isArray(project?.cycles) ? project.cycles : [];
  return new Map(cycles.filter(row => typeof row?.folder === 'string' && row.folder)
    .map(row => {
      const windows = /^[a-z]:[\\/]/i.test(row.folder);
      const folder = windows ? row.folder.replaceAll('/', '\\').toLowerCase() : row.folder;
      return [row.n, folder];
    }));
}

/** Project-scoped projection of the live monitor's bounded recent feed. No raw log text. */
export function projectLogFeed(snapshot, projectKey, { cycle, severity } = {}) {
  if (typeof projectKey !== 'string' || !projectKey || !Array.isArray(snapshot?.lanes) || !Array.isArray(snapshot.feed) ||
      !Array.isArray(snapshot.projects) || !snapshot.projects.some(row => row?.key === projectKey)) {
    return { state: 'unavailable', entries: [] };
  }
  const lanes = new Map(snapshot.lanes.filter(row => row?.key === projectKey)
    .map(row => [row.n, row.project]));
  const folders = cycleFolders(snapshot, projectKey);
  const entries = [];
  const seen = new Set();
  for (const row of snapshot.feed) {
    if (!row || !Number.isSafeInteger(row.n) || !lanes.has(row.n) ||
        typeof row.project !== 'string' || row.project !== lanes.get(row.n) ||
        (row.key !== undefined && row.key !== projectKey) ||
        !Number.isSafeInteger(row.t) || row.t <= 0 || (cycle != null && row.n !== cycle)) continue;

    const kind = eventKinds.has(row.type) ? row.type : 'OTHER';
    const level = eventSeverity(row, kind);
    if (severity != null && level !== severity) continue;
    const sequence = Number.isSafeInteger(row.k) ? row.k : null;
    const identity = JSON.stringify([folders.get(row.n) ?? row.n, row.t, sequence, kind, level]);
    if (seen.has(identity)) continue;
    seen.add(identity);
    entries.push({ projectKey, cycle: row.n, at: row.t, source: 'cycle', kind, severity: level });
  }
  entries.sort((a, b) => b.at - a.at);
  return { state: 'available', entries };
}
