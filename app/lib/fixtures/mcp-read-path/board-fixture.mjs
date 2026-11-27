// Shared board fixture for the MCP read-path tests: three projects, one cycle each, and a helper
// that runs the isolated status stand-in. Katusha Help keeps its stable registry key `pulsatoria`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const FAKE_CLAUDE = path.join(here, 'fake-claude.mjs');
const STANDIN = path.join(here, 'status-standin.mjs');

export const READ_TOOLS = [
  'vabes_connection_check', 'vabes_board_status', 'vabes_project_tasks', 'vabes_cycle_status',
  'vabes_workspace_list', 'vabes_workspace_read_text', 'vabes_search_knowledge', 'vabes_read_knowledge',
];

export const PROJECTS = [
  { key: 'vabes', name: 'Vabes' },
  { key: 'pulsatoria', name: 'Катюша Help' },
  { key: 'webmoon', name: 'WebMoon' },
];

export const SNAPSHOT = {
  version: '7.9.9-fixture',
  mcp: { enabled: true },
  projects: [
    { key: 'vabes', name: 'Vabes', status: { goal: 'Ship the architect chat', blocker: '', nextStep: 'Review', pipeline: null, tasks: { 'V-1': { title: 'Read path', status: 'ready' } }, queue: null } },
    { key: 'pulsatoria', name: 'Катюша Help', status: { goal: 'Help desk pilot', blocker: 'Waiting for review', nextStep: 'Module 2', pipeline: null, tasks: { 'KH-1': { title: 'Ticket intake', status: 'done' }, 'KH-2': { title: 'Reply drafts', status: 'ready' } }, queue: { ready: 1 } } },
    { key: 'webmoon', name: 'WebMoon', status: { goal: 'Billing', blocker: '', nextStep: '', pipeline: null, tasks: { 'WM-1': 'Invoices' }, queue: null } },
  ],
  lanes: [
    { n: 16, key: 'vabes', lane: 'Lane-K', role: 'implement', vendor: 'cursor', state: 'working', model: 'composer', power: 'on', inIteration: true, waiting: '', lastResult: { type: 'READY', item: 'V-1', text: 'done' }, dir: 'X:\\never\\shown', launcher: 'never-shown.ps1' },
    { n: 1003, key: 'pulsatoria', lane: 'Eva', role: 'architect', vendor: 'claude', state: 'idle', model: 'opus', power: 'on', inIteration: false, waiting: 'review', lastResult: { type: 'PLAN', item: 'KH-2', text: 'plan written' }, dir: 'X:\\never\\shown', launcher: 'never-shown.ps1' },
    { n: 8, key: 'webmoon', lane: 'Codex', role: 'implement', vendor: 'codex', state: 'stopped', model: 'gpt', power: 'off', inIteration: false, waiting: '', lastResult: null },
  ],
};

/**
 * Start the stand-in board in its own process. `setSnapshot(null)` plays a board that cannot
 * answer; `served()` counts the status reads it really got.
 */
export async function startStandin() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-read-'));
  const snapshotFile = path.join(dir, 'status.json');
  const setSnapshot = (snapshot) => fs.writeFileSync(snapshotFile, snapshot === null ? '' : JSON.stringify(snapshot));
  setSnapshot(SNAPSHOT);
  const child = spawn(process.execPath, [STANDIN, snapshotFile], { stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true });
  const stop = () => { child.kill(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); };
  let port;
  try {
    port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('status stand-in printed no port within 15 s')), 15000);
      timer.unref();
      child.once('error', reject);
      child.once('exit', (code) => reject(new Error(`status stand-in exited with code ${code} before it printed its port`)));
      child.stdout.once('data', (chunk) => { clearTimeout(timer); resolve(Number(String(chunk).match(/PORT (\d+)/)?.[1])); });
    });
    if (!(port > 0)) throw new Error('status stand-in did not print a port');
  } catch (error) {
    stop();
    throw error;
  }
  return {
    port,
    setSnapshot,
    // One connection per count. An independent review saw this request fail on Windows inside
    // a larger test group and pass with `Connection: close`; the cause was not reproduced.
    served: async () => {
      let response;
      try { response = await fetch(`http://127.0.0.1:${port}/__served`, { headers: { connection: 'close' } }); }
      catch (error) { throw new Error(`stand-in counter request failed: ${error.cause?.code || error.cause?.message || error.message}`); }
      if (!response.ok) throw new Error(`stand-in counter answered HTTP ${response.status}`);
      return (await response.json()).served;
    },
    stop,
  };
}

/** Three project folders, each with a README and one knowledge document of its own. */
export function projectFolders(root) {
  return PROJECTS.map((project) => {
    const folder = path.join(root, 'repos', project.key);
    fs.mkdirSync(path.join(folder, 'docs'), { recursive: true });
    fs.writeFileSync(path.join(folder, 'README.md'), `# ${project.key} fixture workspace\n`);
    fs.writeFileSync(path.join(folder, 'docs', `${project.key}-plan.md`), `# Plan of ${project.key}\n\nfixturemarker-${project.key}\n`);
    return { key: project.key, folder };
  });
}
