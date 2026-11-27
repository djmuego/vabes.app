/** Build a self-contained local MCP Bundle stage from the installed Vabes tree. */
import fs from 'node:fs';
import path from 'node:path';

const mcpDir = import.meta.dirname;
const repo = path.resolve(mcpDir, '..');
const stageParent = path.resolve(mcpDir, 'dist');
const stage = path.resolve(stageParent, 'vabes-mcp-stage');
if (!stage.startsWith(stageParent + path.sep)) throw new Error('Unsafe stage path');
fs.mkdirSync(stageParent, { recursive: true });
if (fs.existsSync(stage)) fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(path.join(stage, 'server'), { recursive: true });
fs.mkdirSync(path.join(stage, 'assets'), { recursive: true });

const sourceFiles = [
  ['vabes-mcp-builtin-server.mjs', 'index.mjs'],
  ['vabes-mcp-board-status.mjs', 'vabes-mcp-board-status.mjs'],
  ['vabes-mcp-knowledge.mjs', 'vabes-mcp-knowledge.mjs'],
  ['vabes-mcp-actions.mjs', 'vabes-mcp-actions.mjs'],
  ['vabes-mcp-secret-mask.mjs', 'vabes-mcp-secret-mask.mjs'],
  ['project-workspace-file-guard.mjs', 'project-workspace-file-guard.mjs'],
  ['vabes-mcp-chat.mjs', 'vabes-mcp-chat.mjs'],
];
for (const [source, dest] of sourceFiles) {
  fs.copyFileSync(path.join(repo, 'app', 'lib', source), path.join(stage, 'server', dest));
}
fs.copyFileSync(path.join(mcpDir, 'bundle', 'manifest.json'), path.join(stage, 'manifest.json'));
fs.copyFileSync(path.join(repo, 'brand', 'exports', 'mark-champagne-256.png'), path.join(stage, 'assets', 'icon.png'));
fs.writeFileSync(path.join(stage, 'package.json'), JSON.stringify({ name: 'vabes-mcp-bundle', version: '1.3.0', private: true, type: 'module' }) + '\n');

const packages = new Set();
const queue = ['@modelcontextprotocol/sdk'];
while (queue.length) {
  const name = queue.shift();
  if (packages.has(name)) continue;
  if (!/^(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+$/i.test(name)) throw new Error('Unsafe package name');
  const source = path.join(repo, 'node_modules', ...name.split('/'));
  const manifestFile = path.join(source, 'package.json');
  if (!fs.existsSync(manifestFile)) throw new Error(`Required dependency is missing: ${name}`);
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  packages.add(name);
  fs.cpSync(source, path.join(stage, 'node_modules', ...name.split('/')), { recursive: true });
  queue.push(...Object.keys(manifest.dependencies || {}));
}
process.stdout.write(`Bundle stage ready: ${stage}; dependency packages: ${packages.size}\n`);
