const DEFAULT_PORT = 7090;

function boardPort(env = process.env) {
  const raw = env.LOOPS_MONITOR_PORT;
  if (raw === undefined || raw === '') return DEFAULT_PORT;
  const port = Number(raw);
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : DEFAULT_PORT;
}

function trim(value, limit = 500) {
  return typeof value === 'string' ? value.slice(0, limit) : '';
}

export function normalizeMcpProjectKey(key) {
  return typeof key === 'string' ? key.trim().toLowerCase() : '';
}

/** MCP status-tool project argument: trim, lowercase, then syntax check. */
export function parseMcpStatusProjectArg(raw, { optional = false } = {}) {
  if (raw === undefined || raw === null || raw === '') return optional ? '' : null;
  if (typeof raw !== 'string') return null;
  const norm = normalizeMcpProjectKey(raw);
  if (!norm) return optional ? '' : null;
  if (!/^[a-z0-9_-]{1,64}$/.test(norm)) return null;
  return norm;
}

function projectListAllowed(key, listRaw) {
  const norm = normalizeMcpProjectKey(key);
  if (!norm) return false;
  const raw = String(listRaw || 'vabes').trim();
  if (raw === '*') return true;
  return raw.split(',').map((part) => normalizeMcpProjectKey(part)).filter(Boolean).includes(norm);
}

/** Work scope: files, notes, workspace tools. */
export function workProjectAllowed(key, env = process.env) {
  return projectListAllowed(key, env.VABES_MCP_ALLOWED_PROJECTS);
}

/** Status scope: board_status, project_tasks, cycle_status; defaults to work scope when unset. */
export function statusProjectAllowed(key, env = process.env) {
  const statusRaw = env.VABES_MCP_STATUS_PROJECTS;
  if (statusRaw === undefined || statusRaw === '') {
    return workProjectAllowed(key, env);
  }
  return projectListAllowed(key, statusRaw);
}

function projectsInStatusScope(status, env) {
  return (Array.isArray(status?.projects) ? status.projects : [])
    .filter((project) => statusProjectAllowed(project?.key, env));
}

function lanesInStatusScope(status, env) {
  return (Array.isArray(status?.lanes) ? status.lanes : [])
    .filter((lane) => statusProjectAllowed(lane?.key, env));
}

function projectSummaries(projects) {
  return projects.map((p) => ({ key: trim(p?.key, 64), name: trim(p?.name, 100) }));
}

function buildCycleCatalog(lanes, env) {
  const sorted = [...lanes].sort((a, b) => {
    const ka = normalizeMcpProjectKey(a?.key);
    const kb = normalizeMcpProjectKey(b?.key);
    if (ka !== kb) return ka.localeCompare(kb);
    return (Number(a?.n) || 0) - (Number(b?.n) || 0);
  });
  const truncated = sorted.length > 200;
  const cycles = sorted.slice(0, 200).map((lane) => ({
    project: trim(lane?.key, 64),
    number: Number(lane.n) || 0,
    name: trim(lane.lane, 100),
    role: trim(lane.role, 100),
    vendor: trim(lane.vendor, 100),
    state: trim(lane.state, 30),
  }));
  return { cycles, cyclesTruncated: truncated ? true : undefined };
}

const CYCLE_NUMBER_CAP = 200;

function cyclesByProject(lanes) {
  const grouped = {};
  let count = 0;
  let truncated = false;
  const sorted = [...lanes].sort((a, b) => {
    const ka = normalizeMcpProjectKey(a?.key);
    const kb = normalizeMcpProjectKey(b?.key);
    if (ka !== kb) return ka.localeCompare(kb);
    return (Number(a?.n) || 0) - (Number(b?.n) || 0);
  });
  for (const lane of sorted) {
    const key = normalizeMcpProjectKey(lane?.key);
    if (!key) continue;
    if (count >= CYCLE_NUMBER_CAP) {
      truncated = true;
      break;
    }
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(Number(lane.n) || 0);
    count += 1;
  }
  return { cycles: grouped, ...(truncated ? { cyclesTruncated: true } : {}) };
}

