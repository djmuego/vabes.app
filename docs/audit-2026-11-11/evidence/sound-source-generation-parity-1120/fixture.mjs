import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { cueFixture, readContract, tick } from '../sound-release-contract-1120/contract.mjs';

export const root = fileURLToPath(new URL('../../../../', import.meta.url));
export const packageRoot = resolve(root, '../codex-project-interior-1119/.tmp/project-composition-1120/release-packaging/package');
export const out = resolve(root, '.tmp/sound-source-generation-parity-1120');
export const sourceRevision = '665f860e214fbfb646fa4467dd0e5f1dec0ed04d';
export const packagePin = '83794f3cb1a2775dd527c7bc991ed31265a3b44a7aadae0289f630a79eb686bd';
export const sha = value => createHash('sha256').update(value).digest('hex');
const lf = value => value.replaceAll('\r\n', '\n');
function section(text, start, end) {
  const first = text.indexOf(start), last = text.indexOf(end, first + start.length);
  assert.ok(first >= 0 && last > first, `Missing generation section: ${start}`);
  return text.slice(first, last);
}
export function hubBlock(html) { return section(html, '<!-- VABES_CHATS_HUB_START -->', '<!-- VABES_CHATS_HUB_END -->'); }
export function dashboardBlock(html) { return section(html, '/* Dashboard companion: local appearance, native settings, and event reactions. */', '\n})();') + '\n})();\n'; }
const runtimeBlock = html => section(html, '<!-- VABES_CHAT_EVENT_SOUND_RUNTIME_START -->', '<!-- VABES_CHAT_EVENT_SOUND_RUNTIME_END -->');
const submitBlock = html => section(html, 'async function submitProjectPlanningMessage(', 'function parseRouteHash(');
const hubNames = ['chats-hub', 'chats-channel-skin', 'planning-compose-options', 'planning-agent-networks', 'planning-chat-threads',
  'chats-voice-controller', 'chats-tts-client', 'chats-voice-integration', 'chats-local-recognition', 'chats-call-lobby', 'planning-context', 'chats-history-store'];

export function readInputs() {
  const buildBytes = readFileSync(resolve(packageRoot, 'build.json'));
  assert.equal(sha(buildBytes), packagePin);
  const build = JSON.parse(buildBytes), files = new Map(build.files.map(file => [file.path, file]));
  const read = path => {
    const entry = files.get(path); assert.ok(entry, `Not in pinned package: ${path}`);
    const bytes = readFileSync(resolve(packageRoot, path));
    assert.equal(sha(bytes), entry.sha256, path); assert.equal(bytes.length, entry.bytes, path); return bytes;
  };
  for (const path of files.keys()) read(path);
  const htmlBytes = read('payload/app/index.html');
  assert.equal(sha(htmlBytes), 'd48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad');
  const overlays = ['app/lib/chats-voice-controller.mjs', 'app/lib/chats-local-recognition.mjs', 'app/owl-dashboard.js']
    .map(path => ({ path, bytes: read('source-replay/' + path) }));
  return { build, read, htmlBytes, html: htmlBytes.toString('utf8'), overlays };
}

