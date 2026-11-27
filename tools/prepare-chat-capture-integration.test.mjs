import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { wireCaptureIndex, wireCaptureMonitor } from './prepare-chat-capture-integration.mjs';

const CLEAN_INDEX = `<script defer src="/chat-workspace/browser.js"></script>
<script>const data=[];
data.filter(m=>m&&typeof m.text==='string'&&m.text.trim());
function syncChatsBrowser(){}</script>`;
const CLEAN_MONITOR = `import http from 'node:http';
const TOKEN='fixture',cfg={projects:{}},owlBrain={settings:()=>({})},here='fixture';
const server = http.createServer((req, res) => {
    const pathname = req.url?.split('?')[0];
});`;

function assertParses(index, monitor) {
  for (const match of index.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
    if (match[1].trim()) new vm.Script(match[1]);
  }
  const checked = spawnSync(process.execPath, ['--input-type=module', '--check'], {
    input: monitor, encoding: 'utf8',
  });
  assert.equal(checked.status, 0, checked.stderr);
}

test('clean source gets one capture installation that parses and is repeatable', () => {
  const index = wireCaptureIndex(CLEAN_INDEX);
  const monitor = wireCaptureMonitor(CLEAN_MONITOR);
  assert.match(index, /let CHATS_CAPTURE_WORKSPACE=null/);
  assert.match(index, /m\.kind==='image'/);
  assert.match(monitor, /CHAT_IMAGE_PATHS\.has\(pathname\)/);
  assert.equal(wireCaptureIndex(index), index);
  assert.equal(wireCaptureMonitor(monitor), monitor);
  assertParses(index, monitor);
});

test('already wired source with owner edits and CRLF remains byte-for-byte unchanged', () => {
  const index = wireCaptureIndex(CLEAN_INDEX).replace(
    'const current=()=>{', 'const current=()=>{\n /* integrated owner change */',
  );
  const monitor = wireCaptureMonitor(CLEAN_MONITOR).replace(
    'appDir: here });', 'appDir: here, port: PORT });',
  );
  for (const page of [index, index.replace(/\n/g, '\r\n')]) {
    assert.equal(wireCaptureIndex(page), page);
    assert.equal(wireCaptureIndex(wireCaptureIndex(page)), page);
    assert.equal([...page.matchAll(/\blet CHATS_CAPTURE_WORKSPACE\s*=\s*null\s*;/g)].length, 1);
    assertParses(page, monitor);
  }
  assert.equal(wireCaptureMonitor(monitor), monitor);
  assert.equal(wireCaptureMonitor(wireCaptureMonitor(monitor)), monitor);
});

test('partial or repeated capture installation fails closed', () => {
  const index = wireCaptureIndex(CLEAN_INDEX);
  const monitor = wireCaptureMonitor(CLEAN_MONITOR);
  assert.throws(() => wireCaptureIndex(index.replace(
    "document.addEventListener('DOMContentLoaded',installChatsCapture,{once:true});", '',
  )), /incomplete or duplicated/);
  assert.throws(() => wireCaptureIndex(index + '\nlet CHATS_CAPTURE_WORKSPACE=null;'), /incomplete or duplicated/);
  assert.throws(() => wireCaptureMonitor(monitor.replace('chatImageRuntime.start();', '')), /incomplete or duplicated/);
  assert.throws(() => wireCaptureMonitor(monitor + '\nchatImageRuntime.start();'), /incomplete or duplicated/);
  assert.throws(
    () => wireCaptureMonitor(monitor.replace(/^import \{ createMonitorChatImageRuntime[^\n]*\n/m, '')),
    /incomplete or duplicated/,
  );
  assert.throws(
    () => wireCaptureMonitor(monitor.replace(/if \(CHAT_IMAGE_PATHS\.has\(pathname\)\) \{[\s\S]*?\n    \}/, '')),
    /incomplete or duplicated/,
  );
  const wiredIndex = wireCaptureIndex(CLEAN_INDEX);
  assert.throws(
    () => wireCaptureIndex(wiredIndex.replace(
      '<script defer src="/chat-workspace/capture-core.js"></script>\n', '',
    )),
    /incomplete or duplicated/,
  );
  assert.throws(
    () => wireCaptureIndex(wiredIndex.replace(
      '<script defer src="/chat-workspace/capture-ui.js"></script>',
      '<script defer src="/chat-workspace/capture-ui.js"></script>\n<script defer src="/chat-workspace/capture-ui.js"></script>',
    )),
    /incomplete or duplicated/,
  );
  assert.throws(
    () => wireCaptureIndex(wiredIndex.replace(
      "(m.text.trim()||m.kind==='image'&&m.attachment?.id)",
      'm.text.trim()',
    )),
    /incomplete or duplicated/,
  );
});

test('wired monitor with route-block owner edit stays unchanged', () => {
  const monitor = wireCaptureMonitor(CLEAN_MONITOR).replace(
    'chatImageRuntime.handle(req, res)', 'chatImageRuntime.handle(req, res, 1)',
  );
  assert.equal(wireCaptureMonitor(monitor), monitor);
  assert.equal([...monitor.matchAll(/\bCHAT_IMAGE_PATHS\.has\s*\(\s*pathname\s*\)/g)].length, 1);
});
