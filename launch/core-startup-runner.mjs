import { createInterface } from 'node:readline';
import { createCoreStartup } from '../app/lib/core-startup.mjs';

const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
const responses = lines[Symbol.asyncIterator]();

async function request(op) {
  process.stdout.write(JSON.stringify({ op }) + '\n');
  const { value, done } = await responses.next();
  if (done || value.length > 4096) throw new Error('Recovery adapter disconnected');
  const response = JSON.parse(value);
  if (response.ok !== true) throw new Error('Recovery adapter failed');
  return response.value;
}

try {
  // The PowerShell parent owns the Windows mutex and retains the process handle.
  const start = createCoreStartup({
    tryLock: () => () => {},
    inspect: () => request('inspect'),
    readStatus: () => request('status'),
    spawn: () => request('spawn'),
    waitForReady: () => request('ready'),
    stop: () => request('stop'),
  });
  process.stdout.write(JSON.stringify({ op: 'done', outcome: await start() }) + '\n');
} finally {
  lines.close();
  process.stdin.destroy();
}

