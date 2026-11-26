import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

export function inventory(files) {
  if (!Array.isArray(files) || !files.length) throw new Error('Invalid inventory');
  const paths = new Set(['build.json']);
  for (const file of files) {
    if (typeof file?.path !== 'string' || !/^[a-z0-9_./-]+$/i.test(file.path)
        || file.path.split('/').some(part => !part || part === '.' || part === '..')
        || !/^[a-f0-9]{64}$/.test(file.sha256) || !Number.isSafeInteger(file.bytes) || file.bytes < 0) {
      throw new Error('Invalid inventory entry');
    }
    const key = file.path.toLowerCase();
    if (paths.has(key)) throw new Error(`Duplicate inventory path: ${file.path}`);
    paths.add(key);
  }
  return files;
}

async function listFiles(root, prefix = '') {
  const result = [];
  for (const entry of await readdir(join(root, prefix), { withFileTypes: true })) {
    const path = prefix + entry.name;
    if (entry.isDirectory()) result.push(...await listFiles(root, `${path}/`));
    else if (entry.isFile()) result.push(path);
    else throw new Error(`Non-regular package entry: ${path}`);
  }
  return result;
}

export async function verifyBundle(root, expectedManifest) {
  const raw = await readFile(join(root, 'build.json'));
  const manifestSha256 = createHash('sha256').update(raw).digest('hex');
  if (manifestSha256 !== expectedManifest) throw new Error('Manifest verification failed');
  const manifest = JSON.parse(raw);
  const files = inventory(manifest.files);
  const expected = ['build.json', ...files.map(file => file.path)].sort();
  const actual = (await listFiles(root)).sort();
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error('Package file set differs from manifest');
  for (const file of files) {
    const path = join(root, file.path);
    if ((await stat(path)).size !== file.bytes) throw new Error(`Byte count differs: ${file.path}`);
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(path)) hash.update(chunk);
    if (hash.digest('hex') !== file.sha256) throw new Error(`Hash differs: ${file.path}`);
  }
  return { count: files.length, manifestSha256, manifest };
}
