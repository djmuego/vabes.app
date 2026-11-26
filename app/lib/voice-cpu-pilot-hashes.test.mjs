import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../voice-cpu-pilot');
const expected = {
  'engine.mjs': 'caef5030fa8b2713c0e8fa19f65f19bf927534b3bddbbbcee74bc4f5db5d8aed',
  'server.mjs': 'e167ae58a375f6e9a6952c49f43014f7dfda4fab98de779acf102b6adab783f5',
  'worker.py': 'ea5dd5f0bfeffa8c111014f374e66a2da8fca0a595a9f18fdc48d26ad0ec4f99',
  'requirements.lock.txt': '2dd97f2a834f1bd0630bfeabab1f8954a4acd3ac32e5d81febd3e3b319bfb4e7',
  'upstream-lock.json': '16d473cb4e7a9644dbb487a2b2539b990363b5c527266de7037a498c2b8c1424',
};

test('voice-cpu-pilot engine files match pinned blobs', () => {
  for (const [name, hash] of Object.entries(expected)) {
    const bytes = fs.readFileSync(path.join(dir, name));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), hash, name);
  }
});