export function gitSource(path) {
  return execFileSync('git', ['show', `${sourceRevision}:${path}`], { cwd: root, windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
}

export async function generate({ onePass = false, scratchDir = out } = {}) {
  const inputs = readInputs(), sourceDir = resolve(scratchDir, 'source');
  const syncBytes = gitSource('app/sync-owl-assets.ps1'), sync = syncBytes.toString('utf8');
  assert.equal(sha(syncBytes), '03deef60be09ceffbba4ffac99253ac1e94e41c07c65fca50d1e361dae27e021');
  const partsLine = sync.match(/^\$parts = @\(([^\n]+)\)/m)?.[1]; assert.ok(partsLine);
  const parts = [...partsLine.matchAll(/'([^']+)'/g)].map(match => match[1].replaceAll('\\', '/'));
  assert.equal(parts.length, 19);
  const files = [...new Set(['tools/build-chats-hub.mjs', 'app/sync-owl-assets.ps1', ...hubNames.map(name => `app/lib/${name}.mjs`),
    ...parts, 'widget/sounds/bank-catalog.json', ...['owl', 'system'].flatMap(family => ['event', 'attention', 'alert', 'success', 'flight']
      .map(role => `widget/sounds/library/${family}-${role}.wav`))])];
  const sources = files.map(path => { const bytes = gitSource(path); const target = resolve(sourceDir, path); mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, bytes); return { path, sha256: sha(bytes), bytes: bytes.length }; });
  mkdirSync(resolve(sourceDir, 'app'), { recursive: true }); writeFileSync(resolve(sourceDir, 'app/index.html'), inputs.htmlBytes);
  const hubTool = resolve(sourceDir, 'tools/build-chats-hub.mjs');
  assert.equal(sha(readFileSync(hubTool)), 'e57043fab3f625259f959508dde8c53c03fbd78e94f5c09c9fec861ce2b32c4e');
  const { embedChatsHub } = await import(pathToFileURL(hubTool));
  const tempDir = resolve(scratchDir, 'temp'); mkdirSync(tempDir, { recursive: true });
  function runGenerators() {
    embedChatsHub({ root: sourceDir, write: true });
    const output = execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', resolve(sourceDir, 'app/sync-owl-assets.ps1')],
      { cwd: sourceDir, windowsHide: true, encoding: 'utf8', env: { ...process.env, TEMP: tempDir, TMP: tempDir }, maxBuffer: 32 * 1024 * 1024 });
    const html = readFileSync(resolve(sourceDir, 'app/index.html'), 'utf8');
    let scripts = 0;
    for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (/type\s*=\s*["']module["']|\bsrc\s*=/.test(match[1])) continue;
      new vm.Script(match[2]); scripts++;
    }
    return { html, scripts, output };
  }
  const baseline = onePass ? null : runGenerators();
  if (baseline) writeFileSync(resolve(scratchDir, 'baseline.html'), baseline.html);
  for (const overlay of inputs.overlays) writeFileSync(resolve(sourceDir, overlay.path), overlay.bytes);
  const amended = runGenerators(); writeFileSync(resolve(scratchDir, 'amended.html'), amended.html);
  if (onePass) return { inputs, sourceDir, sources, amended };
  const repeated = runGenerators(); writeFileSync(resolve(scratchDir, 'repeated.html'), repeated.html);
  assert.equal(amended.html, repeated.html, 'Actual source regeneration is not idempotent');
  return { inputs, sourceDir, sources, baseline, amended, repeated };
}

/** Actual regenerated update function, using the approved fixture's real adapter and fake UI policy boundary. */
export function notificationRunner(html, f) {
  const start = html.indexOf('  function normalized('), fresh = html.indexOf('  function freshIncidents(', start);
  assert.ok(start >= 0 && fresh > start);
  const helpers = html.slice(start, html.indexOf('\n', fresh));
  const update = section(html, '  function update(data,nextLang){', "  owl.addEventListener('vabes-hide'");
  const noOp = () => {};
  class CustomEvent extends Event { constructor(type, options) { super(type); this.detail = options?.detail; } }
  const context = vm.createContext({ document: f.document, CustomEvent,
    presentation: { owner: 'header' }, labels: noOp, cancelDashboardFlight: noOp, syncAttentionWaiting: noOp,
    applyNativeMood: noOp, nativeAvailable: () => false, showComic: noOp, showImportantNotice: noOp,
    owl: { setStatus: noOp, acknowledge: noOp, pulse: noOp }, t: (_ru, en) => en,
    audio: { play() { throw new Error('Legacy ordinary audio must not execute'); } },
  });
  vm.runInContext(`let lang='en',baseline=false,lastReleases=0,lastData=null,hadDataConnection=false,lastNotice=null,occurrence=0;
    let knownAlerts=new Set(),knownDecisions=new Set(),behavior='calm',bridgeState=null,inAppFlight=null,comicSticky=false;
    const passiveIncidents=new Map(),importantIncidents=new Map(),decisionIncidents=new Map();
    ${helpers}\n${update}`, context);
  let now = new Date(2026, 10, 20, 12).getTime();
  return (count, advance = 0) => { now += advance; context.update({ now, summary: { releasesToday: count }, attention: [], decisions: [], lanes: [] }, 'en'); };
}

export function fixtureContract(html) { return { ...readContract(), html, htmlBytes: Buffer.from(html) }; }
export { cueFixture, tick, lf, runtimeBlock, submitBlock };
