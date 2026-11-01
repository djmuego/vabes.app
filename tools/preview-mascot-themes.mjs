import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { serveMascotRequest } from '../app/mascot-delivery.mjs';

// This preview never imports the monitor, reads lane configuration or issues control requests.
export function createMascotPreviewServer() {
  return http.createServer((req, res) => {
    if (serveMascotRequest(req, res)) return;
    res.writeHead(404, { 'content-length': '0', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' });
    res.end();
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.VABES_MASCOT_PREVIEW_PORT ?? 7094);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new RangeError('VABES_MASCOT_PREVIEW_PORT must be an integer from 1 to 65535');
  const server = createMascotPreviewServer();
  server.on('error', error => { console.error('Не удалось открыть просмотр сов: ' + error.code); process.exitCode = 1; });
  server.listen(port, '127.0.0.1', () => { console.log('Просмотр образов совы: http://127.0.0.1:' + port + '/mascot/preview'); });
}
