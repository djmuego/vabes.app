import crypto from 'node:crypto';

/** AUD-15: named slices of GET /api/status (full response shape unchanged without ?sections=). */
export const STATUS_SECTION_NAMES = [
  'projects',
  'lanes',
  'events',
  'connectors',
  'diagnostics',
  'disk',
  'ownerQuestions',
  'tokensSummary',
];

const SECTION_FIELDS = {
  projects: ['projects', 'power', 'projectRegistry'],
  lanes: ['lanes', 'summary', 'feed', 'caps', 'guard'],
  events: ['releasesToday', 'blockedToday', 'systemEvents', 'bottlenecks', 'attention', 'apps'],
  connectors: ['mcp', 'connectorStatus', 'owl', 'telegram'],
  diagnostics: ['diagnostics', 'machine', 'logs', 'runtime', 'node', 'clientBuild'],
  disk: ['disk'],
  ownerQuestions: ['decisions'],
  tokensSummary: ['tokens', 'attentionPolicy'],
};

const CORE_KEYS = new Set(['version', 'started', 'clientBuild', 'node', 'now']);

function sectionSlice(body, name) {
  const slice = {};
  for (const key of SECTION_FIELDS[name] || []) {
    if (Object.prototype.hasOwnProperty.call(body, key)) slice[key] = body[key];
  }
  return slice;
}

function stabilizeSliceValue(key, value) {
  if (key === 'diagnostics' && value && typeof value === 'object') {
    const d = { ...value };
    if (d.loopLag && typeof d.loopLag === 'object') {
      const { at, ...loopLag } = d.loopLag;
      d.loopLag = loopLag;
    }
    return d;
  }
  if (key === 'machine' && value && typeof value === 'object') {
    const m = { ...value };
    delete m.cpu;
    if (typeof m.ramFreeGB === 'number') m.ramFreeGB = Math.floor(m.ramFreeGB);
    if (m.disk && typeof m.disk.freeGB === 'number') {
      m.disk = { ...m.disk, freeGB: Math.floor(m.disk.freeGB) };
    }
    if (m.procs && typeof m.procs === 'object') {
      const { at, ...procs } = m.procs;
      m.procs = procs;
    }
    return m;
  }
  if (key === 'logs' && value && typeof value === 'object') {
    const { at, ...rest } = value;
    return rest;
  }
  if (key === 'projects' && Array.isArray(value)) {
    return value.map((p) => {
      if (!p || typeof p !== 'object') return p;
      const { ageMin, ...rest } = p;
      return rest;
    });
  }
  if (key === 'lanes' && Array.isArray(value)) {
    return value.map((l) => {
      if (!l || typeof l !== 'object') return l;
      const { recent, ...rest } = l;
      return rest;
    });
  }
  return value;
}

function sectionSliceForFingerprint(body, name) {
  const slice = sectionSlice(body, name);
  for (const key of Object.keys(slice)) {
    slice[key] = stabilizeSliceValue(key, slice[key]);
  }
  return slice;
}

export function sectionFingerprint(body, name) {
  return crypto.createHash('sha256').update(JSON.stringify(sectionSliceForFingerprint(body, name))).digest('hex').slice(0, 16);
}

export function createSectionedStatus({ compute }) {
  let fingerprints = Object.create(null);
  let versions = Object.fromEntries(STATUS_SECTION_NAMES.map((n) => [n, 0]));

  return {
    refresh() {
      const raw = compute();
      for (const name of STATUS_SECTION_NAMES) {
        const fp = sectionFingerprint(raw, name);
        if (fingerprints[name] !== fp) {
          versions[name] = (versions[name] || 0) + 1;
          fingerprints[name] = fp;
        }
      }
      return { body: { ...raw, versions: { ...versions } } };
    },
    versions() {
      return { ...versions };
    },
  };
}

export function parseStatusSectionQuery(param) {
  if (!param || !String(param).trim()) return null;
  const want = new Set();
  for (const part of String(param).split(',')) {
    const name = part.trim();
    if (name && STATUS_SECTION_NAMES.includes(name)) want.add(name);
  }
  return want.size ? want : null;
}

export function pickStatusSections(full, wanted) {
  const versions = full.versions || {};
  const out = { versions: { ...versions } };
  for (const key of CORE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(full, key)) out[key] = full[key];
  }
  for (const name of wanted) {
    for (const key of SECTION_FIELDS[name] || []) {
      if (Object.prototype.hasOwnProperty.call(full, key)) out[key] = full[key];
    }
  }
  return out;
}

export function fullStatusTopLevelKeys(body) {
  return Object.keys(body).filter((k) => k !== 'versions').sort();
}

export function sectionVersionDelta(prev, next, names = STATUS_SECTION_NAMES) {
  const changed = [];
  for (const name of names) {
    if ((prev?.[name] ?? 0) !== (next?.[name] ?? 0)) changed.push(name);
  }
  return changed;
}