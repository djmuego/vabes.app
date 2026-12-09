import fs from 'node:fs';
import path from 'node:path';

export function writeMonitorPageTokenFile(tmpDir, token) {
  const file = path.join(tmpDir, 'loops-monitor-page.token');
  fs.mkdirSync(tmpDir, { recursive: true });
  const data = `${String(token).trim()}\n`;
  try {
    const fd = fs.openSync(file, 'w', 0o600);
    try { fs.writeFileSync(fd, data, { encoding: 'utf8' }); }
    finally { fs.closeSync(fd); }
  } catch {
    fs.writeFileSync(file, data, { encoding: 'utf8', mode: 0o600 });
  }
  return file;
}