import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';
import { detectProviderLimit } from './provider-limit.mjs';
import { materializeManagedCycle, rematerializeManagedCycle } from './lib/project-cycle-templates.mjs';
import { MANAGED_TASK_PROVIDERS } from './lib/project-provider-registry.mjs';
import { probePlanningArchitectCli } from './lib/planning-architect-cli.mjs';

const ROLES = new Set(['architect', 'coder', 'reviewer']);
export const MANAGED_PROVIDERS = Object.freeze(['codex', 'claude']);
const MODEL_NAME = /^[A-Za-z0-9_.:/-]{1,100}$/;
const safe = text => String(text || '')
  .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '[SECRET]')
  .replace(/\b\d{5,20}:[A-Za-z0-9_-]{20,}\b|\bsk-[A-Za-z0-9_-]{15,}\b|\bsk_[A-Za-z0-9]{30,}\b|\bAIza[0-9A-Za-z_-]{30,}\b|\bgh[pousr]_[A-Za-z0-9]{25,}\b|\bAKIA[0-9A-Z]{16}\b|\bxox[baprs]-[A-Za-z0-9-]{20,}\b/g, '[SECRET]');
const stamp = time => { const d = new Date(time), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
const error = code => Object.assign(new Error(code), { code });
export function discoverCodexExecutable({ env = process.env } = {}) {
  const candidates = (env.PATH || env.Path || '').split(path.delimiter).filter(Boolean).map(dir => path.join(dir.replace(/^"|"$/g, ''), process.platform === 'win32' ? 'codex.exe' : 'codex'));
  const desktop = path.join(env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'OpenAI', 'Codex', 'bin');
  try { for (const version of fs.readdirSync(desktop).sort().reverse()) candidates.push(path.join(desktop, version, 'codex.exe')); } catch {}
  return candidates.find(file => { try { return fs.statSync(file).isFile(); } catch { return false; } }) || null;
}
function discoverClaudeExecutable({ env = process.env } = {}) {
  const filename = process.platform === 'win32' ? 'claude.exe' : 'claude';
  const dirs = [...(env.PATH || env.Path || '').split(path.delimiter), path.join(os.homedir(), '.local', 'bin')];
  return dirs.map(dir => dir.trim().replace(/^"|"$/g, '')).filter(dir => path.isAbsolute(dir))
    .map(dir => path.join(dir, filename)).find(file => {
      try { return fs.statSync(file).isFile(); } catch { return false; }
    }) || null;
}
function discoverManagedExecutable(provider) {
  return provider === 'claude' ? discoverClaudeExecutable() : discoverCodexExecutable();
}
export function discoverManagedProviderExecutable(provider) {
  const id = String(provider || '').toLowerCase();
  if (id === 'codex') return discoverCodexExecutable();
  if (MANAGED_TASK_PROVIDERS.includes(id)) {
    const probe = probePlanningArchitectCli(id, 'en');
    return probe.ok === true && probe.executable ? probe.executable : null;
  }
  return null;
}
export function managedProviderStatus({ findExecutable = discoverManagedProviderExecutable } = {}) {
  return MANAGED_TASK_PROVIDERS.map(id => ({ id, managed: true, available: !!findExecutable(id), auth: 'not-checked' }));
}
export function createManagedCycleFiles({ directory, projectFolder, provider, role, model = '', prompt, name = '', findExecutable = discoverManagedProviderExecutable, appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..') }) {
  const folder = path.resolve(directory);
  if (fs.existsSync(path.join(folder, 'config.json'))) {
    return rematerializeManagedCycle({ directory: folder, projectFolder, provider, role, model, prompt, name, appRoot, findExecutable });
  }
  return materializeManagedCycle({ directory, projectFolder, provider, role, model, prompt, name, appRoot, findExecutable });
}
/** Legacy Codex-only folders consumed by runManagedCycle.mjs (pre-PROJ-PROVIDER-1 registry cycles). */
export function createLegacyCodexManagedCycleFiles({ directory, projectFolder, provider, role, model = '', prompt = '', name = '', findExecutable = discoverCodexExecutable }) {
  if (provider !== 'codex' || !ROLES.has(role) || !findExecutable()) throw error('managed-unavailable');
  if (typeof model !== 'string' || model && !/^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,99}$/.test(model) || typeof prompt !== 'string' || prompt.length > 2000 || !path.isAbsolute(directory) || !path.isAbsolute(projectFolder) || !fs.statSync(projectFolder).isDirectory()) throw error('invalid-cycle');
  fs.mkdirSync(path.dirname(directory), { recursive: true, mode: 0o700 }); fs.mkdirSync(directory, { recursive: false, mode: 0o700 }); fs.mkdirSync(path.join(directory, 'logs'));
  const config = { version: 1, managed: true, provider, role, projectFolder, model, name, dailyMaxIterations: 20, pauseBetweenIterationsSeconds: 60, iterationTimeoutMinutes: 30, sandbox: 'workspace-write', command: 'codex exec (ChatGPT subscription, workspace sandbox)' };
  fs.writeFileSync(path.join(directory, 'config.json'), JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });
  fs.writeFileSync(path.join(directory, 'queue.md'), '# Очередь цикла Codex\n\n' + (prompt.trim() ? '- [ ] ' + prompt.trim().replace(/[\r\n]+/g, ' ') + '\n' : ''), { mode: 0o600 });
  fs.writeFileSync(path.join(directory, 'STOP'), 'not started — use the Vabes start button\n', { mode: 0o600 });
  return { folder: directory };
}
export { rematerializeManagedCycle };
export function cleanProviderEnvironment(env, provider = 'codex') {
  const copy = { ...env };
  const excluded = provider === 'claude'
    ? /^(ANTHROPIC_(API_KEY|AUTH_TOKEN|BASE_URL|CUSTOM_HEADERS|MODEL)|CLAUDE_CODE_(OAUTH_TOKEN|USE_.+|API_KEY|SUBPROCESS_ENV_SCRUB)|CLAUDECODE)$/i
    : /^(OPENAI_API_KEY|CODEX_API_KEY|OPENAI_BASE_URL)$/i;
  for (const key of Object.keys(copy)) if (excluded.test(key)) delete copy[key];
  return copy;
}
export function buildCodexInvocation(config, outputFile) {
  if (config.provider !== 'codex' || !ROLES.has(config.role) || config.sandbox !== 'workspace-write') throw error('invalid-cycle');
  const args = ['exec', '--sandbox', 'workspace-write', '--cd', config.projectFolder, '--color', 'never', '--config', 'model_provider="openai"', '--config', 'forced_login_method="chatgpt"', '--output-last-message', outputFile];
  if (config.model) { if (!MODEL_NAME.test(config.model) || config.model.startsWith('-')) throw error('invalid-cycle'); args.push('--model', config.model); }
  if (!fs.existsSync(path.join(config.projectFolder, '.git'))) args.push('--skip-git-repo-check');
  args.push('-'); return args;
}
export function buildClaudeInvocation(config) {
  if (config.provider !== 'claude' || !ROLES.has(config.role) || config.sandbox !== 'project-file-tools') throw error('invalid-cycle');
  const canEdit = config.role === 'coder';
  const permissions = {
    blockReadsOutsideWorkingDirectories: true,
    blockWritesOutsideWorkingDirectories: true,
    ...(canEdit ? { allow: ['Edit(/**)'] } : {}),
    deny: ['.env', '.env.*', '.npmrc', '.git', '.git/**', '.claude/**', '.ssh/**']
      .flatMap(pattern => [`Read(**/${pattern})`, `Edit(**/${pattern})`]),
  };
  const args = [
    '--print', '--output-format', 'text', '--no-session-persistence', '--restricted', '--safe-mode',
    '--permission-mode', 'dontAsk', '--permission-prompts', 'none', '--strict-mcp-config',
    '--mcp-config', '{"mcpServers":{}}', '--disallowedTools', 'mcp__*',
    '--tools', canEdit ? 'Read,Glob,Grep,Edit,Write' : 'Read,Glob,Grep',
    '--settings', JSON.stringify({ disableAllHooks: true, permissions }),
  ];
  if (config.model) {
    if (!MODEL_NAME.test(config.model) || config.model.startsWith('-')) throw error('invalid-cycle');
    args.push('--model', config.model);
  }
  return args;
}
function claudeHasFileBoundary(response) {
  const version = /^\s*(\d+)\.(\d+)\.(\d+)(?:\s|$)/.exec(response.stdout ?? response.output);
  if (response.code !== 0 || !version) return false;
  const [major, minor, patch] = version.slice(1).map(Number);
  return major > 2 || (major === 2 && (minor > 1 || (minor === 1 && patch >= 314)));
}
function claudeSubscriptionAuthenticated(response) {
  if (response.code !== 0) return false;
  try {
    const status = JSON.parse(response.stdout ?? response.output);
    return status.loggedIn === true && status.authMethod === 'claude.ai';
  } catch { return false; }
}
export function managedCompletionGate(last) {
  const lines = String(last || '').trim().split(/\r?\n/);
  const final = lines.at(-1) || '';
  const result = /^RESULT:\s*(IMPLEMENT|FIX|REVIEW|PLAN|STATUS|BLOCKED|IDLE)\b\s+([^\r\n]+)$/i.exec(final);
  if (!result) return { complete: false, result: null, reason: 'Unstructured or partial final response; inspect the saved log' };
  const type = result[1].toUpperCase();
  if (type === 'BLOCKED' || type === 'IDLE') return { complete: false, result: final, reason: 'Queued task needs owner review; inspect the final response' };
  if (type === 'PLAN' || type === 'STATUS') return { complete: false, result: final, reason: 'Plan or status is not completed work; inspect the final response' };
  const summary = result[2].trim();
  const validation = lines.slice(0, -1).find(line => /^VALIDATION:\s*PASS\s+\S.{7,}$/i.test(line));
  if (!validation || /\b(?:partial|incomplete|unfinished|remaining|not\s+run|not\s+tested|wip)\b/i.test(summary + '\n' + validation)) {
    return { complete: false, result: final, reason: 'Completion lacks a reported passing validation; inspect the final response' };
  }
  return { complete: true, result: final, validation };
}
function liveOutputWriter(emit) {
  const maxLine = 64 * 1024;
  let pending = '', dropped = false, privateKey = false;
  function writeLine(line, newline) {
    if (dropped) emit('[Oversized output line omitted]' + newline);
    else if (privateKey || /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(line)) {
      if (!privateKey) emit('[SECRET]' + newline);
      privateKey = !/-----END [A-Z ]*PRIVATE KEY-----/.test(line);
    } else emit(safe(line) + newline);
    pending = '';
    dropped = false;
  }
  return {
    write(text) {
      const lines = text.split('\n');
      for (let i = 0; i < lines.length; i++) {
        if (!dropped && pending.length + lines[i].length <= maxLine) pending += lines[i];
        else { pending = ''; dropped = true; }
        if (i < lines.length - 1) writeLine(pending, '\n');
      }
    },
    end() {
      if (pending || dropped) writeLine(pending, '');
    },
  };
}

