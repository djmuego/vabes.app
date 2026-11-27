import fs from 'node:fs';
import path from 'node:path';

/** Owl-dir lanes.json, then appDir fallback; override with VABES_LANES_FILE for isolated smoke. */
export function resolveMonitorLanesFile(appDir, env = process.env, { owlDir, exists = fs.existsSync } = {}) {
  const raw = env.VABES_LANES_FILE;
  if (raw != null && String(raw).trim() !== '') {
    return path.resolve(String(raw).trim());
  }
  if (owlDir) {
    const ownerLanes = path.join(path.resolve(owlDir), 'lanes.json');
    if (exists(ownerLanes)) return ownerLanes;
  }
  return path.join(appDir, 'lanes.json');
}

/** `runtime.toolDirs` from the same lanes file the monitor loads (AUD-19 item 4). */
export function readRuntimeToolDirsFromLanes(lanesFile, { exists = fs.existsSync, readFile = fs.readFileSync } = {}) {
  if (!lanesFile || !exists(lanesFile)) return [];
  try {
    const cfg = JSON.parse(readFile(lanesFile, 'utf8'));
    const raw = cfg?.runtime?.toolDirs;
    if (!Array.isArray(raw)) return [];
    return raw.map((entry) => String(entry).trim()).filter(Boolean);
  } catch {
    return [];
  }
}