// Isolated stand-in for the Vabes monitor in tests: serves GET /api/status on a free loopback
// port from a snapshot file. A separate process, because the adapter under test blocks its own
// event loop while the CLI runs. It starts no cycle and reads nothing but the snapshot file.
import fs from 'node:fs';
import http from 'node:http';

const snapshotFile = process.argv[2];
let served = 0;

const server = http.createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/__served') {
    response.writeHead(200, { 'content-type': 'application/json', connection: 'close' });
    response.end(JSON.stringify({ served }));
    return;
  }
  if (request.method !== 'GET' || request.url !== '/api/status') {
    response.writeHead(404).end();
    return;
  }
  served += 1;
  let body;
  try { body = fs.readFileSync(snapshotFile, 'utf8'); } catch { body = ''; }
  // A missing or empty snapshot file plays a board that cannot answer.
  if (!body.trim()) { response.writeHead(503).end(); return; }
  response.writeHead(200, { 'content-type': 'application/json' });
  response.end(body);
});

server.listen(0, '127.0.0.1', () => {
  process.stdout.write(`PORT ${server.address().port}\n`);
});
