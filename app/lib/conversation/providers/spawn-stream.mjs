import { spawn } from 'node:child_process';
import { maskChatSecrets } from '../../chat-sessions.mjs';

const STDERR_TAIL = 600;

/**
 * @typedef {object} SpawnStreamInput
 * @property {string} command
 * @property {string[]} args
 * @property {string} cwd
 * @property {Record<string, string>} env
 * @property {string} [stdin]
 * @property {(chunk: string) => void} [onStdout]
 * @property {(chunk: string) => void} [onStderr]
 * @property {() => void} [onActivity]
 * @property {number} [inactivityMs]
 * @property {number} [absoluteMs]
 * @property {AbortSignal} [signal]
 * @property {(opts: object) => import('node:child_process').ChildProcess} [spawnImpl]
 * @property {(pid: number) => Promise<void>} [killTree]
 */

/**
 * @param {SpawnStreamInput} input
 * @returns {Promise<{ exitCode: number|null, signal: string|null, stderrTail: string, killed: string|null }>}
 */
export async function runSpawnStream(input) {
  const spawnImpl = input.spawnImpl || spawn;
  const inactivityMs = Math.max(1000, Number(input.inactivityMs || 90_000));
  const absoluteMs = Math.max(inactivityMs, Number(input.absoluteMs || 600_000));
  let stderrBuf = '';
  let inactivityTimer;
  let absoluteTimer;
  let killed = null;

  const child = spawnImpl(input.command, input.args, {
    cwd: input.cwd,
    env: input.env,
    shell: false,
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const bump = () => {
    if (typeof input.onActivity === 'function') input.onActivity();
    if (inactivityTimer) clearTimeout(inactivityTimer);
    inactivityTimer = setTimeout(() => terminate('inactivity'), inactivityMs);
  };

  const killTree = input.killTree || defaultKillTree;

  async function terminate(reason) {
    if (killed) return;
    killed = reason;
    if (inactivityTimer) clearTimeout(inactivityTimer);
    if (absoluteTimer) clearTimeout(absoluteTimer);
    try {
      if (child.pid) await killTree(child.pid);
    } catch { /* best effort */ }
    try { child.kill('SIGTERM'); } catch { /* */ }
  }

  bump();
  absoluteTimer = setTimeout(() => terminate('absolute'), absoluteMs);

  if (input.stdin != null && child.stdin) {
    child.stdin.write(input.stdin);
    child.stdin.end();
  }

  child.stdout?.on('data', (buf) => {
    bump();
    if (input.onStdout) input.onStdout(buf.toString('utf8'));
  });
  child.stderr?.on('data', (buf) => {
    bump();
    const chunk = buf.toString('utf8');
    stderrBuf = (stderrBuf + chunk).slice(-4096);
    if (input.onStderr) input.onStderr(chunk);
  });

  const abort = () => { void terminate('abort'); };
  input.signal?.addEventListener?.('abort', abort, { once: true });

  const result = await new Promise((resolve) => {
    child.on('close', (code, signal) => {
      if (inactivityTimer) clearTimeout(inactivityTimer);
      if (absoluteTimer) clearTimeout(absoluteTimer);
      input.signal?.removeEventListener?.('abort', abort);
      resolve({
        exitCode: code,
        signal: signal || null,
        stderrTail: maskChatSecrets(stderrBuf.slice(-STDERR_TAIL)),
        killed,
      });
    });
    child.on('error', () => {
      resolve({
        exitCode: null,
        signal: null,
        stderrTail: maskChatSecrets(stderrBuf.slice(-STDERR_TAIL)),
        killed: killed || 'spawn-error',
      });
    });
  });

  return result;
}

function defaultKillTree(pid) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      try { process.kill(pid, 'SIGKILL'); } catch { /* */ }
      resolve();
      return;
    }
    const killer = spawn('taskkill', ['/PID', String(pid), '/T', '/F'], {
      shell: false,
      windowsHide: true,
      stdio: 'ignore',
    });
    killer.on('close', () => resolve());
    killer.on('error', () => resolve());
  });
}

export { defaultKillTree };