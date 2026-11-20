// Scratch evidence for ACP-STOP-LINK-1121 (not committed): the unchanged Line A page module
// (chats-conv-page.js) and browser client (chats-conv-client.js) in a DOM-less VM against the real
// conversation routes of a server checkout, with the pilot switch and the scripted fake ACP agent.
// Usage: node page-vm-check.mjs <server checkout> <client.js> <page.js> <bindRoot:0|1>
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

const [checkout, clientFile, pageFile, bindRoot] = process.argv.slice(2);
const imp = (rel) => import(pathToFileURL(path.join(checkout, rel)).href);
const { handleConversationApi } = await imp('app/lib/monitor-conversation-api.mjs');
const { fakeAcpRoute } = await imp('app/lib/acp/architect-acp-routes.mjs');
const { ACP_PILOT_FILE, createAcpPilotWiring } = await imp('app/lib/acp/acp-pilot-switch.mjs');
const PEER = path.join(checkout, 'app/lib/fixtures/acp/fake-acp-peer.mjs');
const TOKEN = `page-${crypto.randomUUID()}`;
const PROJECT = 'demo';
const THREAD = 'project-architect';
const script = (steps, options = {}) => `Q\nACP-FIXTURE ${JSON.stringify({ steps, ...options })}`;
const out = { checkout, bindRoot: bindRoot === '1', steps: [] };
const step = (name, data) => out.steps.push({ name, ...data });

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-stoplink-vm-'));
const folder = path.join(root, PROJECT);
fs.mkdirSync(path.join(folder, '.dispatch', 'chats'), { recursive: true });
const statusFile = path.join(folder, '.dispatch', 'status.json');
fs.writeFileSync(statusFile, JSON.stringify({ project: PROJECT }));
const owlDir = fs.mkdtempSync(path.join(root, 'owl-'));
fs.writeFileSync(path.join(owlDir, ACP_PILOT_FILE), JSON.stringify({ v: 1, enabled: true, chats: [{ project: PROJECT, thread: THREAD }] }));
const pilot = createAcpPilotWiring({ owlDir, projectFolders: () => [{ key: PROJECT, folder }], serviceV2: () => false, route: fakeAcpRoute({ peerPath: PEER }), repoRoot: checkout, env: {} });
const statuses = [];
const server = http.createServer((req, res) => {
  res.on('finish', () => statuses.push(`${req.method} ${req.url.split('?')[0]} ${res.statusCode}`));
  handleConversationApi(req, res, {
    token: TOKEN, port: server.address().port, projects: { [PROJECT]: { statusFile } },
    executor: async (input) => ({ ok: true, reply: `cli:${input.text}`, source: 'cli' }),
    acpRegistry: pilot.registry, acpEnabled: pilot.acpEnabled, routeSend: pilot.routeSend, allowProject: pilot.allowProject,
  }).catch(() => { if (!res.headersSent) { res.writeHead(500); res.end(); } });
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const until = async (predicate, ms = 8000) => {
  const end = Date.now() + ms;
  while (!predicate()) { if (Date.now() > end) return false; await new Promise((r) => setTimeout(r, 10)); }
  return true;
};

const context = vm.createContext({ fetch, URL, TextDecoder, TextEncoder, setTimeout, clearTimeout, console, crypto: globalThis.crypto });
vm.runInContext(fs.readFileSync(clientFile, 'utf8'), context, { filename: 'chats-conv-client.js' });
if (bindRoot === '1') vm.runInContext('var root = globalThis;', context); // page-owner gate: the module reads a free `root`
vm.runInContext(fs.readFileSync(pageFile, 'utf8'), context, { filename: 'chats-conv-page.js' });
const page = context.VabesChatsConvPage;
const store = new Map();
const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
const finals = [];
const busy = [];
const deps = {
  projectKey: PROJECT, threadId: THREAD, historyScope: `${PROJECT}|${THREAD}`, storage, origin, fetch,
  getToken: () => TOKEN, esc: (s) => String(s), language: 'ru',
  onAssistantFinal: (text) => finals.push(text),
  syncSidebarBusy: (_id, view) => busy.push(view.busy),
};
// The page has no v2 Stop hook yet (composition handoff §4): a second, unchanged client plays it.
const harness = context.VabesChatsConvClient.createChatsConvClient({ origin, getToken: () => TOKEN, fetch, backoffMs: [20, 50] });
const seen = [];
let unsub = null;
try {
  try {
    await page.ensureThreadBooted(deps);
    step('boot', { ok: true });
  } catch (error) {
    step('boot', { ok: false, error: `${error?.name}: ${error?.message}` });
    throw new Error('stop');
  }
  const conversationId = store.get(`vabes.conv.id.v1.${PROJECT}|${THREAD}`);
  unsub = harness.subscribe({ project: PROJECT, conversationId, after: 0, onEvent: (e) => seen.push(e) });
  const sent = await page.submitMessage({ ...deps, outbound: script([{ chunk: 'start ' }, ...Array.from({ length: 60 }, () => ({ chunk: 'x', delayMs: 25 }))], { afterCancel: ['LATE'] }), provider: 'cursor' });
  step('send-1', { result: sent });
  if (!sent.ok) throw new Error('stop');
  const streamed = await until(() => seen.filter((e) => e.type === 'assistant.delta').length >= 3);
  const job1 = seen.find((e) => e.type === 'job.started')?.jobId;
  step('stream-1', { streamed, deltasWithJobId: seen.filter((e) => e.type === 'assistant.delta').every((e) => e.jobId === job1) });
  const cancel = await harness.cancel({ project: PROJECT, jobId: job1 });
  const ended = await until(() => seen.some((e) => e.type === 'job.failed' && e.jobId === job1));
  await new Promise((r) => setTimeout(r, 150));
  step('stop-1', { cancel, ended, failed: seen.find((e) => e.type === 'job.failed')?.message, finalsAfterStop: finals.length, lateOnWire: JSON.stringify(seen.filter((e) => e.type !== 'user.message')).includes('LATE') });
  const sent2 = await page.submitMessage({ ...deps, outbound: script([{ chunk: 'next ' }, { chunk: 'answer' }]), provider: 'cursor' });
  const final = await until(() => finals.length >= 1);
  await new Promise((r) => setTimeout(r, 150));
  step('next-turn', { sent: sent2, finalReached: final, finals: [...finals], busyLast: busy.at(-1), store: harness.store.snapshot(conversationId) });
  // A chats re-render boots the thread again (index.html bootChatsConvThread), then a third turn.
  await page.ensureThreadBooted(deps);
  await new Promise((r) => setTimeout(r, 300));
  const afterRerender = [...finals];
  const sent3 = await page.submitMessage({ ...deps, outbound: script([{ chunk: 'third' }]), provider: 'cursor' });
  await until(() => finals.length >= 2);
  await new Promise((r) => setTimeout(r, 300));
  step('re-render-then-third-turn', { afterRerender, sent: sent3, finals: [...finals] });
  // A page reload: a fresh page module and client in a new VM, booted from the same storage.
  page.detach?.();
  const reloadCtx = vm.createContext({ fetch, URL, TextDecoder, TextEncoder, setTimeout, clearTimeout, console, crypto: globalThis.crypto });
  vm.runInContext(fs.readFileSync(clientFile, 'utf8'), reloadCtx);
  if (bindRoot === '1') vm.runInContext('var root = globalThis;', reloadCtx);
  vm.runInContext(fs.readFileSync(pageFile, 'utf8'), reloadCtx);
  const reloaded = reloadCtx.VabesChatsConvPage;
  const reloadFinals = [];
  await reloaded.ensureThreadBooted({ ...deps, onAssistantFinal: (text) => reloadFinals.push(text) });
  await new Promise((r) => setTimeout(r, 400));
  reloaded.detach?.();
  step('reload', { reloadFinals, finals: [...finals] });
} catch (error) {
  if (error?.message !== 'stop') step('error', { error: String(error?.stack || error) });
} finally {
  unsub?.();
  page.detach?.();
  out.http = statuses;
  await pilot.close();
  server.closeAllConnections?.();
  await new Promise((r) => server.close(r));
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  console.log(JSON.stringify(out, null, 1));
}
