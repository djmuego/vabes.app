import path from 'node:path';

const onceMarker = "$env:VABES_LOOP_ONCE -eq '1'";

export function terminalCycleScript(lane, launcher, exists) {
  if (lane.managed) return null;
  if (lane.imported) return /\.ps1$/i.test(launcher || '') ? launcher : null;
  const entry = path.join(lane.dir, 'cursor-loop.ps1');
  return exists(entry) ? entry : null;
}

export function terminalCycleSupportsOnce(lane, script, read) {
  return !!lane.managed || !!script && (read(script) || '').includes(onceMarker);
}

/** Build argv only from the registered cycle and server-owned executable paths. */
export function terminalCycleLaunch(lane, {
  launcher, script, once, node, managedScript, powershell, cmd, env, toolDirs,
}) {
  const launchEnv = { ...env };
  for (const key of Object.keys(launchEnv)) {
    if (key.toUpperCase() === 'VABES_LOOP_ONCE') delete launchEnv[key];
  }
  if (once && !lane.managed) launchEnv.VABES_LOOP_ONCE = '1';
  const pathKey = Object.keys(launchEnv).find(key => key.toUpperCase() === 'PATH') || 'PATH';
  const inherited = String(launchEnv[pathKey] || '').split(path.delimiter).filter(Boolean);
  const preferred = new Set(toolDirs.map(dir => dir.toLowerCase()));
  if (toolDirs.length) {
    launchEnv[pathKey] = [...toolDirs, ...inherited.filter(dir => !preferred.has(dir.toLowerCase()))].join(path.delimiter);
  }

  // Keep the Windows launcher hidden and connected to its output pipes.
  const opts = { cwd: lane.dir, env: launchEnv, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] };
  if (lane.managed) {
    return { cmd: node, args: [managedScript, '--cycle', lane.dir, ...(once ? ['--once'] : [])], opts, direct: true };
  }
  if (script) {
    return { cmd: powershell,
      args: ['-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-File', script],
      opts, direct: true };
  }
  if (once || !launcher || !/\.(?:cmd|bat)$/i.test(launcher)) return null;
  return { cmd, args: ['/d', '/s', '/c', '""' + launcher + '""'],
    opts: { ...opts, windowsVerbatimArguments: true }, direct: false };
}

