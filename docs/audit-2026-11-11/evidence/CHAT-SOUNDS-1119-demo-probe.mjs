import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// Isolated review fixture. It serves this checkout, never the live dashboard.
const revision = 'f3834c3cbf0146ceff97352f63c1ebefdd8784f9';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const output = new URL('./CHAT-SOUNDS-1119-followup.json', import.meta.url);
const files = execFileSync('git', ['diff-tree', '--no-commit-id', '--name-only', '-r', revision], { cwd: root, encoding: 'utf8' })
  .trim().split(/\r?\n/);
const assets = [];
for (const file of files) {
  const expected = execFileSync('git', ['show', `${revision}:${file}`], { cwd: root });
  const actual = await readFile(resolve(root, file));
  assert.deepEqual(actual, expected, `Candidate file changed: ${file}`);
  assets.push({ file, sha256: createHash('sha256').update(actual).digest('hex') });
}

const tests = spawnSync(process.execPath, ['--test', '--test-reporter=tap',
  'app/lib/chat-interaction-sounds.test.mjs', 'app/lib/sound-events.test.mjs'], { cwd: root, encoding: 'utf8' });
assert.equal(tests.status, 0, tests.stdout + tests.stderr);
const counts = Object.fromEntries(['tests', 'pass', 'fail', 'skipped'].map(key =>
  [key, Number(tests.stdout.match(new RegExp(`^# ${key} (\\d+)`, 'm'))?.[1])]));
assert.equal(counts.tests, 21);
assert.equal(counts.pass, 21);

const mime = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript',
  '.json': 'application/json', '.css': 'text/css', '.wav': 'audio/wav' };
