import http from 'node:http';

export function isHealthyBoardStatus(payload) {
  if (!payload || typeof payload !== 'object') return false;
  if (typeof payload.version !== 'string' || !/^\d+\.\d+\.\d+/.test(payload.version)) return false;
  const started = payload.started;
  if (!(typeof started === 'number' && started > 0) && !(typeof started === 'string' && Number(started) > 0)) return false;
  return Array.isArray(payload.projects) && Array.isArray(payload.lanes);
}

export function probeBoardStatus(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const req = http.get({ host, port, path: '/api/status', timeout: 2000 }, (res) => {
      if (res.statusCode !== 200) { res.resume(); return resolve(null); }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          resolve(isHealthyBoardStatus(body) ? body : null);
        } catch {
          resolve(null);
        }
      });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
  });
}

export function singleInstanceExitCode(alreadyHealthy) {
  return alreadyHealthy ? 0 : 1;
}