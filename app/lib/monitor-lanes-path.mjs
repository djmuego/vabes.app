import path from 'node:path';

/** Default lanes.json under appDir; override with VABES_LANES_FILE for isolated smoke. */
export function resolveMonitorLanesFile(appDir, env = process.env) {
  const raw = env.VABES_LANES_FILE;
  if (raw != null && String(raw).trim() !== '') {
    return path.resolve(String(raw).trim());
  }
  return path.join(appDir, 'lanes.json');
}