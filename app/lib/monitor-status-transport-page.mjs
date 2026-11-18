/** AUD-15: which dashboard views depend on which status sections. */

export const STATUS_VIEW_SECTIONS = {
  header: ['lanes', 'events', 'diagnostics'],
  neck: ['events', 'lanes'],
  tiles: ['diagnostics', 'events'],
  overview: ['projects', 'lanes'],
  own: ['ownerQuestions'],
  lanes: ['lanes', 'events'],
  projects: ['projects', 'lanes'],
  alerts: ['events', 'lanes'],
  dock: ['lanes'],
  logs: ['diagnostics'],
  tokens: ['tokensSummary'],
  settings: ['connectors', 'diagnostics'],
  chats: ['lanes', 'connectors'],
  project: ['projects', 'lanes', 'ownerQuestions'],
};

export function viewsForSections(changedSections) {
  const changed = new Set(changedSections || []);
  if (!changed.size) return new Set(Object.keys(STATUS_VIEW_SECTIONS));
  const views = new Set();
  for (const [view, deps] of Object.entries(STATUS_VIEW_SECTIONS)) {
    if (deps.some((d) => changed.has(d))) views.add(view);
  }
  return views;
}

export function mergePartialStatus(current, patch) {
  if (!patch || typeof patch !== 'object') return current;
  const next = { ...(current || {}) };
  for (const [key, value] of Object.entries(patch)) {
    if (key === 'versions' && value && typeof value === 'object') {
      next.versions = { ...(next.versions || {}), ...value };
    } else if (key !== 'versions') {
      next[key] = value;
    }
  }
  return next;
}

export function diffSectionVersions(prev, next) {
  const changed = [];
  const a = prev || {};
  const b = next || {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (a[key] !== b[key]) changed.push(key);
  }
  return changed;
}