import fs from 'node:fs';
import {
  classifyInventoryBatch,
  classifyWorktree,
} from '../app/lib/cleanup-inventory-classify.mjs';

const text = fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, '').trim();
if (!text) process.exit(2);
const parsed = JSON.parse(text);
if (parsed && typeof parsed === 'object' && Array.isArray(parsed.rows)) {
  const out = classifyInventoryBatch(parsed);
  for (const row of out) {
    process.stdout.write(`${JSON.stringify(row)}\n`);
  }
} else if (Array.isArray(parsed)) {
  for (const row of parsed) {
    process.stdout.write(`${JSON.stringify(classifyWorktree(row))}\n`);
  }
} else {
  process.stdout.write(`${JSON.stringify(classifyWorktree(parsed))}\n`);
}