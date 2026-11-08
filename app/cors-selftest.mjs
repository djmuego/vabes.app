// CORS self-test for GET /api/status (C1-s1). Spawns a throwaway monitor on an ephemeral port.
import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCorsSelftestMonitorSpawnOptions } from './lib/cors-selftest-spawn.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const port = await new Promise((resolve, reject) => {
  const s = http.createServer();
  s.listen(0, '127.0.0.1', () => {
    const p = s.address().port;
    s.close(() => resolve(p));
  });
  s.on('error', reject);
});

const monitorScript = path.join(here, 'monitor.mjs');
const { argv, options } = buildCorsSelftestMonitorSpawnOptions(
  process.execPath,
  monitorScript,
  port,
);
const child = spawn(argv[0], argv.slice(1), options);
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('monitor start timeout')), 8000);
  child.stdout.on('data', (b) => {
    if (String(b).includes(`:${port}`)) {
      clearTimeout(t);
      resolve();
    }
  });
  child.stderr.on('data', (b) => process.stderr.write(b));
  child.on('exit', (c) => reject(new Error(`monitor exited ${c}`)));
});

async function probe(method, urlPath, origin) {
  const res = await fetch(`http://127.0.0.1:${port}${urlPath}`, {
    method,
    headers: origin ? { Origin: origin, 'content-type': 'application/json', 'x-loops-token': 'nope' } : { 'content-type': 'application/json', 'x-loops-token': 'nope' },
    body: method === 'POST' ? JSON.stringify({ action: 'stop', all: true }) : undefined,
  });
  return { status: res.status, acao: res.headers.get('access-control-allow-origin') };
}

const checks = [];
const a = await probe('GET', '/api/status', 'http://127.0.0.1:5173');
checks.push(['allowed 127.0.0.1:5173', a.acao === 'http://127.0.0.1:5173' && a.status === 200]);
const b = await probe('GET', '/api/status', 'http://localhost:5173');
checks.push(['allowed localhost:5173', b.acao === 'http://localhost:5173' && b.status === 200]);
const c = await probe('GET', '/api/status', 'luna://app');
checks.push(['allowed luna://app', c.acao === 'luna://app' && c.status === 200]);
const d = await probe('GET', '/api/status', 'http://evil.test');
checks.push(['evil.test has no CORS', d.acao === null && d.status === 200]);
const e = await probe('POST', '/api/control', 'http://127.0.0.1:5173');
checks.push(['POST /api/control never CORS', e.acao === null]);

child.kill();
const failed = checks.filter(([, ok]) => !ok);
for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
if (failed.length) {
  console.error('FAILED', failed.map(([n]) => n));
  process.exit(1);
}
console.log('CORS self-test OK');
