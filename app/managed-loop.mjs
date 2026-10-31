import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { detectProviderLimit } from './provider-limit.mjs';

const ROLES = new Set(['architect', 'coder', 'reviewer']);
const safe = text => String(text || '').replace(/\b\d{5,20}:[A-Za-z0-9_-]{20,}\b|\bsk-[A-Za-z0-9_-]{15,}\b|\bgh[pousr]_[A-Za-z0-9]{25,}\b/g, '[SECRET]');
const stamp = time => { const d = new Date(time), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
const error = code => Object.assign(new Error(code), { code });
export function discoverCodexExecutable({ env = process.env } = {}) {
  const candidates = (env.PATH || env.Path || '').split(path.delimiter).filter(Boolean).map(dir => path.join(dir.replace(/^"|"$/g, ''), process.platform === 'win32' ? 'codex.exe' : 'codex'));
  const desktop = path.join(env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'OpenAI', 'Codex', 'bin');
  try { for (const version of fs.readdirSync(desktop).sort().reverse()) candidates.push(path.join(desktop, version, 'codex.exe')); } catch {}
  return candidates.find(file => { try { return fs.statSync(file).isFile(); } catch { return false; } }) || null;
}
export function managedProviderStatus() { return [{ id: 'codex', managed: true, available: !!discoverCodexExecutable(), auth: 'not-checked' }]; }
export function createManagedCycleFiles({ directory, projectFolder, provider, role, model = '', prompt = '', name = '', findExecutable = discoverCodexExecutable }) {
  if (provider !== 'codex' || !ROLES.has(role) || !findExecutable()) throw error('managed-unavailable');
  if (typeof model !== 'string' || model && !/^[A-Za-z0-9_.:/-]{1,100}$/.test(model) || typeof prompt !== 'string' || prompt.length > 2000 || !path.isAbsolute(directory) || !path.isAbsolute(projectFolder) || !fs.statSync(projectFolder).isDirectory()) throw error('invalid-cycle');
  fs.mkdirSync(path.dirname(directory), { recursive: true, mode: 0o700 }); fs.mkdirSync(directory, { recursive: false, mode: 0o700 }); fs.mkdirSync(path.join(directory, 'logs'));
  const config = { version: 1, managed: true, provider, role, projectFolder, model, name, dailyMaxIterations: 20, pauseBetweenIterationsSeconds: 60, iterationTimeoutMinutes: 30, sandbox: 'workspace-write', command: 'codex exec (ChatGPT subscription, workspace sandbox)' };
  fs.writeFileSync(path.join(directory, 'config.json'), JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });
  fs.writeFileSync(path.join(directory, 'queue.md'), '# Очередь цикла Codex\n\n' + (prompt.trim() ? '- [ ] ' + prompt.trim().replace(/[\r\n]+/g, ' ') + '\n' : ''), { mode: 0o600 });
  fs.writeFileSync(path.join(directory, 'STOP'), 'not started — use the Vabes start button\n', { mode: 0o600 });
  return { folder: directory };
}
export function cleanProviderEnvironment(env) { const copy = { ...env }; for (const key of Object.keys(copy)) if (/^(OPENAI_API_KEY|CODEX_API_KEY|OPENAI_BASE_URL)$/i.test(key)) delete copy[key]; return copy; }
export function buildCodexInvocation(config, outputFile) {
  if (config.provider !== 'codex' || !ROLES.has(config.role) || config.sandbox !== 'workspace-write') throw error('invalid-cycle');
  const args = ['exec', '--sandbox', 'workspace-write', '--cd', config.projectFolder, '--color', 'never', '--config', 'model_provider="openai"', '--config', 'forced_login_method="chatgpt"', '--output-last-message', outputFile];
  if (config.model) { if (!/^[A-Za-z0-9_.:/-]{1,100}$/.test(config.model)) throw error('invalid-cycle'); args.push('--model', config.model); }
  if (!fs.existsSync(path.join(config.projectFolder, '.git'))) args.push('--skip-git-repo-check');
  args.push('-'); return args;
}
export function captureProvider(executable, args, { cwd, env, input = '', timeoutMs = 1_800_000 } = {}) {
  return new Promise(resolve => {
    let text = '', complete = false, timedOut = false;
    const child = spawn(executable, args, { cwd, env, windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'] });
    const done = result => { if (complete) return; complete = true; clearTimeout(timer); resolve({ ...result, output: text, timedOut }); };
    const collect = data => { text = (text + data.toString('utf8')).slice(-2 * 1024 * 1024); };
    const timer = setTimeout(() => { timedOut = true; child.kill(); if (process.platform === 'win32' && Number.isSafeInteger(child.pid)) { const cleanup = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, shell: false, stdio: 'ignore' }); cleanup.on('error', () => {}); } const fallback = setTimeout(() => done({ code: -1 }), 2000); fallback.unref(); }, timeoutMs);
    child.stdout.on('data', collect); child.stderr.on('data', collect);
    child.on('error', () => done({ code: -1, failedToStart: true })); child.on('close', code => done({ code: code ?? -1 }));
    child.stdin.on('error', () => {}); child.stdin.end(input);
  });
}
export async function runManagedCycle({ directory, execute = captureProvider, now = () => Date.now(), sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), findExecutable = discoverCodexExecutable, isAlive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }, maxSteps = Infinity } = {}) {
  directory = path.resolve(directory); const stopFile = path.join(directory, 'STOP'), pidFile = path.join(directory, 'loop.pid'), lockFile = path.join(directory, '.managed.lock'), logFile = path.join(directory, 'logs', 'loop.log'), queueFile = path.join(directory, 'queue.md');
  let config = JSON.parse(fs.readFileSync(path.join(directory, 'config.json'), 'utf8'));
  if (config.version !== 1 || !config.managed || config.provider !== 'codex' || !ROLES.has(config.role) || !path.isAbsolute(config.projectFolder) || !fs.statSync(config.projectFolder).isDirectory()) throw error('invalid-cycle');
  if (fs.existsSync(stopFile)) return { stopped: true, calls: 0 };
  try { const old = JSON.parse(fs.readFileSync(lockFile, 'utf8')); if (isAlive(old.pid)) return { alreadyRunning: true, calls: 0 }; fs.renameSync(lockFile, lockFile + '.stale-' + now()); } catch (e) { if (e.code !== 'ENOENT' && !(e instanceof SyntaxError)) throw e; if (e instanceof SyntaxError) throw error('invalid-lock'); }
  const token = crypto.randomUUID(), lock = fs.openSync(lockFile, 'wx', 0o600); fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, token })); fs.fsyncSync(lock); fs.writeFileSync(pidFile, String(process.pid));
  const log = text => fs.appendFileSync(logFile, stamp(now()) + ' ' + safe(text).replace(/[\r\n]+/g, ' ') + '\n');
  const hold = text => fs.writeFileSync(stopFile, 'HOLD: ' + text + '\n');
  const wait = async milliseconds => { let left = Math.max(0, milliseconds); while (left > 0 && !fs.existsSync(stopFile)) { const chunk = Math.min(1000, left); await sleep(chunk); left -= chunk; } };
  let calls = 0;
  try {
    for (let step = 0; step < maxSteps && !fs.existsSync(stopFile); step++) {
      config = JSON.parse(fs.readFileSync(path.join(directory, 'config.json'), 'utf8'));
      const today = stamp(now()).slice(0, 10), capFrom = Math.max(new Date(today + 'T00:00:00').getTime(), Number.isFinite(Date.parse(config.capSince)) ? Date.parse(config.capSince) : 0);
      let previous = ''; try { previous = fs.readFileSync(logFile, 'utf8'); } catch {}
      const used = previous.split(/\r?\n/).filter(line => Date.parse(line.slice(0, 19)) >= capFrom && /iteration \d+ end .*RESULT: (?!NONE\b)/.test(line)).length;
      const cap = Number.isInteger(config.dailyMaxIterations) && config.dailyMaxIterations >= 1 && config.dailyMaxIterations <= 200 ? config.dailyMaxIterations : 20;
      if (used >= cap) { log('cap reached: daily iteration cap'); await wait(60_000); continue; }
      const queue = fs.readFileSync(queueFile, 'utf8'), task = queue.split(/\r?\n/).find(line => /^- \[ \] .+/.test(line));
      if (!task) { log('idle - sleeping: queue empty'); await wait(60_000); continue; }
      const executable = findExecutable(); if (!executable) { hold('Codex executable unavailable'); break; }
      const env = cleanProviderEnvironment(process.env);
      const auth = await execute(executable, ['login', 'status'], { cwd: config.projectFolder, env, timeoutMs: 15_000 }); if (auth.code !== 0 || !/chatgpt/i.test(auth.output) || /api.?key/i.test(auth.output)) { hold('ChatGPT sign-in required; API-key billing is disabled'); break; }
      if (fs.existsSync(stopFile)) break;
      const iteration = Math.max(0, ...[...previous.matchAll(/iteration (\d+) start/g)].map(m => Number(m[1]))) + 1, started = now(), dayDir = path.join(directory, 'logs', today); fs.mkdirSync(dayDir, { recursive: true });
      const outputFile = path.join(dayDir, 'iteration-' + String(iteration).padStart(6, '0') + '.last.md'), transcriptFile = path.join(dayDir, 'iteration-' + String(iteration).padStart(6, '0') + '.log');
      const instruction = `Work only in the registered project and follow its AGENTS.md/CLAUDE.md instructions. Role: ${config.role}. Do not change credentials, production settings, billing, permissions, or other projects. No force-push or destructive actions. If approval is needed, report BLOCKED. Complete this single queued task: ${task.slice(6)}\nEnd with exactly one line RESULT: TYPE task-summary, where TYPE is IMPLEMENT, FIX, REVIEW, PLAN, STATUS, BLOCKED or IDLE. Never claim completion without validation.`;
      log(`iteration ${iteration} start`); calls++;
      const response = await execute(executable, buildCodexInvocation(config, outputFile), { cwd: config.projectFolder, env, input: instruction, timeoutMs: Math.max(1, Math.min(180, Number(config.iterationTimeoutMinutes) || 30)) * 60_000 });
      fs.writeFileSync(transcriptFile, safe(response.output || ''), { mode: 0o600 });
      let last = ''; try { last = fs.readFileSync(outputFile, 'utf8').slice(-256_000); } catch {}
      const quota = detectProviderLimit({ provider: 'codex', now: now(), entries: [{ at: now(), text: response.output || last }] });
      const result = last.match(/^RESULT:\s*(IMPLEMENT|FIX|REVIEW|PLAN|STATUS|BLOCKED|IDLE)\b[^\r\n]*/mi);
      if (quota) { log(quota.evidence); log(`iteration ${iteration} end exit=${response.code} RESULT: NONE`); await wait(quota.resetAt ? Math.max(1000, Date.parse(quota.resetAt) - now() + 5000) : 30 * 60_000); continue; }
      log(`iteration ${iteration} end exit=${response.code} ${response.timedOut ? 'TIMEOUT ' : ''}RESULT: ${response.code === 0 && result ? result[0].replace(/^RESULT:\s*/i, '') : 'NONE'}`);
      if (response.code !== 0 || response.timedOut || !result) { hold(response.timedOut ? 'Iteration timeout; inspect the saved log' : 'Launch or unstructured-result error; inspect the saved log'); break; }
      if (/^RESULT:\s*(BLOCKED|IDLE)\b/i.test(result[0])) { hold('Queued task needs owner review; inspect the final response'); break; }
      const currentQueue = fs.readFileSync(queueFile, 'utf8'), currentLines = currentQueue.split(/\r?\n/), exact = currentLines.indexOf(task); if (exact >= 0) { currentLines[exact] = task.replace('- [ ]', '- [x]'); fs.writeFileSync(queueFile, currentLines.join(currentQueue.includes('\r\n') ? '\r\n' : '\n')); }
      await wait(Math.max(5, Number(config.pauseBetweenIterationsSeconds) || 60) * 1000);
    }
    return { stopped: fs.existsSync(stopFile), calls };
  } finally {
    log('loop finished'); fs.closeSync(lock);
    try { if (JSON.parse(fs.readFileSync(lockFile, 'utf8')).token === token) fs.unlinkSync(lockFile); } catch {}
    try { if (Number(fs.readFileSync(pidFile, 'utf8')) === process.pid) fs.unlinkSync(pidFile); } catch {}
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 4 || process.argv[2] !== '--cycle') { console.error('Use managed-loop.mjs --cycle <registered-folder>'); process.exitCode = 2; }
  else runManagedCycle({ directory: process.argv[3] }).catch(() => { console.error('Managed cycle stopped. Inspect its private log and configuration.'); process.exitCode = 1; });
}
