import test from 'node:test';
import assert from 'node:assert/strict';
import { startBoardStatusTransport } from '../monitor-status-transport-client.mjs';

test('transport sets versions before SSE notices (no duplicate full fetch)', async () => {
  const full = {
    version: '1',
    lanes: [],
    versions: { lanes: 3, projects: 1, events: 1, connectors: 1, diagnostics: 1, ownerQuestions: 1, tokensSummary: 1 },
  };
  let sectionFetches = 0;
  let fullFetches = 0;
  global.fetch = async (url) => {
    const u = String(url);
    if (u.includes('sections=')) {
      sectionFetches++;
      return { ok: true, json: async () => ({ lanes: [{ n: 9 }], versions: { lanes: 4 } }) };
    }
    fullFetches++;
    return { ok: true, json: async () => full };
  };
  global.EventSource = class {
    constructor() {
      queueMicrotask(() => {
        this.onmessage?.({ data: JSON.stringify({ versions: { ...full.versions, lanes: 4 } }) });
      });
    }
    close() {}
  };
  const applies = [];
  const stop = startBoardStatusTransport({
    onApply: async (patch, changed) => {
      applies.push({ changed, patch });
    },
    onError() {},
  });
  await new Promise((r) => setTimeout(r, 10));
  stop();
  assert.equal(fullFetches, 1);
  assert.equal(sectionFetches, 1);
  assert.deepEqual(applies[0].changed, null);
  assert.deepEqual(applies[1].changed, ['lanes']);
});