/** Vabes wiring for Luna MCP host (W172): config under %LOCALAPPDATA%\\Vabes\\config; enabled via owl.json + license. */
import fs from 'node:fs';
import path from 'node:path';
import { createMcpHost } from './mcp-host.mjs';
import { resolveMcpHostEnabled, mcpEnvKillSwitch } from './vabes-mcp-runtime.mjs';
import { mcpCommandOnPathAsync } from './mcp-github-preset.mjs';
import { probePlanningArchitectCliAsync } from './planning-architect-cli.mjs';

const SECRET_RX = /^[A-Za-z0-9_\-.]{8,200}$/;

/**
 * @param {{
 *   owlDir: string,
 *   licenseActive: () => boolean,
 *   mcpSettings?: () => { enabled?: boolean, privacy?: boolean, primaryConnector?: boolean },
 *   privacy?: () => boolean,
 *   connect?: import('./mcp-host.mjs').McpConnectFn,
 *   commandExists?: (command: string) => boolean,
 *   log?: (message: string, fields?: Record<string, unknown>) => void,
 * }} opts
 */
export function createVabesMcpStack(opts) {
  const configDir = path.join(opts.owlDir, 'config');
  const secretsDir = path.join(opts.owlDir, 'secrets');
  const readSecret = (name) => {
    try {
      const file = path.join(secretsDir, `mcp-${name}.key`);
      const k = fs.readFileSync(file, 'utf8').trim();
      return SECRET_RX.test(k) ? k : undefined;
    } catch {
      const env = process.env[name];
      return typeof env === 'string' && env.length > 0 ? env : undefined;
    }
  };
  const mcpSettings = opts.mcpSettings ?? (() => ({}));
  return createMcpHost({
    configDir,
    enabled: () =>
      resolveMcpHostEnabled(mcpSettings(), opts.licenseActive() === true),
    privacy: opts.privacy ?? (() => mcpSettings().privacy === true),
    getSecret: readSecret,
    connect: opts.connect,
    commandExists: opts.commandExists ?? ((command) => mcpCommandOnPathAsync(command)),
    probeSubscriptionCli: opts.probeSubscriptionCli ?? ((channel) => probePlanningArchitectCliAsync(channel)),
    log: opts.log,
  });
}

/** Host object exists unless env kill-switch VABES_MCP_HOST=0. */
export const VABES_MCP_STACK_ALLOWED = !mcpEnvKillSwitch();
