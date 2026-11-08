/** Spawn options for cors-selftest monitor child (NP-2 audit: no visible console). */
export function buildCorsSelftestMonitorSpawnOptions(execPath, monitorScript, port, env = process.env) {
  return {
    argv: [execPath, monitorScript],
    options: {
      env: { ...env, LOOPS_MONITOR_PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    },
  };
}
