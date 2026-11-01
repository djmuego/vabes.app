import fs from 'node:fs';
import path from 'node:path';

/** @typedef {{ lane: string, task: string, evidenceKey: string, state: string, updatedAt: number, parkedReason?: string }} IncidentRecord */

export function incidentRecordKey(lane, task, evidenceKey) {
  return `${lane}|${task}|${evidenceKey || '-'}`;
}

export function createIncidentLedger(options = {}) {
  const file = options.file || null;
  let records = new Map();

  function load() {
    if (!file) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      records = new Map(Object.entries(parsed.records || {}));
    } catch {
      records = new Map();
    }
  }

  function save() {
    if (!file) return;
    const dir = path.dirname(file);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(
      tmp,
      JSON.stringify({ version: 1, records: Object.fromEntries(records) }),
      'utf8',
    );
    fs.renameSync(tmp, file);
  }

  load();

  return {
    get(key) {
      return records.get(key) || null;
    },
    upsert(key, patch) {
      const prev = records.get(key) || { lane: '', task: '', evidenceKey: '', state: 'open', updatedAt: 0 };
      const next = { ...prev, ...patch, updatedAt: patch.updatedAt ?? Date.now() };
      records.set(key, next);
      save();
      return next;
    },
    list() {
      return [...records.values()];
    },
    _clearForTests() {
      records = new Map();
      save();
    },
  };
}
