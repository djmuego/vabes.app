/**
 * Planning chat: architect answers via subscription CLI (cursor / codex / claude).
 * No Gemini API on this path — paid APIs only when explicitly selected in the UI.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** @type {typeof spawnSync | null} */
let spawnImpl = spawnSync;

export function setPlanningArchitectCliSpawnForTests(fn) {
  spawnImpl = fn || spawnSync;
}

export const PLANNING_ROUTE_NOT_CONFIGURED = Object.freeze({
  ru: 'Маршрут не настроен.',
  en: 'Route is not configured.',
});

const MSG = Object.freeze({
  routeNotConfigured: {
    ru: `${PLANNING_ROUTE_NOT_CONFIGURED.ru} Установи Cursor Agent (\`agent\`) в PATH или выбери другой канал в настройках.`,
    en: `${PLANNING_ROUTE_NOT_CONFIGURED.en} Install Cursor Agent (\`agent\`) in PATH or pick another channel in settings.`,
  },
  emptyCli: {
    ru: 'CLI завершился без текста ответа.',
    en: 'The CLI finished without reply text.',
  },
  timeout: {
    ru: 'CLI не ответил в отведённое время.',
    en: 'The CLI did not reply in time.',
  },
});

/** @type {Record<string, { commands: string[], buildArgs: (prompt: string) => string[], defaultWorkdir?: string, timeoutMs?: number }>} */
const CHANNELS = {
  cursor: {
    commands: ['agent', 'cursor-agent'],
    defaultWorkdir: REPO_ROOT,
    timeoutMs: 120000,
    buildArgs: (prompt) => [
      '--trust',
      '-p',
      '--output-format',
      'text',
      '--model',
      'composer-2.5',
      prompt,
    ],
  },
  codex: {
    commands: ['codex'],
    defaultWorkdir: REPO_ROOT,
    timeoutMs: 120000,
    buildArgs: () => [
      'exec',
      '--skip-git-repo-check',
      '-c',
      'sandbox_mode="danger-full-access"',
      '-c',
      'approval_policy="never"',
    ],
  },
  claude: {
    commands: ['claude'],
    defaultWorkdir: REPO_ROOT,
    timeoutMs: 120000,
    buildArgs: (prompt) => ['-p', prompt],
  },
};

function tr(lang, key) {
  const bag = MSG[key] || MSG.routeNotConfigured;
  return lang === 'en' ? bag.en : bag.ru;
}

const CODEX_STDERR_PREFIX =
  /^(reading prompt from stdin|openai codex v|--------|workdir:|model:|provider:|approval:|sandbox:|reasoning effort:|session id:)/i;

function normalizeCliReply(channel, combined) {
  const text = String(combined || '').replace(/\u0000/g, '').trim();
  if (channel !== 'codex') return text;
  const lines = text.split(/\r?\n/);
  const body = lines.filter((line) => !CODEX_STDERR_PREFIX.test(line.trim())).join('\n').trim();
  return body || text;
}

/** Windows service / hidden monitor often lacks User PATH — resolve common install dirs. */
function wellKnownCliPaths(commandName) {
  const name = String(commandName || '').toLowerCase();
  const out = [];
  if (process.platform !== 'win32') return out;
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  if (name === 'agent' || name === 'cursor-agent') {
    if (local) {
      out.push(path.join(local, 'cursor-agent', 'agent.cmd'));
      out.push(path.join(local, 'cursor-agent', 'agent.ps1'));
    }
  }
  if (name === 'codex') {
    const roots = [
      path.join('D:', 'project', 'tools', 'node'),
      path.join('Z:', 'tools', 'node'),
    ];
    for (const root of roots) {
      try {
        const dirs = fs.readdirSync(root, { withFileTypes: true });
        for (const d of dirs) {
          if (!d.isDirectory()) continue;
          const ps1 = path.join(root, d.name, 'codex.ps1');
          const cmd = path.join(root, d.name, 'codex.cmd');
          if (fs.existsSync(ps1)) out.push(ps1);
          if (fs.existsSync(cmd)) out.push(cmd);
        }
      } catch {
        /* optional roots */
      }
    }
    if (appData) {
      out.push(path.join(appData, 'npm', 'codex.cmd'));
    }
  }
  return out.filter((p) => fs.existsSync(p));
}