/** Keep the MCP result focused on operational facts; never expose raw logs or configuration. */
export function summarizeBoardStatus(status, projectKey = '', env = process.env) {
  const projects = projectsInStatusScope(status, env);
  const lanes = lanesInStatusScope(status, env);
  const base = {
    connected: true,
    version: trim(status?.version, 40),
    projects: projectSummaries(projects),
  };
  if (!projectKey) {
    const catalog = buildCycleCatalog(lanes, env);
    return {
      ...base,
      lanes: {
        running: lanes.filter((lane) => lane?.state === 'working' || lane?.state === 'running').length,
        hold: lanes.filter((lane) => lane?.state === 'hold').length,
        stopped: lanes.filter((lane) => lane?.state === 'stopped').length,
        waiting: lanes.filter((lane) => lane?.state === 'idle' || lane?.state === 'pause').length,
        limited: lanes.filter((lane) => lane?.state === 'cap').length,
        stalled: lanes.filter((lane) => lane?.state === 'stuck').length,
      },
      mcpEnabled: status?.mcp?.enabled === true,
      cycles: catalog.cycles,
      ...(catalog.cyclesTruncated ? { cyclesTruncated: true } : {}),
    };
  }
  const normKey = normalizeMcpProjectKey(projectKey);
  const project = projects.find((p) => normalizeMcpProjectKey(p?.key) === normKey);
  if (!project) {
    return { ...base, project: null, error: 'Project is not available in this connector scope', projects: base.projects };
  }
  return {
    ...base,
    project: {
      key: trim(project.key, 64),
      name: trim(project.name, 100),
      goal: trim(project.status?.goal),
      blocker: trim(project.status?.blocker),
      nextStep: trim(project.status?.nextStep),
      pipeline: project.status?.pipeline || null,
      lanes: lanes.filter((lane) => normalizeMcpProjectKey(lane?.key) === normKey).map((lane) => ({
        number: Number(lane.n) || 0,
        role: trim(lane.role, 100),
        state: trim(lane.state, 30),
        waiting: trim(lane.waiting, 200),
      })),
    },
  };
}

export function summarizeProjectTasks(status, projectKey, env = process.env) {
  const normKey = normalizeMcpProjectKey(projectKey);
  const projects = projectsInStatusScope(status, env);
  if (!normKey || !statusProjectAllowed(normKey, env)) {
    return {
      project: projectKey,
      error: 'Project is not available in this connector scope',
      projects: projectSummaries(projects),
    };
  }
  const project = projects.find((row) => normalizeMcpProjectKey(row?.key) === normKey);
  if (!project) {
    return {
      project: projectKey,
      error: 'Project is not available in this connector scope',
      projects: projectSummaries(projects),
    };
  }
  const raw = project.status?.tasks;
  const entries = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? Object.entries(raw)
    : Array.isArray(raw) ? raw.map((value, index) => [String(index + 1), value]) : [];
  const tasks = entries.slice(0, 60).map(([key, value]) => ({
    key: trim(key, 100),
    title: trim(typeof value === 'string' ? value : value?.title || value?.name || '', 300),
    ...(value && typeof value === 'object' && typeof value.status === 'string'
      ? { status: trim(value.status, 40) } : {}),
  })).filter((task) => task.key && task.title);
  return {
    project: { key: trim(project.key, 64), name: trim(project.name, 100) },
    tasks,
    total: entries.length,
    truncated: entries.length > 60,
    queue: project.status?.queue || null,
  };
}

export function summarizeCycleStatus(status, projectKey, laneNumber, env = process.env) {
  const projects = projectsInStatusScope(status, env);
  const lanes = lanesInStatusScope(status, env);
  const lane = lanes.find((row) => row?.n === laneNumber);
  if (!lane) {
    return { error: 'No cycle with this number', ...cyclesByProject(lanes) };
  }
  const trueKey = normalizeMcpProjectKey(lane.key);
  const project = projects.find((row) => normalizeMcpProjectKey(row?.key) === trueKey);
  if (!project) {
    return { error: 'No cycle with this number', ...cyclesByProject(lanes) };
  }
  const givenKey = normalizeMcpProjectKey(projectKey);
  const result = {
    project: trim(trueKey, 64),
    number: laneNumber,
    role: trim(lane.role, 100),
    model: trim(lane.model, 100),
    state: trim(lane.state, 40),
    power: trim(lane.power, 40),
    inIteration: lane.inIteration === true && lane.procAlive !== false && lane.state !== 'stopped' && lane.state !== 'hold',
    waiting: trim(lane.waiting, 200),
    lastResult: lane.lastResult ? {
      type: trim(lane.lastResult.type, 40),
      item: trim(lane.lastResult.item, 100),
      text: trim(lane.lastResult.text, 300),
    } : null,
  };
  if (givenKey && givenKey !== trueKey) {
    result.note = `Cycle belongs to project ${result.project}`;
  }
  return result;
}

async function fetchBoardStatus(fetchImpl, env) {
  const response = await fetchImpl('http://127.0.0.1:' + boardPort(env) + '/api/status', {
    signal: AbortSignal.timeout(4000),
    headers: { accept: 'application/json' },
  });
  if (!response.ok) throw new Error('Vabes board returned HTTP ' + response.status);
  return response.json();
}

export async function readProjectTasks(projectKey, { fetchImpl = fetch, env = process.env } = {}) {
  return summarizeProjectTasks(await fetchBoardStatus(fetchImpl, env), projectKey, env);
}

export async function readCycleStatus(projectKey, laneNumber, { fetchImpl = fetch, env = process.env } = {}) {
  return summarizeCycleStatus(await fetchBoardStatus(fetchImpl, env), projectKey, laneNumber, env);
}

export async function readBoardStatus(projectKey = '', { fetchImpl = fetch, env = process.env } = {}) {
  return summarizeBoardStatus(await fetchBoardStatus(fetchImpl, env), projectKey, env);
}