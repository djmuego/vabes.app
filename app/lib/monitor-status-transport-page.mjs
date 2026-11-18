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

const CHROME_SECS = new Set(['overview', 'lanes', 'project', 'chats', 'decisions', 'alerts', 'tokens', 'logs', 'settings']);

const VIEW_PRIMARY_SEC = {
  overview: 'overview',
  own: 'decisions',
  alerts: 'alerts',
  lanes: 'lanes',
  tokens: 'tokens',
  logs: 'logs',
  settings: 'settings',
  project: 'project',
  chats: 'chats',
};

/** Which dashboard views to repaint after a partial status update (section + current page). */
export function planStatusRenders(changedSections, sec) {
  const views = viewsForSections(changedSections);
  const out = new Set();
  for (const view of views) {
    const primary = VIEW_PRIMARY_SEC[view];
    if (primary) {
      if (sec === primary) out.add(view);
      continue;
    }
    if (CHROME_SECS.has(sec)) out.add(view);
  }
  return out;
}

export function shouldRepaintView(view, changedSections, sec) {
  if (!changedSections?.length) return true;
  return planStatusRenders(changedSections, sec).has(view);
}