const server = createServer(async (request, response) => {
  try {
    const path = resolve(root, `.${decodeURIComponent(new URL(request.url, 'http://localhost').pathname)}`);
    if (relative(root, path).startsWith('..') || !(await stat(path)).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream');
    response.end(await readFile(path));
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
const browserErrors = [];
const failedRequests = [];
const externalRequests = [];

function installAudioProbe() {
  window.__cueProbe = { sources: [], resumes: 0 };
  const prototype = AudioContext.prototype;
  const resume = prototype.resume;
  prototype.resume = function (...args) {
    window.__cueProbe.resumes++;
    return resume.apply(this, args);
  };
  const createSource = prototype.createBufferSource;
  prototype.createBufferSource = function () {
    const source = createSource.call(this);
    const record = { started: false, stops: 0, ended: false, gain: null };
    window.__cueProbe.sources.push(record);
    const connect = source.connect;
    source.connect = function (destination, ...args) {
      record.gain = destination.gain;
      return connect.call(this, destination, ...args);
    };
    const start = source.start;
    source.start = function (...args) {
      record.started = true;
      return start.apply(this, args);
    };
    const stop = source.stop;
    source.stop = function (...args) {
      record.stops++;
      return stop.apply(this, args);
    };
    source.addEventListener('ended', () => { record.ended = true; });
    return source;
  };
}

try {
  browser = await chromium.launch({
    executablePath: process.env.CHAT_SOUNDS_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
    args: ['--mute-audio', '--autoplay-policy=user-gesture-required'],
  });
  const context = await browser.newContext({ viewport: { width: 1000, height: 850 } });
  const origin = `http://127.0.0.1:${server.address().port}`;
  await context.route('**/*', async route => {
    if (new URL(route.request().url()).origin !== origin) {
      externalRequests.push(route.request().url());
      await route.abort();
    } else await route.continue();
  });
  context.on('page', page => {
    page.on('pageerror', error => browserErrors.push(error.message));
    page.on('requestfailed', request => failedRequests.push(new URL(request.url()).pathname));
  });
  await context.addInitScript(installAudioProbe);
  const page = await context.newPage();
  const demoUrl = `${origin}/brand/agents/chat-sounds-1119/demo.html`;
  await page.goto(demoUrl);
  await page.waitForFunction(() => document.querySelector('[data-metrics]').textContent.includes('dBFS'));
  assert.equal(await page.locator('[data-cue]:disabled').count(), 3);
  assert.equal(await page.evaluate(() => window.__cueProbe.sources.length), 0);
  await page.locator('#enabled').check();
  for (const cue of ['mic-ready', 'message-sent', 'notification']) {
    await page.locator(`[data-cue="${cue}"]`).click();
    await page.waitForFunction(() => document.querySelector('#status').textContent === 'Образец воспроизводится.');
    await page.waitForTimeout(260);
  }
  assert.equal(await page.evaluate(() => window.__cueProbe.sources.length), 3);
  await page.locator('[data-cue="mic-ready"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(170);
  assert.equal(await page.evaluate(() => window.__cueProbe.sources.length), 4);

  const volumeCheck = await page.evaluate(async () => {
    document.querySelector('[data-cue="notification"]').click();
    await Promise.resolve();
    const source = window.__cueProbe.sources.at(-1);
    const slider = document.querySelector('#volume');
    // AudioParam scheduled values become observable after the audio render quantum.
    await new Promise(resolve => setTimeout(resolve, 20));
    const initialGain = source.gain.value;
    slider.value = '20';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(resolve => setTimeout(resolve, 20));
    const reducedGain = source.gain.value;
    slider.value = '0';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    const stoppedAtZero = source.stops;
    const disabledAtZero = document.querySelectorAll('[data-cue]:disabled').length;
    slider.value = '50';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    return { initialGain, reducedGain, stoppedAtZero, disabledAtZero };
  });
  assert.deepEqual(volumeCheck, { initialGain: 0.25, reducedGain: 0.10000000149011612, stoppedAtZero: 1, disabledAtZero: 3 });
  const muteCheck = await page.evaluate(async () => {
    document.querySelector('[data-cue="notification"]').click();
    await Promise.resolve();
    const source = window.__cueProbe.sources.at(-1);
    const checkbox = document.querySelector('#enabled');
    checkbox.checked = false;
    checkbox.dispatchEvent(new Event('change', { bubbles: true }));
    return { stopped: source.stops, disabled: document.querySelectorAll('[data-cue]:disabled').length };
  });
  assert.deepEqual(muteCheck, { stopped: 1, disabled: 3 });
  await mkdir(resolve(root, '.tmp/chat-sounds-followup'), { recursive: true });
  await page.screenshot({ path: resolve(root, '.tmp/chat-sounds-followup/desktop.png') });
  await page.setViewportSize({ width: 360, height: 800 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.screenshot({ path: resolve(root, '.tmp/chat-sounds-followup/mobile.png') });

  const contractPage = await context.newPage();
  await contractPage.goto(demoUrl);
  const inspectBeforeGesture = async () => {
    const { createChatInteractionSounds } = await import('/app/lib/chat-interaction-sounds.mjs');
    window.__reviewSounds = createChatInteractionSounds({ getSettings: () => ({ enabled: true, volume: 0.5 }) });
    const denied = window.__reviewSounds.microphoneReady({ sessionId: 'denied', ready: false });
    const failed = window.__reviewSounds.messageAccepted({ messageId: 'failed', accepted: false });
    const optimistic = window.__reviewSounds.messageAccepted({ messageId: 'optimistic' });
    const syntheticUnlock = await window.__reviewSounds.unlockFromGesture({ isTrusted: true, type: 'pointerdown' });
    const button = document.createElement('button');
    button.id = 'review-unlock'; button.textContent = 'Prepare isolated contract fixture';
    button.addEventListener('pointerdown', event => {
      window.__reviewReady = window.__reviewSounds.unlockFromGesture(event);
    });
    document.body.append(button);
    return { denied: denied.played, failed: failed.played, optimistic: optimistic.played,
      syntheticUnlock, sources: window.__cueProbe.sources.length };
  };
  // Playwright evaluate grants transient activation. Use CDP without that grant for this check.
  const cdp = await context.newCDPSession(contractPage);
  const inactiveResult = await cdp.send('Runtime.evaluate', {
    expression: `(${inspectBeforeGesture.toString()})()`,
    userGesture: false, awaitPromise: true, returnByValue: true,
  });
  assert.equal(inactiveResult.exceptionDetails, undefined);
  const beforeGesture = inactiveResult.result.value;
  assert.deepEqual(beforeGesture, { denied: false, failed: false, optimistic: false, syntheticUnlock: false, sources: 0 });
  await contractPage.locator('#review-unlock').click();
  assert.equal(await contractPage.evaluate(() => window.__reviewReady), true);
  const confirmedMic = await contractPage.evaluate(() => {
    const input = { sessionId: 'real-start-contract', ready: true };
    return [window.__reviewSounds.microphoneReady(input), window.__reviewSounds.microphoneReady(input)];
  });
  assert.equal(confirmedMic[0].played, true);
  assert.equal(confirmedMic[1].reason, 'duplicate');
  await contractPage.waitForTimeout(170);
  const confirmedSend = await contractPage.evaluate(() => {
    const input = { messageId: 'accepted-contract', accepted: true };
    return [window.__reviewSounds.messageAccepted(input), window.__reviewSounds.messageAccepted(input)];
  });
  assert.equal(confirmedSend[0].played, true);
  assert.equal(confirmedSend[1].reason, 'duplicate');
  await contractPage.waitForTimeout(130);
  const notifications = await contractPage.evaluate(async () => {
    const { createSoundEventState, applySoundEvent } = await import('/app/lib/sound-events.mjs');
    const state = createSoundEventState({ quietHours: { enabled: false } });
    const decision = applySoundEvent(state, { verdict: 'GO', project: 'fixture' }, 50_000);
    const notification = input => window.__reviewSounds.notification(input);
    const history = { eventId: 'baseline', isNew: false, decision };
    const fresh = { eventId: 'new-event', isNew: true, decision };
    return {
      baseline: notification(history), baselineRepeat: notification({ ...history, isNew: true }),
      suppressed: notification({ eventId: 'quiet', isNew: true, decision: { play: null } }),
      fresh: notification(fresh), duplicate: notification(fresh),
      sources: window.__cueProbe.sources.length,
    };
  });
  assert.equal(notifications.baseline.played, false);
  assert.equal(notifications.baselineRepeat.reason, 'duplicate');
  assert.equal(notifications.suppressed.played, false);
  assert.equal(notifications.fresh.played, true);
  assert.equal(notifications.duplicate.reason, 'duplicate');
  assert.equal(notifications.sources, 3);

  const decoded = await page.evaluate(async () => {
    const report = await (await fetch('./measurements.json')).json();
    const context = new OfflineAudioContext(1, 48_000, 48_000);
    const result = [];
    for (const cue of report.cues) {
      const buffer = await context.decodeAudioData(await (await fetch(`./${cue.file}`)).arrayBuffer());
      const samples = buffer.getChannelData(0);
      let peak = 0;
      let energy = 0;
      for (const value of samples) { peak = Math.max(peak, Math.abs(value)); energy += value ** 2; }
      result.push({ file: cue.file, durationMs: buffer.duration * 1000,
        peakDbFS: 20 * Math.log10(peak), rmsDbFS: 20 * Math.log10(Math.sqrt(energy / samples.length)) });
    }
    return result;
  });
  assert.deepEqual(browserErrors, []);
  assert.deepEqual(failedRequests, []);
  assert.deepEqual(externalRequests, []);
  const result = {
    candidate: revision, verifiedAt: new Date().toISOString(), unchangedCandidateFiles: assets,
    focusedTests: counts,
    browser: { name: 'headless Edge', version: browser.version(), hostAudioMuted: true,
      userGestureAutoplayPolicy: true, initialStarts: 0, pointerPreviews: 3, keyboardPreviews: 1,
      volumeCheck, muteCheck, noHorizontalOverflowAt360px: true, browserErrors, failedRequests, externalRequests },
    syntheticAdapterContracts: { beforeGesture, confirmedMic, confirmedSend, notifications }, decoded,
    scope: 'Isolated source/demo only. Confirmation flags are synthetic. Actual microphone, provider acceptance, live notifications and runtime hook integration were not exercised.',
  };
  await writeFile(output, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify({ candidate: revision, focusedTests: counts, browser: result.browser,
    adapterConfirmedStarts: notifications.sources, decoded }, null, 2));
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