function resolveWindowsSpawnPath(entry) {
  if (process.platform !== 'win32' || !entry) return entry;
  if (/\.(cmd|ps1|exe)$/i.test(entry) && fs.existsSync(entry)) return entry;
  const cmd = `${entry}.cmd`;
  if (fs.existsSync(cmd)) return cmd;
  const ps1 = `${entry}.ps1`;
  if (fs.existsSync(ps1)) return ps1;
  if (fs.existsSync(entry)) return entry;
  return entry;
}

function spawnShellForExe(exe) {
  return process.platform === 'win32' && /\.(cmd|ps1)$/i.test(exe);
}

function resolveExecutable(candidates) {
  const seen = new Set();
  const tryList = [];
  for (const name of candidates) {
    if (!name || seen.has(name)) continue;
    seen.add(name);
    tryList.push(name);
    for (const fixed of wellKnownCliPaths(name)) {
      if (!seen.has(fixed)) {
        seen.add(fixed);
        tryList.push(fixed);
      }
    }
  }
  for (const entry of tryList) {
    const winPath = resolveWindowsSpawnPath(entry);
    if (path.isAbsolute(winPath) && fs.existsSync(winPath)) {
      const probe = spawnImpl(winPath, ['--version'], {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 12000,
        shell: spawnShellForExe(winPath),
      });
      if (probe.status === 0 || probe.stdout || probe.stderr) return winPath;
      continue;
    }
    if (process.platform === 'win32') {
      const where = spawnImpl('where.exe', [entry], { encoding: 'utf8', windowsHide: true, timeout: 8000 });
      if (where.status === 0) {
        const line = String(where.stdout || '')
          .split(/\r?\n/)
          .map((s) => s.trim())
          .find(Boolean);
        if (line) return resolveWindowsSpawnPath(line);
      }
    }
    const probe = spawnImpl(entry, ['--version'], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 12000,
      shell: spawnShellForExe(entry),
    });
    if (probe.status === 0 || probe.error?.code !== 'ENOENT') return resolveWindowsSpawnPath(entry);
  }
  return null;
}

function loadCursorLoopDefaults() {
  try {
    const cfgPath = path.join(REPO_ROOT, 'tools', 'cursor-loop', 'config.json');
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    const cmd = String(raw.command || 'agent').trim();
    const model = String(raw.model || 'composer-2.5').trim();
    CHANNELS.cursor.commands = [cmd, 'cursor-agent', 'agent'].filter((v, i, a) => a.indexOf(v) === i);
    CHANNELS.cursor.buildArgs = (prompt) => [
      '--trust',
      '-p',
      '--output-format',
      'text',
      '--model',
      model,
      prompt,
    ];
    if (raw.workdir) CHANNELS.cursor.defaultWorkdir = String(raw.workdir);
  } catch {
    /* keep built-in defaults */
  }
}

loadCursorLoopDefaults();

/**
 * Lightweight PATH check — no provider call.
 * @param {string} channel
 * @param {'ru'|'en'} [lang]
 */
export function probePlanningArchitectCli(channel, lang = 'ru') {
  const id = String(channel || 'cursor').toLowerCase();
  const spec = CHANNELS[id];
  const L = lang === 'en' ? 'en' : 'ru';
  if (!spec) {
    return { ok: false, configured: false, channel: id, message: tr(L, 'routeNotConfigured') };
  }
  const exe = resolveExecutable(spec.commands);
  if (!exe) {
    return { ok: false, configured: false, channel: id, message: tr(L, 'routeNotConfigured') };
  }
  return { ok: true, configured: true, channel: id, executable: exe };
}

import { architectScopePromptLines } from './planning-architect-scope.mjs';

