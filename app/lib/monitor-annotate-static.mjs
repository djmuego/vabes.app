import fs from 'node:fs';
import path from 'node:path';

const HEADERS = {
  'content-type': 'text/javascript; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

export function createMonitorAnnotateStatic(appDir) {
  const readBundle = (tailName) => {
    const core = fs.readFileSync(path.join(appDir, 'annotate-core.js'), 'utf8');
    const tail = fs.readFileSync(path.join(appDir, tailName), 'utf8');
    return `${core}\n${tail}`;
  };
  const routes = new Map([
    ['/annotate-bridge.js', 'annotate-bridge.js'],
    ['/chat-workspace/browser.js', 'chats-browser-ui.js'],
  ]);
  return {
    headers: HEADERS,
    respond(pathname, res) {
      const tail = routes.get(pathname);
      if (!tail) return false;
      res.writeHead(200, HEADERS);
      res.end(readBundle(tail));
      return true;
    },
    readForPathname(pathname) {
      const tail = routes.get(pathname);
      return tail ? readBundle(tail) : null;
    },
  };
}