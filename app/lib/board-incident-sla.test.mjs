import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  detectGuardRepeatBurst,
  extractResultEvidenceKey,
  guardTailMatchesRepeatSame,
} from './board-incident-evidence.mjs';
import { createIncidentLedger } from './board-incident-ledger.mjs';
import {
  classifyIncidentL0,
  nextIncidentSlaAction,
  openIncidentFromGuard,
  SLA_CEILING_MS,
  SLA_DEFAULT_ACK_MS,
} from './board-incident-ladder.mjs';
import { formatIncidentAlertRu, formatTimeGuessWarningRu } from './board-incident-russian.mjs';

function result(type, item, sha, t) {
  return {
    type,
    item,
    t,
    raw: `RESULT: ${type} ${item} ${sha} branch`,
    label: type === 'REVIEW' ? 'Ревью' : 'Код',
  };
}

test('K replay: four IMPLEMENT with different commits are not a guard loop', () => {
  const base = Date.now();
  const results = [
    result('IMPLEMENT', 'P0-FALSE-LIMIT', 'cf66a12f', base),
    result('IMPLEMENT', 'P0-FALSE-LIMIT', '73eaf16a', base + 60000),
    result('IMPLEMENT', 'P0-FALSE-LIMIT', '175777aa', base + 120000),
    result('IMPLEMENT', 'P0-FALSE-LIMIT', 'abc74fbd', base + 180000),
  ];
  const burst = detectGuardRepeatBurst(results, { now: base + 200000 });
  assert.equal(burst.repeat, false);
  const l0 = classifyIncidentL0({ results, now: base + 200000 });
  assert.equal(l0.kind, 'none');
});

test('C replay: five identical REVIEW lines are a true loop', () => {
  const base = Date.now();
  const results = [];
  for (let i = 0; i < 5; i++) {
    results.push(result('REVIEW', 'P0-FALSE-LIMIT', '58c9a1b7', base + i * 60000));
  }
  assert.equal(guardTailMatchesRepeatSame(results.slice(-4), 4), true);
  const burst = detectGuardRepeatBurst(results, { now: base + 300000, repeatSame: 4 });
  assert.equal(burst.repeat, true);
  const l0 = classifyIncidentL0({ results, now: base + 300000 });
  assert.equal(l0.kind, 'true-loop');
});

test('guard tail older than 90 minutes is ignored', () => {
  const base = 1_000_000;
  const results = [
    result('REVIEW', 'W1-1', 'aaaaaaa', base),
    result('REVIEW', 'W1-1', 'aaaaaaa', base + 60000),
    result('REVIEW', 'W1-1', 'aaaaaaa', base + 120000),
    result('REVIEW', 'W1-1', 'aaaaaaa', base + 180000),
  ];
  const lastT = results[results.length - 1].t;
  const burst = detectGuardRepeatBurst(results, { now: lastT + 91 * 60 * 1000 });
  assert.equal(burst.repeat, false);
  assert.equal(burst.reason, 'tail-expired');
});

test('SLA ladder: architect handoff before 5 minutes, park after', () => {
  const openedAt = 0;
  assert.equal(
    nextIncidentSlaAction({ openedAt, now: 2 * 60 * 1000 }).action,
    'handoff-architect',
  );
  assert.equal(
    nextIncidentSlaAction({ openedAt, now: SLA_DEFAULT_ACK_MS + 1 }).action,
    'park-cooldown',
  );
  assert.equal(
    nextIncidentSlaAction({ openedAt, now: SLA_CEILING_MS + 1 }).action,
    'human-ceiling',
  );
});

test('owner-only kinds are never auto-resolved', () => {
  const l0 = classifyIncidentL0({ ownerOnlyKind: 'MONEY' });
  assert.equal(l0.kind, 'owner-only');
  const action = nextIncidentSlaAction({
    openedAt: 0,
    now: 10 * 60 * 1000,
    ownerOnly: true,
  });
  assert.equal(action.action, 'park-owner-only');
});

test('incident ledger persists across reload', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-incident-'));
  const file = path.join(dir, 'incident-ledger.json');
  const a = createIncidentLedger({ file });
  openIncidentFromGuard(
    {
      lane: '1002',
      task: 'P0-FALSE-LIMIT',
      evidenceKey: 'abc74fb',
      results: [],
      kind: 'crash',
    },
    a,
    () => 1000,
  );
  const b = createIncidentLedger({ file });
  const rows = b.list();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].lane, '1002');
});

test('plain Russian alert for true loop', () => {
  const text = formatIncidentAlertRu({
    kind: 'true-loop',
    task: 'P0',
    ageMs: 12 * 60 * 1000,
  });
  assert.match(text, /12 минут/);
  assert.match(text, /архитектор/);
});

test('time-guess warning does not claim SLA', () => {
  const w = formatTimeGuessWarningRu('2026-99-99 future line');
  assert.match(w, /SLA по ней не считается/);
});

test('deliberate mutation: ignoring distinct evidence keys misclassifies progress as loop', () => {
  const base = Date.now();
  const results = [
    result('IMPLEMENT', 'P0-FALSE-LIMIT', 'cf66a12f', base),
    result('IMPLEMENT', 'P0-FALSE-LIMIT', '73eaf16a', base + 60000),
    result('IMPLEMENT', 'P0-FALSE-LIMIT', '175777aa', base + 120000),
    result('IMPLEMENT', 'P0-FALSE-LIMIT', 'abc74fbd', base + 180000),
  ];
  assert.equal(classifyIncidentL0({ results, now: base + 200000 }).kind, 'none');
  const tail = results.slice(-4);
  const mutatedBurst = {
    repeat: tail.every((r) => r.type === tail[0].type && r.item === tail[0].item),
  };
  assert.equal(mutatedBurst.repeat, true, 'mutation must falsely detect a loop');
});

test('extractResultEvidenceKey normalizes to seven hex chars', () => {
  assert.equal(
    extractResultEvidenceKey({ raw: 'READY abc74fbde0f2f5bda73c58312566c33250467245' }),
    'abc74fb',
  );
});
