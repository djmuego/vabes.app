/** Local backup of Vabes owl data (settings DB: owl.json, config, usage — no secret key contents). */
import fs from 'node:fs';
import path from 'node:path';

const ALLOW = new Set([
  'owl.json',
  'owl-usage.json',
  'attention.json',
  'telegram.json',
]);

const ALLOW_PREFIX = ['config/', 'backups/'];

function safeName(name) {
  return /^[\w.\-]+$/.test(name) && !name.includes('..');
}

/**
 * @param {string} owlDir
 */
export function createOwlDataBackup(owlDir) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const destRoot = path.join(owlDir, 'backups', `owl-${stamp}`);
  fs.mkdirSync(destRoot, { recursive: true });
  const manifest = { at: new Date().toISOString(), files: [] };

  const copyOne = (rel) => {
    const src = path.join(owlDir, rel);
    if (!fs.existsSync(src)) return;
    const dest = path.join(destRoot, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
    manifest.files.push(rel);
  };

  for (const name of ALLOW) copyOne(name);

  const configDir = path.join(owlDir, 'config');
  if (fs.existsSync(configDir)) {
    for (const name of fs.readdirSync(configDir)) {
      if (!safeName(name)) continue;
      copyOne(path.join('config', name));
    }
  }

  const secretsDir = path.join(owlDir, 'secrets');
  if (fs.existsSync(secretsDir)) {
    manifest.secretKeys = fs.readdirSync(secretsDir).filter((n) => safeName(n) && n.endsWith('.key'));
  }

  fs.writeFileSync(path.join(destRoot, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  fs.writeFileSync(
    path.join(owlDir, 'backups', 'last-owl-backup.json'),
    JSON.stringify({ at: manifest.at, dir: destRoot }, null, 2),
    'utf8',
  );
  return { ok: true, dir: destRoot, fileCount: manifest.files.length, at: manifest.at };
}

/**
 * @param {string} owlDir
 */
export function lastOwlBackupMeta(owlDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(owlDir, 'backups', 'last-owl-backup.json'), 'utf8'));
  } catch {
    return null;
  }
}