/**
 * @param {{ channel: string, text: string, lang?: string, workdir?: string, projectLabel?: string, variant?: 'planning'|'owl', boardDigest?: string, architectScope?: { mode: string, keys: string[], labels: string[] } }} input
 */
export function runPlanningArchitectCli(input = {}) {
  const channel = String(input.channel || 'cursor').toLowerCase();
  const spec = CHANNELS[channel];
  const lang = input.lang === 'en' ? 'en' : 'ru';
  const variant = input.variant === 'owl' ? 'owl' : 'planning';
  if (!spec) {
    return { ok: false, source: channel, message: tr(lang, 'routeNotConfigured') };
  }
  const exe = resolveExecutable(spec.commands);
  if (!exe) {
    return { ok: false, source: channel, message: tr(lang, 'routeNotConfigured') };
  }
  const userText = String(input.text || '').trim().slice(0, 24000);
  const project = input.projectLabel ? String(input.projectLabel).trim() : '';
  const digest = input.boardDigest ? String(input.boardDigest).trim().slice(0, 12000) : '';
  const prompt =
    variant === 'owl'
      ? [
          lang === 'en'
            ? 'You are the Vabes owl: voice of the live board. Answer the owner from facts below; plain text, no JSON.'
            : 'Ты сова Vabes: голос живого табло. Отвечай владельцу по фактам ниже; обычный текст, не JSON.',
          digest ? (lang === 'en' ? 'BOARD FACTS:\n' : 'ДАННЫЕ ТАБЛО:\n') + digest : '',
          lang === 'en'
            ? 'Be concise. No API keys. Use forward only if the owner clearly asks to pass a command to the architect agent.'
            : 'Кратко. Без ключей. Передачу архитектору упоминай только если владелец явно просит поручение агенту.',
          '',
          userText,
        ]
          .filter(Boolean)
          .join('\n')
      : [
          lang === 'en' ? 'You are the project architect in Vabes planning chat.' : 'Ты архитектор проекта в чате планирования Vabes.',
          project ? (lang === 'en' ? `Workspace project (UI): ${project}.` : `Проект в интерфейсе: ${project}.`) : '',
          ...(input.architectScope ? architectScopePromptLines(lang, input.architectScope) : []),
          lang === 'en'
            ? 'Reply in plain text (no JSON). Be concise; no API keys; no questions to the owner unless blocked.'
            : 'Ответь обычным текстом (не JSON). Кратко; без ключей; без вопросов владельцу, если нет BLOCKED.',
          '',
          userText,
        ]
          .filter(Boolean)
          .join('\n');
  const cwd = input.workdir && fs.existsSync(input.workdir) ? input.workdir : spec.defaultWorkdir || REPO_ROOT;
  const args = channel === 'codex' ? spec.buildArgs() : spec.buildArgs(prompt);
  const timeout = spec.timeoutMs || 120000;
  const run = spawnImpl(exe, args, {
    cwd,
    encoding: 'utf8',
    windowsHide: true,
    timeout,
    maxBuffer: 4 * 1024 * 1024,
    shell: spawnShellForExe(exe),
    ...(channel === 'codex' ? { input: prompt } : {}),
  });
  if (run.error) {
    return { ok: false, source: channel, message: tr(lang, 'routeNotConfigured'), detail: run.error.message };
  }
  if (run.signal === 'SIGTERM' || run.error?.code === 'ETIMEDOUT') {
    return { ok: false, source: channel, message: tr(lang, 'timeout') };
  }
  const combined = [run.stdout, run.stderr].filter(Boolean).join('\n').trim();
  if (run.status !== 0 && !combined) {
    return { ok: false, source: channel, message: tr(lang, 'routeNotConfigured'), exitCode: run.status };
  }
  const reply = normalizeCliReply(channel, combined);
  if (!reply) {
    return { ok: false, source: channel, message: tr(lang, 'emptyCli'), exitCode: run.status };
  }
  return { ok: true, source: channel, reply, exitCode: run.status || 0 };
}
