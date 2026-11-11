/** Vabes-owned Windows power request. The monitor API must authorize callers before using this module. */

import { spawn as nodeSpawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const POWER_MODES = Object.freeze([
  'normal',
  'system-awake',
  'system-and-display-awake',
  'system-awake-display-off-now',
]);

const MODE_SET = new Set(POWER_MODES);
const ES_CONTINUOUS = 0x80000000;
const ES_SYSTEM_REQUIRED = 0x00000001;
const ES_DISPLAY_REQUIRED = 0x00000002;
const DEFAULT_HELPER = path.join(path.dirname(fileURLToPath(import.meta.url)), 'windows-power-policy-helper.ps1');

export function powerFlagsForMode(mode) {
  if (!MODE_SET.has(mode)) throw new TypeError('Invalid Vabes power mode');
  if (mode === 'normal') return ES_CONTINUOUS;
  if (mode === 'system-and-display-awake') {
    return ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED;
  }
  return ES_CONTINUOUS | ES_SYSTEM_REQUIRED;
}

/**
 * One controller owns one child and never signals an unrelated process by PID.
 * Returned state is Vabes' request, not an assertion about all OS power requests.
 */
export function createWindowsPowerPolicy(options = {}) {
  const platform = options.platform ?? process.platform;
  const spawn = options.spawn ?? nodeSpawn;
  const systemRoot = options.systemRoot ?? process.env.SystemRoot ?? 'C:\\Windows';
  const powershellPath = options.powershellPath ?? path.win32.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const helperPath = options.helperPath ?? DEFAULT_HELPER;
  const setTimer = options.setTimer ?? setTimeout;
  const clearTimer = options.clearTimer ?? clearTimeout;
  const timeoutMs = Math.max(500, Math.min(10_000, Number(options.timeoutMs) || 4_000));
  let child = null;
  let startPromise = null;
  let pending = null;
  let outputBuffer = '';
  let nextId = 0;
  let queue = Promise.resolve();
  let closed = false;
  let requestedMode = 'normal';
  let confirmedMode = 'normal';
  let lastError = null;

  function status() {
    return {
      source: 'vabes-request',
      requestedMode,
      confirmedMode,
      helperRunning: !!child,
      helperPid: Number.isInteger(child?.pid) ? child.pid : null,
      effectiveOsSleepUnknown: true,
      lastError,
    };
  }

  function failPending(error) {
    if (!pending) return;
    const current = pending;
    pending = null;
    clearTimer(current.timer);
    current.resolve({ ok: false, error, ...status() });
  }

  function onMessage(message) {
    if (!message || typeof message !== 'object') return;
    if (message.type === 'ready' && startPromise?.resolve) {
      startPromise.resolve(true);
      startPromise = null;
      return;
    }
    if (!pending || Number(message.id) !== pending.id) return;
    const current = pending;
    pending = null;
    clearTimer(current.timer);
    if (message.type === 'applied' && message.mode === current.mode) {
      confirmedMode = current.mode;
      const monitorOffSent = message.monitorOffSent === true;
      lastError = current.mode === 'system-awake-display-off-now' && !monitorOffSent
        ? 'monitor-off-failed' : null;
      current.resolve({ ok: !lastError, monitorOffSent, ...(lastError ? { error: lastError } : {}), ...status() });
      return;
    }
    lastError = String(message.error || 'helper-error');
    current.resolve({ ok: false, error: lastError, ...status() });
  }

  function onOutput(chunk) {
    outputBuffer += String(chunk || '');
    if (outputBuffer.length > 16_384) {
      lastError = 'helper-output-too-large';
      child?.kill?.();
      return;
    }
    let newline;
    while ((newline = outputBuffer.indexOf('\n')) >= 0) {
      const line = outputBuffer.slice(0, newline).trim();
      outputBuffer = outputBuffer.slice(newline + 1);
      if (!line || line.length > 2_048) continue;
      try { onMessage(JSON.parse(line)); } catch {}
    }
  }

  function onExit() {
    child = null;
    outputBuffer = '';
    confirmedMode = 'normal';
    lastError = closed ? null : (lastError || 'helper-exited');
    if (startPromise?.reject) startPromise.reject(new Error(lastError || 'helper-exited'));
    startPromise = null;
    failPending(lastError || 'helper-exited');
  }

  async function ensureHelper() {
    if (child && !startPromise) return;
    if (startPromise) return startPromise.promise;
    if (platform !== 'win32') throw new Error('unsupported-platform');
    if (!path.win32.isAbsolute(powershellPath) || !path.isAbsolute(helperPath)) {
      throw new Error('invalid-helper-path');
    }
    const spawned = spawn(powershellPath, [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', helperPath,
    ], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    child = spawned;
    spawned.stdout?.on?.('data', onOutput);
    spawned.stderr?.on?.('data', () => {});
    spawned.on?.('exit', onExit);
    spawned.on?.('error', () => { lastError = 'helper-spawn-error'; onExit(); });
    let resolveReady;
    let rejectReady;
    const promise = new Promise((resolve, reject) => {
      resolveReady = resolve;
      rejectReady = reject;
    });
    const timer = setTimer(() => {
      if (startPromise?.promise !== promise) return;
      startPromise = null;
      lastError = 'helper-start-timeout';
      spawned.kill?.();
      rejectReady(new Error(lastError));
    }, timeoutMs);
    startPromise = {
      promise,
      resolve(value) { clearTimer(timer); resolveReady(value); },
      reject(error) { clearTimer(timer); rejectReady(error); },
    };
    return promise;
  }

  async function applyMode(mode) {
    if (closed) return { ok: false, error: 'controller-closed', ...status() };
    if (platform !== 'win32') return { ok: false, error: 'unsupported-platform', ...status() };
    requestedMode = mode;
    if (mode === 'normal' && !child) {
      confirmedMode = 'normal';
      lastError = null;
      return { ok: true, monitorOffSent: false, ...status() };
    }
    try { await ensureHelper(); } catch (error) {
      lastError = String(error?.message || 'helper-start-failed');
      return { ok: false, error: lastError, ...status() };
    }
    const id = ++nextId;
    return new Promise((resolve) => {
      const timer = setTimer(() => {
        if (pending?.id !== id) return;
        pending = null;
        lastError = 'helper-response-timeout';
        child?.kill?.();
        resolve({ ok: false, error: lastError, ...status() });
      }, timeoutMs);
      pending = { id, mode, timer, resolve };
      try { child.stdin.write(JSON.stringify({ id, mode }) + '\n'); }
      catch {
        failPending('helper-write-failed');
      }
    });
  }

  function requestMode(mode) {
    if (!MODE_SET.has(mode)) return Promise.resolve({ ok: false, error: 'invalid-mode', ...status() });
    const result = queue.then(() => applyMode(mode));
    queue = result.then(() => {}, () => {});
    return result;
  }

  async function dispose() {
    if (closed) return;
    closed = true;
    await queue;
    if (child) {
      try { child.stdin.write(JSON.stringify({ op: 'shutdown' }) + '\n'); } catch {}
      try { child.stdin.end(); } catch {}
      // This is the child handle created above, never a PID discovered elsewhere.
      child.kill?.();
    }
    confirmedMode = 'normal';
  }

  return Object.freeze({ requestMode, status, dispose });
}
