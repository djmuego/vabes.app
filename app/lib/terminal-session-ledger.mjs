import fs from 'node:fs';
import path from 'node:path';

const LEDGER_NAME = 'terminal-sessions.jsonl';

export function terminalLedgerPath(appRoot) {
  const tmp = path.join(appRoot, '.tmp');
  if (!fs.existsSync(tmp)) fs.mkdirSync(tmp, { recursive: true });
  return path.join(tmp, LEDGER_NAME);
}

/**
 * @param {string} appRoot
 * @param {{ type: 'open'|'close', id: string, name?: string, project?: string, scope?: string, folder?: string, at?: string, reason?: string }} record
 */
export function appendTerminalLedger(appRoot, record) {
  const line = JSON.stringify({
    ...record,
    at: record.at || new Date().toISOString(),
  });
  fs.appendFileSync(terminalLedgerPath(appRoot), line + '\n', 'utf8');
}

/**
 * @param {string} appRoot
 * @param {{ limit?: number }} opts
 */
export function readRecentTerminalLedger(appRoot, { limit = 50 } = {}) {
  const file = terminalLedgerPath(appRoot);
  if (!fs.existsSync(file)) return [];
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
  const rows = [];
  for (let i = lines.length - 1; i >= 0 && rows.length < limit; i -= 1) {
    try {
      rows.push(JSON.parse(lines[i]));
    } catch {
      /* skip corrupt */
    }
  }
  return rows.reverse();
}

export function ledgerEndedAfterRestart(records, startedAtMs) {
  return records.filter((r) => r.type === 'close' && r.reason === 'board-restart' && Date.parse(r.at) >= startedAtMs);
}