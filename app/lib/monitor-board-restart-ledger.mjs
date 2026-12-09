import fs from 'node:fs';
import path from 'node:path';

export function appendBoardRestartEntry(filePath, entry) {
  const line = JSON.stringify(entry);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.appendFileSync(filePath, line + '\n', 'utf8');
}

export function readBoardRestartEntries(filePath, limit = 50) {
  try {
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter(Boolean);
    return lines.slice(-limit).map((l) => JSON.parse(l));
  } catch {
    return [];
  }
}