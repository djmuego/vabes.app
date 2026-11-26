import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import childProcess from 'node:child_process';
import Module, { syncBuiltinESMExports } from 'node:module';

// Execute directly with node, never through a broad test-suite command.
// No app, PTY, launcher or server module is imported by this fixture.
const denied = [];
const deny = name => () => { denied.push(name); throw new Error('Forbidden in offline fixture: ' + name); };
for (const name of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']) {
  childProcess[name] = deny('child_process.' + name);
}
process.kill = deny('process.kill');
const originalLoad = Module._load;
Module._load = function (name, ...args) {
  if (/node-pty|^(?:node:)?(?:net|http|https|tls|dgram)$/.test(name)) return deny(name)();
  return originalLoad.call(this, name, ...args);
};
globalThis.fetch = deny('fetch');
syncBuiltinESMExports();

const root = path.resolve(process.argv[2] || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'));
const receipt = process.argv[3] ? path.resolve(process.argv[3]) : null;
const files = ['app/chats-terminal-ui.js', 'app/lib/chats-terminal-ui.test.mjs'];
const sources = files.map(file => {
  const absolute = path.join(root, file), bytes = fs.readFileSync(absolute);
  return { file: absolute, text: bytes.toString('utf8'), sha256: createHash('sha256').update(bytes).digest('hex') };
});
const report = {
  case: 'W211 owning-chat terminal selection A -> B -> A', at: new Date().toISOString(),
  execution: 'Single Node process; actual UI in VM; fake DOM, fetch, timers and terminal; no native PTY',
  expected: { chatAlpha: 'one', chatBeta: 'two', restoredChatAlpha: 'one' },
  sources: sources.map(({ file, sha256 }) => ({ file, sha256 })),
};

try {
  const start = sources[1].text.indexOf('function fixture(');
  const end = sources[1].text.indexOf("test('rapid typed characters", start);
  assert.ok(start >= 0 && end > start, 'Existing UI fixture anchors changed; review before adapting');
  const makeUI = vm.runInNewContext(sources[1].text.slice(start, end) + '\nfixture;', {
    vm, source: sources[0].text, URL, AbortController, setImmediate,
  }, { timeout: 1000 });
  const settle = async () => { await new Promise(resolve => setImmediate(resolve)); };
  const ui = makeUI({ sessions: [
    { id: 'one', name: 'Terminal alpha', running: true },
    { id: 'two', name: 'Terminal beta', running: true },
  ] });
  await settle();

  const alpha = ui.makeHost();
  ui.mount(alpha, 'demo', { chatId: 'chat-alpha' });
  await settle();
  alpha.querySelector('[data-terminal-tabs]').children.find(tab => tab.textContent === 'Terminal alpha').click();
  await settle();
  assert.equal(alpha.dataset.terminalSession, 'one');

  const beta = ui.makeHost();
  ui.mount(beta, 'demo', { chatId: 'chat-beta' });
  await settle();
  beta.querySelector('[data-terminal-tabs]').children.find(tab => tab.textContent === 'Terminal beta').click();
  await settle();
  assert.equal(beta.dataset.terminalSession, 'two');

  const restored = ui.makeHost();
  ui.mount(restored, 'demo', { chatId: 'chat-alpha' });
  await settle();
  report.actual = {
    chatAlpha: alpha.dataset.terminalSession,
    chatBeta: beta.dataset.terminalSession,
    restoredChatAlpha: restored.dataset.terminalSession,
    closeRequests: ui.requests.filter(row => row.body?.action === 'close').length,
    createRequests: ui.requests.filter(row => row.body?.action === 'create').length,
  };
  assert.equal(report.actual.closeRequests, 0, 'Navigation must not close a terminal');
  assert.equal(report.actual.createRequests, 0, 'Navigation must not create another terminal');
  assert.equal(report.actual.restoredChatAlpha, report.expected.restoredChatAlpha,
    'Returning to chat-alpha must restore its own terminal, not chat-beta selection');
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL';
  report.failure = { name: error.name, message: error.message };
  process.exitCode = 1;
}
report.deniedNativeCalls = denied;
report.sourceUnchanged = sources.every(({ file, sha256 }) =>
  createHash('sha256').update(fs.readFileSync(file)).digest('hex') === sha256);
if (denied.length || !report.sourceUnchanged) { report.status = 'INVALID_RUN'; process.exitCode = 2; }
if (receipt) fs.writeFileSync(receipt, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
