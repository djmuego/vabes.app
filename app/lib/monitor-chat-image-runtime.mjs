import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { resolveChatDispatchDir, sanitizeThreadId, maskChatSecrets } from './chat-sessions.mjs';
import { gateArchitectSubscriptionRoute } from './architect-subscription-gate.mjs';
import { createChatImageAuthorizer } from './chat-image-authorizer.mjs';
import { createChatImageService } from './chat-image-store.mjs';
import { createChatImageApi } from './chat-image-api.mjs';
import { createCodexImageExecutor } from './chat-image-executor.mjs';
import { createChatImageConnectionReader } from './chat-image-connection.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ASSETS = new Map(['core','ui','message','workspace'].map(name => ['/chat-workspace/capture-' + name + '.js', 'chat-capture-' + name + '.js']));
export const CHAT_IMAGE_PATHS = new Set(['/api/chat-image', '/api/chat-image/capability', '/api/chat-image/content', '/api/chat-image/history', '/api/chat-image/selection', ...ASSETS.keys()]);
const fail = (code = 'destination-unavailable', status = 409) => Object.assign(new Error(code), { code, status });
const json = (res, status, body) => { res.writeHead(status, { 'content-type':'application/json; charset=utf-8', 'cache-control':'no-store' }); res.end(JSON.stringify(body)); };

export function createMonitorChatImageRuntime({ token, projects, settings, appDir, connectionReader = createChatImageConnectionReader(), executor = createCodexImageExecutor(), gate = gateArchitectSubscriptionRoute }) {
  const registry = () => typeof projects === 'function' ? projects() : projects;
  async function scope(identity) {
    if (!UUID.test(String(identity?.chatId || '')) || !identity.thread || sanitizeThreadId(identity.thread) !== identity.thread) throw fail();
    const resolved = resolveChatDispatchDir(identity.project, registry());
    if (!resolved.ok) throw fail();
    const project = registry()?.[resolved.key], root = await fs.realpath(project.folder), dispatchDir = path.resolve(resolved.dispatchDir);
    const relative = path.relative(root, dispatchDir);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw fail();
    let current = root;
    for (const part of path.join(relative, 'chats').split(path.sep)) {
      current = path.join(current, part); const stat = await fs.lstat(current);
      if (!stat.isDirectory() || stat.isSymbolicLink()) throw fail();
    }
    const file = path.join(current, 'planning-' + identity.thread + '.json'), stat = await fs.lstat(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 32 * 1024 * 1024) throw fail();
    const saved = JSON.parse(await fs.readFile(file, 'utf8'));
    if (saved.v !== 1 || saved.project !== identity.project || saved.thread !== identity.thread) throw fail();
    const active = saved.activeMeta?.chatId === identity.chatId;
    const archived = !active && (saved.history || []).filter(row => row.chatId === identity.chatId).sort((a,b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
    const messages = active ? saved.messages : archived?.messages;
    if (!Array.isArray(messages)) throw fail();
    return { ...identity, architect: identity.thread, active, messages, root, dispatchDir, chatDir: current };
  }
  async function selectionFile(named) {
    const dir = path.join(named.chatDir, 'image-connections');
    await fs.mkdir(dir).catch(error => { if (error.code !== 'EEXIST') throw error; });
    const stat = await fs.lstat(dir); if (!stat.isDirectory() || stat.isSymbolicLink()) throw fail();
    return path.join(dir, named.thread + '-' + named.chatId + '.json');
  }
  async function readSelection(named) {
    const file = await selectionFile(named);
    try { const stat = await fs.lstat(file); if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 2048) throw fail(); return JSON.parse(await fs.readFile(file,'utf8')); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  }
  async function connection(named) {
    const selected = await readSelection(named); if (!selected) return null;
    const evidence = await connectionReader(selected.channel), config = settings();
    const enabled = config.reasoning?.enabled?.[selected.channel] !== false;
    const revision = createHash('sha256').update(JSON.stringify([selected.epoch,evidence,enabled,config.licenseActive])).digest('hex');
    return { ...evidence, channel: selected.channel, revision, enabled, licenseActive: config.licenseActive, reasoning: config.reasoning };
  }
  const authorizeDestination = createChatImageAuthorizer({ projects: registry, resolveNamedChat: scope, resolveConnection: connection, subscriptionGate: gate });
  const service = createChatImageService({ authorizeDestination, executor, maskText: maskChatSecrets });
  const api = createChatImageApi({ token, service });
  async function select(body) {
    const named = await scope(body);
    if (!named.active || !['codex','cursor','claude','gemini','auto','mcp-codex','mcp-cursor','mcp-claude'].includes(body.channel)) throw fail();
    // Match the existing planning default; no supported-provider fallback is made.
    const channel = body.channel === 'auto' ? (named.thread === 'architect' ? 'codex' : 'cursor') : body.channel;
    const previous = await readSelection(named);
    if (previous?.channel !== channel) {
      const file = await selectionFile(named), temporary = file + '.' + randomUUID() + '.tmp';
      await fs.writeFile(temporary, JSON.stringify({ v:1, channel, epoch:randomUUID() }), { flag:'wx', mode:0o600 });
      try { await fs.rename(temporary,file); } finally { await fs.unlink(temporary).catch(() => {}); }
    }
    const selected = await connection(named);
    const destination = { project:named.project, thread:named.thread, chatId:named.chatId, architect:named.architect, channel:selected.channel, model:selected.model, revision:selected.revision };
    return { destination, capability: await service.capability(destination) };
  }
  async function handle(req,res) {
    const pathname = String(req.url || '').split('?')[0];
    if (!CHAT_IMAGE_PATHS.has(pathname)) return false;
    if (ASSETS.has(pathname)) {
      if(req.method !== 'GET'){res.writeHead(405);res.end();return true;}
      try { const bytes = await fs.readFile(path.join(appDir,ASSETS.get(pathname)));res.writeHead(200,{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(bytes); }
      catch {res.writeHead(404);res.end();} return true;
    }
    if(pathname !== '/api/chat-image/selection') return api(req,res);
    const host = String(req.headers.host || '');
    if(!token || req.headers['x-loops-token'] !== token || !/^(?:localhost|127\.0\.0\.1):\d+$/.test(host) || req.headers.origin !== 'http://' + host){json(res,403,{ok:false,error:'forbidden'});return true;}
    if(req.method !== 'POST'){json(res,405,{ok:false,error:'method-not-allowed'});return true;}
    try {
      if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) throw fail('bad-json',415);
      let size=0;const chunks=[];
      for await(const chunk of req){size+=chunk.length;if(size>4096)throw fail('too-large',413);chunks.push(chunk);}
      const result=await select(JSON.parse(Buffer.concat(chunks).toString('utf8')));json(res,200,{ok:true,...result});
    } catch(error){json(res,error.status || 409,{ok:false,error:error.code === 'too-large'?'too-large':'destination-unavailable'});}
    return true;
  }
  let timer;
  async function sweep() {
    for(const project of Object.values(registry() || {})) {
      if(!project.folder)continue;
      // Only existing image storage is swept; do not create directories in every registered project.
      const dispatchDir=path.join(project.folder,'.dispatch');
      try {await fs.access(path.join(dispatchDir,'chats','image-requests'));await service.sweepProject({root:project.folder,dispatchDir});} catch {}
    }
  }
  return { handle, service, select, sweep, start(){if(!timer){void sweep();timer=setInterval(()=>void sweep(),3600000);timer.unref?.();}}, stop(){clearInterval(timer);timer=null;} };
}
