import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_WORKER = fileURLToPath(new URL('../voice-local-stt/worker.py', import.meta.url));
const MAX_PCM_BYTES = 64_000;

/** Launches one Vabes-owned offline Vosk session; no Luna token or network route is used. */
export function createLocalSttSession({
  pythonPath = 'python',
  modelPath,
  workerPath = DEFAULT_WORKER,
  spawnProcess = spawn,
  onEvent = () => {},
} = {}) {
  if (!modelPath || !path.isAbsolute(modelPath)) {
    throw new TypeError('modelPath must be an absolute path');
  }
  const child = spawnProcess(pythonPath, ['-u', workerPath, '--model', modelPath], {
    cwd: path.dirname(workerPath),
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let ready = false;
  let closed = false;
  let pending = '';
  const emit = (event) => {
    try { onEvent(event); } catch { /* A UI callback cannot corrupt the transport. */ }
  };
  child.stdout.on('data', (data) => {
    pending += String(data);
    if (pending.length > 262_144) {
      pending = '';
      emit({ type: 'error', code: 'worker-output-too-large' });
      return;
    }
    for (;;) {
      const split = pending.indexOf('\n');
      if (split < 0) break;
      const line = pending.slice(0, split).trim();
      pending = pending.slice(split + 1);
      if (!line) continue;
      try {
        const event = JSON.parse(line);
        if (event?.type === 'ready') ready = true;
        if (event?.type === 'error') ready = false;
        emit(event);
      } catch {
        emit({ type: 'error', code: 'invalid-worker-output' });
      }
    }
  });
  child.on('error', () => {
    ready = false;
    emit({ type: 'error', code: 'worker-start-failed' });
  });
  child.on('exit', (code) => {
    ready = false;
    closed = true;
    emit({ type: 'exit', code });
  });

  function write(operation) {
    if (closed) return { ok: false, error: 'session-closed' };
    try {
      child.stdin.write(`${JSON.stringify(operation)}\n`);
      return { ok: true };
    } catch {
      return { ok: false, error: 'worker-input-failed' };
    }
  }

  return {
    get ready() { return ready; },
    get closed() { return closed; },
    sendPcm(pcm) {
      if (!ready) return { ok: false, error: 'worker-not-ready' };
      if (!(pcm instanceof Uint8Array) || !pcm.length || pcm.length > MAX_PCM_BYTES || pcm.length % 2) {
        return { ok: false, error: 'invalid-pcm-size' };
      }
      return write({ op: 'chunk', pcm: Buffer.from(pcm).toString('base64') });
    },
    finish() { return write({ op: 'end' }); },
    stop() {
      const result = write({ op: 'stop' });
      closed = true;
      ready = false;
      try { child.stdin.end(); } catch {}
      return result;
    },
    dispose() {
      closed = true;
      ready = false;
      try { child.kill(); } catch {}
    },
  };
}
