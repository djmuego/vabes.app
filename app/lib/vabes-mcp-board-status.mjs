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

function projectFacts(project) {
  const dir = trim(project?.dir || project?.folder, 1024);
  return {
    key: trim(project?.key, 64),
    name: trim(project?.name, 100),
    ...(dir ? { dir } : {}),
  };
}

function projectAllowed(key, env) {
  const raw = String(env.VABES_MCP_ALLOWED_PROJECTS || 'vabes').trim();
  if (raw === '*') return true;
  return raw.split(',').map((part) => part.trim()).filter(Boolean).includes(key);
}

/** Keep the MCP result focused on operational facts; never expose raw logs or configuration. */
export function summarizeBoardStatus(status, projectKey = '', env = process.env) {
  const projects = (Array.isArray(status?.projects) ? status.projects : [])
    .filter((project) => projectAllowed(project?.key, env));
  const lanes = (Array.isArray(status?.lanes) ? status.lanes : [])
    .filter((lane) => projectAllowed(lane?.key, env));
  const base = {
    connected: true,
    version: trim(status?.version, 40),
    projects: projects.map(projectFacts),
  };
  if (!projectKey) {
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
    };
  }
  const project = projects.find((p) => p?.key === projectKey);
  if (!project) return { ...base, project: null, error: 'Project is not available in this connector scope' };
  return {
    ...base,
    project: {
      ...projectFacts(project),
      goal: trim(project.status?.goal),
      blocker: trim(project.status?.blocker),
      nextStep: trim(project.status?.nextStep),
      pipeline: project.status?.pipeline || null,
        lanes: lanes.filter((lane) => lane?.key === projectKey).map((lane) => ({
        number: Number(lane.n) || 0,
        role: trim(lane.role, 100),
        state: trim(lane.state, 30),
        waiting: trim(lane.waiting, 200),
      })),
    },
  };
}

export function summarizeProjectTasks(status, projectKey, env = process.env) {
  if (!projectKey || !projectAllowed(projectKey, env)) {
    return { project: projectKey, error: 'Project is not available in this connector scope' };
  }
  const project = (Array.isArray(status?.projects) ? status.projects : [])
    .find((row) => row?.key === projectKey);
  if (!project) return { project: projectKey, error: 'Project is not available in this connector scope' };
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
  if (!projectKey || !projectAllowed(projectKey, env)) {
    return { error: 'Project is not available in this connector scope' };
  }
  const project = (Array.isArray(status?.projects) ? status.projects : [])
    .find((row) => row?.key === projectKey);
  const lane = (Array.isArray(status?.lanes) ? status.lanes : [])
    .find((row) => row?.key === projectKey && row?.n === laneNumber);
  if (!project || !lane) return { error: 'Cycle is not available in this connector scope' };
  return {
    project: trim(projectKey, 64),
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
