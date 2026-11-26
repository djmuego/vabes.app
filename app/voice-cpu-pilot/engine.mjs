import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const localError = code => Object.assign(new Error(code), { code });

/** Replaceable engine contract: synthesize(text, {signal}) => WAV Buffer; close(). */
export function createCpuEngine({ python, model, spawnImpl = spawn, timeoutMs = 30000,
  worker = fileURLToPath(new URL('./worker.py', import.meta.url)) } = {}) {
  let child, opening, rejectOpening, pending, closing = Promise.resolve(), disposed = false, serial = 0;
  let ready = false;
  async function stop() {
    const process = child;
    child = null; ready = false; opening = null;
    rejectOpening?.(localError('local-canceled')); rejectOpening = null;
    pending?.reject(localError('local-canceled')); pending = null;
    if (process) {
      closing = new Promise(resolve => {
        if (process.exitCode !== null || process.signalCode !== null) return resolve();
        process.once('close', resolve);
        process.kill();
      });
    }
    await closing;
  }
  async function start(signal) {
    await closing;
    if (disposed) throw localError('disposed');
    if (signal?.aborted) throw localError('local-canceled');
    if (ready) return;
    if (opening) return opening;
    if (!python || !model) throw localError('local-unavailable');
    const process = spawnImpl(python, ['-I', '-u', worker, model], {
      windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...processEnv(), CUDA_VISIBLE_DEVICES: '', PYTHONDONTWRITEBYTECODE: '1' },
    });
    child = process;
    opening = new Promise((resolve, reject) => {
      rejectOpening = reject;
      let buffered = '';
      const fail = code => {
        if (child !== process) return;
        ready = false;
        reject(localError(code)); pending?.reject(localError(code)); pending = null;
        void stop();
      };
      process.on('error', () => fail('local-unavailable'));
      process.on('close', () => fail('local-worker-exit'));
      process.stdin.on('error', () => fail('local-worker-exit'));
      process.stderr.on('data', () => {}); // Drain without logging text or local paths.
      process.stdout.setEncoding('utf8');
      process.stdout.on('data', data => {
        if (child !== process) return;
        buffered += data;
        if (buffered.length > 12 * 1024 * 1024) return fail('local-invalid-audio');
        for (let end; (end = buffered.indexOf('\n')) >= 0;) {
          const line = buffered.slice(0, end); buffered = buffered.slice(end + 1);
          let message;
          try { message = JSON.parse(line); } catch { return fail('local-protocol'); }
          if (message.type === 'ready') { ready = true; rejectOpening = null; resolve(); }
          else if (message.type === 'audio' && pending?.id === message.id) {
            const wav = Buffer.from(message.wav || '', 'base64');
            if (wav.length <= 44 || wav.length > 8 * 1024 * 1024 || wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') return fail('local-invalid-audio');
            const task = pending; pending = null; task.resolve(wav);
          } else if (message.type === 'error') return fail('local-synthesis-failed');
        }
      });
    });
    return opening;
  }
  let busy = false;
  async function synthesize(text, { signal } = {}) {
    if (disposed) throw localError('disposed');
    if (typeof text !== 'string' || !text.trim() || text.length > 420) throw localError('local-invalid-text');
    if (signal?.aborted) throw localError('local-canceled');
    if (busy) throw localError('local-busy');
    busy = true;
    let timer, abort;
    const interrupted = new Promise((_, reject) => {
      abort = () => { reject(localError('local-canceled')); void stop(); };
      signal?.addEventListener('abort', abort, { once: true });
      timer = setTimeout(() => { reject(localError('local-timeout')); void stop(); }, timeoutMs);
    });
    try {
      return await Promise.race([interrupted, (async () => {
        await start(signal);
        if (signal?.aborted) throw localError('local-canceled');
        return new Promise((resolve, reject) => {
          const id = ++serial;
          pending = { id, resolve, reject };
          child.stdin.write(JSON.stringify({ id, text }) + '\n');
        });
      })()]);
    } finally {
      clearTimeout(timer); signal?.removeEventListener('abort', abort);
      await closing; busy = false;
    }
  }
  return { synthesize, get ready() { return ready; }, async close() { disposed = true; await stop(); } };
}

function processEnv() {
  return Object.fromEntries(Object.entries(process.env).filter(([name]) => /^(systemroot|windir|systemdrive|temp|tmp|path)$/i.test(name)));
}
