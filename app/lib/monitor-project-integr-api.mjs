import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {
  scanCleanupTargets,
  runProjectCleanup,
  resolveBuildCommand,
  resolveLocalBuildCommand,
  mergeWindowBoardLine,
  formatBytesShort,
} from './project-integr-actions.mjs';

/**
 * @param {Record<string, { folder?: string, name?: string }>} projects
 * @param {string} projectKey
 */
export function resolveProjectFolder(projects, projectKey) {
  const key = String(projectKey ?? '').trim();
  const pr = projects?.[key];
  const folder = pr?.folder ? path.resolve(String(pr.folder)) : '';
  if (!folder) return { ok: false, error: 'unknown-project', message: 'Проект не найден в реестре.' };
  if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) {
    return { ok: false, error: 'missing-folder', message: 'Папка проекта недоступна.' };
  }
  return { ok: true, folder, name: pr.name || key, key };
}

function resolveProcessLaunch(argv) {
  if (process.platform !== 'win32' || argv[0] !== 'npm') return { argv, env: process.env };

  // Windows npm.cmd is a shell shim. Invoke the npm CLI with Node directly.
  const pathKey = Object.keys(process.env).find((key) => key.toUpperCase() === 'PATH') || 'Path';
  const inheritedPath = process.env[pathKey] || '';
  const dirs = new Set([
    path.dirname(process.execPath),
    ...inheritedPath.split(path.delimiter).map((dir) => dir.trim().replace(/^"(.*)"$/, '$1')),
  ]);
  for (const dir of dirs) {
    if (!path.isAbsolute(dir)) continue;
    const npmCli = path.join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js');
    if (!fs.existsSync(npmCli)) continue;
    const adjacentNode = path.join(dir, 'node.exe');
    const node = fs.existsSync(adjacentNode) ? adjacentNode : process.execPath;
    const env = { ...process.env, [pathKey]: [path.dirname(node), inheritedPath].filter(Boolean).join(path.delimiter) };
    return { argv: [node, npmCli, ...argv.slice(1)], env };
  }
  return { argv, env: process.env };
}

/**
 * @param {string} cwd
 * @param {string[]} argv
 * @param {number} [timeoutMs]
 */
function runProcess(cwd, argv, timeoutMs = 180_000) {
  return new Promise((resolve) => {
    const launch = resolveProcessLaunch(argv);
    const [cmd, ...args] = launch.argv;
    const child = spawn(cmd, args, { cwd, shell: false, windowsHide: true, env: launch.env });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {
        /* */
      }
      resolve({ ok: false, code: -1, stdout, stderr: `${stderr}\n[timeout]`.trim(), timedOut: true });
    }, timeoutMs);
    child.stdout?.on('data', (c) => {
      stdout += c;
      if (stdout.length > 400_000) stdout = stdout.slice(-400_000);
    });
    child.stderr?.on('data', (c) => {
      stderr += c;
      if (stderr.length > 200_000) stderr = stderr.slice(-200_000);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0, code: code ?? -1, stdout, stderr, timedOut: false });
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      resolve({ ok: false, code: -1, stdout, stderr: String(e?.message || e), timedOut: false });
    });
  });
}

/**
 * @param {string} cwd
 * @param {string[]} gitArgs
 */
function runGit(cwd, gitArgs) {
  return runProcess(cwd, ['git', ...gitArgs], 60_000);
}

/**
 * @param {{
 *   project?: string,
 *   action?: string,
 *   confirm?: boolean,
 *   includeNodeModules?: boolean,
 *   message?: string,
 *   branch?: string,
 *   language?: string,
 * }} body
 * @param {Record<string, { folder?: string }>} projects
 * @param {{ appendBoard?: (folder: string, line: string) => boolean, log?: (s: string) => void }} [hooks]
 */
