import test from 'node:test';
import assert from 'node:assert/strict';
import { createCitySignalTracker } from '../src/live/citySignals.ts';

const projectId = 'project:vabes';
const frame = (value, status = 'idle', at = 1, type = 'DONE') => ({
  projects: [{id: projectId, readiness: value}],
  lanes: [{id:'lane:1', parentId:projectId, status:{key:status}, inIteration:status==='working', last:{at,type}}],
});

test('only fresh evidence generates work, handoff and milestone signals', () => {
  const observe = createCitySignalTracker();
  assert.deepEqual(observe(frame(40), false), []);
  assert.deepEqual(observe(frame(40), true), []);
  assert.deepEqual(observe(frame(40,'working'), true), [{projectId,kind:'work'}]);
  assert.deepEqual(observe(frame(40,'working'), true), []);
  assert.deepEqual(observe(frame(40,'idle',2,'REVIEW'), true), [{projectId,kind:'handoff'}]);
  assert.deepEqual(observe(frame(69,'idle',2,'REVIEW'), true), [{projectId,kind:'progress'}]);
  assert.deepEqual(observe(frame(100,'idle',2,'REVIEW'), true), [{projectId,kind:'complete'}]);
  assert.deepEqual(observe(frame(100,'idle',2,'REVIEW'), true), []);
});

test('a genuine blocker wins the current poll; reconnect or initial 100 percent do not replay', () => {
  const observe = createCitySignalTracker();
  assert.deepEqual(observe(frame(94,'working'), true), []);
  assert.deepEqual(observe(frame(98,'help',2,'BLOCKED'), true), [{projectId,kind:'alert'}]);
  assert.deepEqual(observe(frame(98,'help',2,'BLOCKED'), true), []);
  assert.deepEqual(observe(frame(98,'help',2,'BLOCKED'), false), []);
  assert.deepEqual(observe(frame(100,'help',2,'BLOCKED'), true), []);
});

test('only explicit new fix and deploy records produce those captions', () => {
  const observe = createCitySignalTracker();
  assert.deepEqual(observe(frame(40), true), []);
  assert.deepEqual(observe(frame(40,'working',2,'FIXED'), true), [{projectId,kind:'fixed'}]);
  assert.deepEqual(observe(frame(41,'working',3,'DEPLOYED'), true), [{projectId,kind:'deployed'}]);
  assert.deepEqual(observe(frame(41,'working',3,'DEPLOYED'), true), []);
  assert.deepEqual(observe(frame(41,'idle',4,'RELEASE'), true), [{projectId,kind:'handoff'}]);
});