export function captureProvider(executable, args, { cwd, env, input = '', timeoutMs = 1_800_000, onOutput } = {}) {
  return new Promise(resolve => {
    let text = '', stdout = '', complete = false, timedOut = false;
    const child = spawn(executable, args, { cwd, env, windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'] });
    const readers = [child.stdout, child.stderr].map((stream, index) => {
      const decoder = new StringDecoder('utf8');
      const writer = typeof onOutput === 'function' ? liveOutputWriter(onOutput) : null;
      const collect = decoded => {
        text = (text + decoded).slice(-2 * 1024 * 1024);
        if (index === 0) stdout = (stdout + decoded).slice(-2 * 1024 * 1024);
        if (decoded) writer?.write(decoded);
      };
      stream.on('data', data => { if (!complete) collect(decoder.write(data)); });
      return () => { collect(decoder.end()); writer?.end(); };
    });
    const done = result => {
      if (complete) return;
      complete = true;
      clearTimeout(timer);
      for (const flush of readers) flush();
      resolve({ ...result, output: text, stdout, timedOut });
    };
    const timer = setTimeout(() => { timedOut = true; child.kill(); if (process.platform === 'win32' && Number.isSafeInteger(child.pid)) { const cleanup = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, shell: false, stdio: 'ignore' }); cleanup.on('error', () => {}); } const fallback = setTimeout(() => done({ code: -1 }), 2000); fallback.unref(); }, timeoutMs);
    child.on('error', () => done({ code: -1, failedToStart: true })); child.on('close', code => done({ code: code ?? -1 }));
    child.stdin.on('error', () => {}); child.stdin.end(input);
  });
}
export async function runManagedCycle({ directory, execute = captureProvider, now = () => Date.now(), sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), findExecutable = discoverManagedExecutable, isAlive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }, maxSteps = Infinity, once = false } = {}) {
  directory = path.resolve(directory); const stopFile = path.join(directory, 'STOP'), pidFile = path.join(directory, 'loop.pid'), lockFile = path.join(directory, '.managed.lock'), logFile = path.join(directory, 'logs', 'loop.log'), queueFile = path.join(directory, 'queue.md');
  const configFile = path.join(directory, 'config.json');
  const initial = JSON.parse(fs.readFileSync(configFile, 'utf8'));
  const { provider, role, projectFolder, sandbox } = initial;
  const claude = provider === 'claude';
  if (initial.version !== 1 || !initial.managed || !MANAGED_PROVIDERS.includes(provider) || !ROLES.has(role) || !path.isAbsolute(projectFolder) || !fs.statSync(projectFolder).isDirectory() || sandbox !== (claude ? 'project-file-tools' : 'workspace-write')) throw error('invalid-cycle');
  if (fs.existsSync(stopFile)) return { stopped: true, calls: 0 };
  try { const old = JSON.parse(fs.readFileSync(lockFile, 'utf8')); if (isAlive(old.pid)) return { alreadyRunning: true, calls: 0 }; fs.renameSync(lockFile, lockFile + '.stale-' + now()); } catch (e) { if (e.code !== 'ENOENT' && !(e instanceof SyntaxError)) throw e; if (e instanceof SyntaxError) throw error('invalid-lock'); }
  const token = crypto.randomUUID(), lock = fs.openSync(lockFile, 'wx', 0o600); fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, token })); fs.fsyncSync(lock); fs.writeFileSync(pidFile, String(process.pid));
  const log = text => fs.appendFileSync(logFile, stamp(now()) + ' ' + safe(text).replace(/[\r\n]+/g, ' ') + '\n');
  const hold = text => fs.writeFileSync(stopFile, 'HOLD: ' + text + '\n');
  const wait = async milliseconds => { let left = Math.max(0, milliseconds); while (left > 0 && !fs.existsSync(stopFile)) { const chunk = Math.min(1000, left); await sleep(chunk); left -= chunk; } };
  let calls = 0, verifiedClaude = null;
  try {
    for (let step = 0; step < maxSteps && !fs.existsSync(stopFile); step++) {
      const config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
      if (config.provider !== provider || config.role !== role || config.projectFolder !== projectFolder || config.sandbox !== sandbox || config.version !== 1 || !config.managed) {
        hold('Cycle scope changed while running; review configuration and restart from Vabes');
        break;
      }
      const today = stamp(now()).slice(0, 10), capFrom = Math.max(new Date(today + 'T00:00:00').getTime(), Number.isFinite(Date.parse(config.capSince)) ? Date.parse(config.capSince) : 0);
      let previous = ''; try { previous = fs.readFileSync(logFile, 'utf8'); } catch {}
      const used = previous.split(/\r?\n/).filter(line => Date.parse(line.slice(0, 19)) >= capFrom && /iteration \d+ end .*RESULT: (?!NONE\b)/.test(line)).length;
      const cap = Number.isInteger(config.dailyMaxIterations) && config.dailyMaxIterations >= 1 && config.dailyMaxIterations <= 200 ? config.dailyMaxIterations : 20;
      if (used >= cap) {
        log('cap reached: daily iteration cap');
        if (once) break;
        await wait(60_000);
        continue;
      }
      const queue = fs.readFileSync(queueFile, 'utf8'), task = queue.split(/\r?\n/).find(line => /^- \[ \] .+/.test(line));
      if (!task) {
        log(once ? 'queue empty - no iteration started' : 'idle - sleeping: queue empty');
        if (once) break;
        await wait(60_000);
        continue;
      }
      const executable = findExecutable(provider);
      if (!executable) { hold(`${claude ? 'Claude Code' : 'Codex'} executable unavailable`); break; }
      const env = cleanProviderEnvironment(process.env, provider);
      const probe = { cwd: projectFolder, env, timeoutMs: 15_000 };
      if (claude && executable !== verifiedClaude) {
        if (!claudeHasFileBoundary(await execute(executable, ['--version'], probe))) {
          hold('Claude Code 2.1.314 or later is required for project file boundaries');
          break;
        }
        verifiedClaude = executable;
      }
      if (fs.existsSync(stopFile)) break;
      const auth = await execute(executable, claude ? ['auth', 'status'] : ['login', 'status'], probe);
      const signedIn = claude ? claudeSubscriptionAuthenticated(auth) : auth.code === 0 && /chatgpt/i.test(auth.output) && !/api.?key/i.test(auth.output);
      if (!signedIn) { hold(`${claude ? 'Claude subscription' : 'ChatGPT'} sign-in required; API-key billing is disabled`); break; }
      if (fs.existsSync(stopFile)) break;
      const iteration = Math.max(0, ...[...previous.matchAll(/iteration (\d+) start/g)].map(m => Number(m[1]))) + 1, dayDir = path.join(directory, 'logs', today); fs.mkdirSync(dayDir, { recursive: true });
      const outputFile = path.join(dayDir, 'iteration-' + String(iteration).padStart(6, '0') + '.last.md'), transcriptFile = path.join(dayDir, 'iteration-' + String(iteration).padStart(6, '0') + '.log');
      const fileToolsNote = claude ? 'This cycle has project file tools only. If the task requires commands or external checks, report BLOCKED and list the checks to run. ' : '';
      const instruction = `Work only in the registered project and follow its AGENTS.md/CLAUDE.md instructions. Role: ${config.role}. Do not change credentials, production settings, billing, permissions, or other projects. No force-push or destructive actions. If approval is needed, report BLOCKED. ${fileToolsNote}Complete this single queued task: ${task.slice(6)}\nFor completed IMPLEMENT, FIX or REVIEW work, include VALIDATION: PASS followed by the specific check and observed result. End with exactly one line RESULT: TYPE task-summary, where TYPE is IMPLEMENT, FIX, REVIEW, PLAN, STATUS, BLOCKED or IDLE. Use PLAN or STATUS for unfinished work. Never claim completion without validation.`;
      log(`iteration ${iteration} start`); calls++;
      let streamed = false, streamFailed = false;
      fs.writeFileSync(transcriptFile, '', { mode: 0o600 });
      const response = await execute(executable, claude ? buildClaudeInvocation(config) : buildCodexInvocation(config, outputFile), {
        cwd: config.projectFolder, env, input: instruction,
        timeoutMs: Math.max(1, Math.min(180, Number(config.iterationTimeoutMinutes) || 30)) * 60_000,
        onOutput(chunk) {
          if (!chunk || streamFailed) return;
          try {
            fs.appendFileSync(transcriptFile, chunk);
            streamed = true;
          } catch { streamFailed = true; }
        },
      });
      if (!streamed || streamFailed) fs.writeFileSync(transcriptFile, safe(response.output || ''), { mode: 0o600 });
      let last = '';
      if (claude) {
        last = String(response.stdout ?? response.output ?? '').slice(-256_000);
        if (last) fs.writeFileSync(outputFile, safe(last), { mode: 0o600 });
      } else {
        try { last = fs.readFileSync(outputFile, 'utf8').slice(-256_000); } catch {}
      }
      const quota = detectProviderLimit({ provider, now: now(), entries: [{ at: now(), text: response.output || last }] });
      const completion = managedCompletionGate(last);
      if (quota) {
        log(quota.evidence);
        log(`iteration ${iteration} end exit=${response.code} RESULT: NONE`);
        if (once) break;
        await wait(quota.resetAt ? Math.max(1000, Date.parse(quota.resetAt) - now() + 5000) : 30 * 60_000);
        continue;
      }
      log(`iteration ${iteration} end exit=${response.code} ${response.timedOut ? 'TIMEOUT ' : ''}RESULT: ${response.code === 0 && completion.result ? completion.result.replace(/^RESULT:\s*/i, '') : 'NONE'}`);
      if (response.code !== 0 || response.timedOut) { hold(response.timedOut ? 'Iteration timeout; inspect the saved log' : 'Launch error; inspect the saved log'); break; }
      if (!completion.complete) { hold(completion.reason); break; }
      const currentQueue = fs.readFileSync(queueFile, 'utf8'), currentLines = currentQueue.split(/\r?\n/), exact = currentLines.indexOf(task); if (exact >= 0) { currentLines[exact] = task.replace('- [ ]', '- [x]'); fs.writeFileSync(queueFile, currentLines.join(currentQueue.includes('\r\n') ? '\r\n' : '\n')); }
      if (once) break;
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
  const [, , flag, directory, mode, ...extra] = process.argv;
  if (flag !== '--cycle' || !directory || (mode !== undefined && mode !== '--once') || extra.length) {
    console.error('Use managed-loop.mjs --cycle <registered-folder> [--once]');
    process.exitCode = 2;
  } else runManagedCycle({ directory, once: mode === '--once' }).catch(() => {
    console.error('Managed cycle stopped. Inspect its private log and configuration.');
    process.exitCode = 1;
  });
}
