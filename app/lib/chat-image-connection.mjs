import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { codexImageCommand } from './chat-image-executor.mjs';
import { probePlanningArchitectCliAsync } from './planning-architect-cli.mjs';
const runFile = promisify(execFile);

/** Read only noncredential configuration/catalogue and CLI help/status; never start a provider job. */
export function createChatImageConnectionReader({
  home = process.env.CODEX_HOME || path.join(os.homedir(), '.codex'),
  probe = probePlanningArchitectCliAsync, resolveCommand = codexImageCommand,
  run = (command, args) => runFile(command, args, { windowsHide: true, shell: false, timeout: 12000, maxBuffer: 128000 }),
  now = Date.now,
} = {}) {
  let cached;
  return async channel => {
    if (channel !== 'codex') return { channel, model: 'unavailable', inputModalities: [] };
    if (cached && now() - cached.at < 30000) return cached.value;
    const value = { channel, model: 'unavailable', provider: 'unknown', authMode: 'unknown', billing: 'subscription-cli', inputModalities: [], imageFlag: false, ephemeralFlag: false };
    try {
      const configPath = path.join(home, 'config.toml'), cataloguePath = path.join(home, 'models_cache.json');
      for (const file of [configPath, cataloguePath]) {
        const stat = await fs.lstat(file);
        if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 16 * 1024 * 1024) throw new Error('unsupported-config');
      }
      const top = (await fs.readFile(configPath, 'utf8')).split(/^\s*\[/m)[0];
      const read = name => new RegExp('^\\s*' + name + '\\s*=\\s*["\']([^"\']+)["\']\\s*(?:#.*)?$', 'm').exec(top)?.[1];
      if (read('profile')) throw new Error('unsupported-profile');
      const model = read('model'), provider = read('model_provider') || 'openai';
      if (!model || !/^[a-z0-9][a-z0-9._:-]{0,159}$/i.test(model)) throw new Error('missing-model');
      value.model = model; value.provider = provider;
      const catalogue = JSON.parse(await fs.readFile(cataloguePath, 'utf8'));
      const age = now() - Date.parse(catalogue.fetched_at);
      if (!Number.isFinite(age) || age < -60000 || age > 7 * 86400000) throw new Error('stale-catalogue');
      const item = catalogue.models?.find(row => row.slug === model);
      value.inputModalities = Array.isArray(item?.input_modalities) ? item.input_modalities.filter(x => ['text', 'image'].includes(x)) : [];
      // AUTOSTART-1: async probe; the sync one ran codex --version via spawnSync and blocked the board 0.5-1.4 s per selection
      const installed = await probe('codex', 'ru'); value.probeResult = installed; value.executable = installed.executable;
      const native = installed.ok && await resolveCommand(installed.executable);
      if (!native || provider !== 'openai') throw new Error('unsupported-installation');
      const [help, status] = await Promise.all([run(native.command, [...native.prefix, 'exec', '--help']), run(native.command, [...native.prefix, 'login', 'status'])]);
      value.imageFlag = /(?:^|\s)--image(?:\s|[=,])/m.test(help.stdout || '');
      value.ephemeralFlag = /(?:^|\s)--ephemeral(?:\s|[=,])/m.test(help.stdout || '');
      value.authMode = /^\s*Logged in using ChatGPT(?:\s|$)/m.test([status.stdout,status.stderr].join('\n')) ? 'chatgpt' : 'unknown';
    } catch { /* Missing or unfamiliar metadata must remain unsupported. */ }
    cached = { at: now(), value }; return value;
  };
}
