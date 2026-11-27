/** Claude plugin stdio entry → repo MCP/server.mjs (keeps app/lib implementation path). */
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const repoRoot = process.env.VABES_ROOT
  ? path.resolve(process.env.VABES_ROOT)
  : path.resolve(import.meta.dirname, '../../..');
const server = pathToFileURL(path.join(repoRoot, 'MCP', 'server.mjs')).href;
await import(server);