export async function handleProjectIntegrPost(body, projects, hooks = {}) {
  const language = body?.language === 'en' ? 'en' : 'ru';
  const resolved = resolveProjectFolder(projects, body?.project);
  if (!resolved.ok) return { status: 404, body: { ok: false, error: resolved.error, message: resolved.message } };

  const { folder, key, name } = resolved;
  const action = String(body?.action ?? '').trim();
  const log = hooks.log || (() => {});

  if (action === 'status') {
    const cleanup = scanCleanupTargets(folder);
    const branch = await runGit(folder, ['branch', '--show-current']);
    const status = await runGit(folder, ['status', '--short', '--branch']);
    const head = await runGit(folder, ['log', '-1', '--oneline']);
    return {
      status: 200,
      body: {
        ok: true,
        action,
        project: key,
        name,
        folder,
        git: {
          branch: pickStdoutLine(branch.stdout),
          status: status.stdout?.trim() || status.stderr?.trim(),
          head: pickStdoutLine(head.stdout),
        },
        cleanup: {
          totalBytes: cleanup.totalBytes,
          totalLabel: formatBytesShort(cleanup.totalBytes, language),
          items: cleanup.items.map((i) => ({
            ...i,
            sizeLabel: formatBytesShort(i.bytes, language),
          })),
        },
      },
    };
  }

  if (action === 'cleanup-preview') {
    const cleanup = scanCleanupTargets(folder);
    return {
      status: 200,
      body: {
        ok: true,
        action,
        dryRun: true,
        cleanup: {
          totalBytes: cleanup.totalBytes,
          totalLabel: formatBytesShort(cleanup.totalBytes, language),
          items: cleanup.items,
          targets: cleanup.items.map((i) => i.rel),
        },
        message:
          language === 'en'
            ? `Estimated reclaimable: ${formatBytesShort(cleanup.totalBytes, 'en')}. Confirm to delete.`
            : `Можно освободить ≈ ${formatBytesShort(cleanup.totalBytes, 'ru')}. Подтвердите уборку.`,
      },
    };
  }

  if (action === 'cleanup-run') {
    if (body?.confirm !== true) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'confirm-required',
          message: language === 'en' ? 'Set confirm:true to run cleanup.' : 'Нужно confirm:true для уборки.',
        },
      };
    }
    const result = runProjectCleanup(folder, {
      dryRun: false,
      includeNodeModules: body?.includeNodeModules !== false,
      rmSync: fs.rmSync,
      readdirSync: fs.readdirSync,
      statSync: fs.statSync,
      lstatSync: fs.lstatSync,
    });
    log(`project cleanup ${key}: removed ${result.removed.length}, skipped ${result.skipped.length}`);
    return {
      status: 200,
      body: {
        ok: true,
        action,
        ...result,
        remainingLabel: formatBytesShort(result.remainingBytes, language),
        message:
          language === 'en'
            ? `Removed ${result.removed.length} paths; ~${formatBytesShort(result.remainingBytes, 'en')} left in known debris targets.`
            : `Удалено путей: ${result.removed.length}; в целях уборки осталось ≈ ${formatBytesShort(result.remainingBytes, 'ru')}.`,
      },
    };
  }

  if (action === 'test') {
    const run = await runProcess(folder, ['npm', 'test'], 240_000);
    return formatRunResult(action, run, language);
  }

  if (action === 'build-local') {
    const spec = resolveLocalBuildCommand(folder, { existsSync: fs.existsSync });
    if (!spec) {
      return {
        status: 404,
        body: {
          ok: false,
          error: 'no-local-build',
          message:
            language === 'en'
              ? 'widget/build-widget.ps1 not found in this project.'
              : 'В проекте нет widget/build-widget.ps1 для локальной сборки.',
        },
      };
    }
    const run = await runProcess(spec.cwd, spec.argv, 300_000);
    return formatRunResult(action, { ...run, kind: spec.kind }, language);
  }

  if (action === 'build') {
    const spec = resolveBuildCommand(folder, { existsSync: fs.existsSync, readFileSync: fs.readFileSync });
    const run = await runProcess(spec.cwd, spec.argv, 300_000);
    return formatRunResult(action, { ...run, kind: spec.kind, note: spec.note }, language);
  }

  if (action === 'merge-open') {
    const line = mergeWindowBoardLine(key);
    const board = path.join(folder, 'BOARD.md');
  const appended =
      hooks.appendBoard?.(board, line) ??
      (() => {
        try {
          if (!fs.existsSync(board)) fs.writeFileSync(board, '# BOARD\n\n', 'utf8');
          fs.appendFileSync(board, `\n${line}\n`, 'utf8');
          return true;
        } catch {
          return false;
        }
      })();
    if (!appended) {
      return {
        status: 500,
        body: { ok: false, error: 'board-write-failed', message: 'Не удалось записать строку в BOARD.md.' },
      };
    }
    return {
      status: 200,
      body: {
        ok: true,
        action,
        line,
        message:
          language === 'en'
            ? 'Merge window line appended to BOARD.md — integrator lane picks it up.'
            : 'Строка окна слияния добавлена в BOARD.md — заберёт лейн интегратора.',
      },
    };
  }

  if (action === 'branch') {
    const name = String(body?.branch ?? '').trim();
    if (!name || !/^[\w./-]+$/.test(name)) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'invalid-branch',
          message: language === 'en' ? 'Enter a branch name.' : 'Укажите имя ветки.',
        },
      };
    }
    const run = await runGit(folder, ['checkout', '-b', name]);
    return formatRunResult(action, run, language);
  }

  if (action === 'commit') {
    const msg = String(body?.message ?? '').trim();
    if (msg.length < 2) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'invalid-message',
          message: language === 'en' ? 'Commit message required.' : 'Нужен текст коммита.',
        },
      };
    }
    await runGit(folder, ['add', '-A']);
    const run = await runGit(folder, ['commit', '-m', msg]);
    return formatRunResult(action, run, language);
  }

  if (action === 'rollback') {
    const logOut = await runGit(folder, ['reflog', '-8', '--oneline']);
    const head = await runGit(folder, ['rev-parse', '--short', 'HEAD']);
    return {
      status: 200,
      body: {
        ok: true,
        action,
        head: pickStdoutLine(head.stdout),
        reflog: logOut.stdout?.trim() || logOut.stderr?.trim(),
        message:
          language === 'en'
            ? 'Rollback point shown (reflog). Hard reset is not run from the board — use git locally if needed.'
            : 'Точка отката — reflog ниже. Жёсткий reset с табло не делаем — при необходимости локально в git.',
      },
    };
  }

  return {
    status: 400,
    body: { ok: false, error: 'unknown-action', message: `Unknown action: ${action}` },
  };
}

/**
 * @param {string} action
 * @param {{ ok: boolean, stdout?: string, stderr?: string, code?: number, timedOut?: boolean, kind?: string, note?: string }} run
 * @param {'ru' | 'en'} language
 */
function formatRunResult(action, run, language) {
  const tail = [run.stdout, run.stderr].filter(Boolean).join('\n').trim().slice(-8000);
  return {
    status: run.ok ? 200 : 500,
    body: {
      ok: run.ok,
      action,
      code: run.code,
      timedOut: !!run.timedOut,
      kind: run.kind,
      note: run.note,
      output: tail,
      message: run.ok
        ? language === 'en'
          ? `${action} finished OK.`
          : `${action}: готово.`
        : language === 'en'
          ? `${action} failed (code ${run.code}).`
          : `${action}: ошибка (код ${run.code}).`,
    },
  };
}

function pickStdoutLine(text) {
  return String(text ?? '')
    .split('\n')
    .map((l) => l.trim())
    .find(Boolean) || '';
}
