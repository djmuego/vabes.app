import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('./home-energy-pipeline.js', import.meta.url), 'utf8');

function makePipeline(options = {}) {
  const context = { globalThis: {} };
  vm.runInNewContext(source, context, { filename: 'home-energy-pipeline.js' });
  return context.globalThis.VabesEnergyPipeline.create(options);
}

test('runs transfer, processing, return, and acknowledgement in order with one delivery', () => {
  const stages = [];
  const delivered = [];
  const pipeline = makePipeline({
    onStage: (stage) => stages.push(stage && stage.phase),
    onDeliver: (event, now) => delivered.push([event.id, now]),
  });
  const event = { id: 'a' };

  assert.equal(pipeline.enqueue(event, 10), true);
  assert.equal(pipeline.read().phase, 'transfer');
  pipeline.tick(659);
  assert.equal(pipeline.read().phase, 'transfer');
  pipeline.tick(660);
  assert.equal(pipeline.read().phase, 'processing');
  pipeline.tick(1559);
  assert.equal(pipeline.read().phase, 'processing');
  pipeline.tick(1560);
  assert.equal(pipeline.read().phase, 'return');
  pipeline.tick(2159);
  assert.equal(pipeline.read().phase, 'return');
  assert.deepEqual(delivered, []);
  pipeline.tick(2160);
  assert.equal(pipeline.read().phase, 'acknowledged');
  assert.deepEqual(delivered, [['a', 2160]]);
  pipeline.tick(2909);
  assert.equal(pipeline.read().phase, 'acknowledged');
  pipeline.tick(2910);
  pipeline.tick(9000);
  assert.equal(pipeline.read().phase, null);
  assert.deepEqual(delivered, [['a', 2160]]);
  assert.deepEqual(stages.slice(0, 5), ['transfer', 'transfer', 'processing', 'processing', 'return']);
  assert.equal(stages.includes('acknowledged'), true);
});

test('ignores duplicate current and recently completed event ids', () => {
  const delivered = [];
  const pipeline = makePipeline({ onDeliver: (event) => delivered.push(event.id) });
  const event = { id: 'same' };
  assert.equal(pipeline.enqueue(event, 0), true);
  assert.equal(pipeline.enqueue({ id: 'same' }, 1), false);
  pipeline.tick(650);
  pipeline.tick(1550);
  assert.equal(pipeline.read().phase, 'return');
  pipeline.tick(2150);
  pipeline.tick(2900);
  assert.equal(pipeline.enqueue({ id: 'same' }, 2901), false);
  assert.deepEqual(delivered, ['same']);
});

test('bounds the waiting queue and starts each accepted event after acknowledgement', () => {
  const delivered = [];
  const stages = [];
  const pipeline = makePipeline({
    maxQueue: 2,
    onStage: (stage) => stages.push(stage && [stage.phase, stage.event.id]),
    onDeliver: (event) => delivered.push(event.id),
  });
  assert.equal(pipeline.enqueue({ id: 'first' }, 0), true);
  assert.equal(pipeline.enqueue({ id: 'second' }, 1), true);
  assert.equal(pipeline.enqueue({ id: 'third' }, 2), true);
  assert.equal(pipeline.enqueue({ id: 'overflow' }, 3), false);
  assert.equal(pipeline.read().queued, 2);

  pipeline.tick(650);
  pipeline.tick(1550);
  pipeline.tick(2150);
  assert.deepEqual(delivered, ['first']);
  pipeline.tick(2900);
  assert.equal(pipeline.read().event.id, 'second');
  assert.equal(pipeline.read().phase, 'transfer');
  assert.deepEqual(delivered, ['first']);
  assert.equal(stages.some((stage) => stage && stage[0] === 'transfer' && stage[1] === 'second'), true);
});

test('inactive ticks cancel active and queued visuals without later delivery', () => {
  const delivered = [];
  const stages = [];
  const pipeline = makePipeline({
    onStage: (stage) => stages.push(stage && stage.phase),
    onDeliver: (event) => delivered.push(event.id),
  });
  pipeline.enqueue({ id: 'active' }, 0);
  pipeline.enqueue({ id: 'queued' }, 1);
  pipeline.tick(700, false);
  assert.equal(pipeline.read().phase, null);
  pipeline.tick(5000, true);
  assert.deepEqual(delivered, []);
  assert.equal(pipeline.read().phase, null);
  assert.equal(stages.at(-1), null);
  assert.equal(pipeline.enqueue({ id: 'active' }, 5001), false);
});

test('large time jumps advance only one boundary per tick', () => {
  const delivered = [];
  const pipeline = makePipeline({ onDeliver: (event) => delivered.push(event.id) });
  pipeline.enqueue({ id: 'one' }, 0);
  pipeline.enqueue({ id: 'two' }, 1);
  pipeline.tick(100000);
  assert.equal(pipeline.read().phase, 'processing');
  assert.deepEqual(delivered, []);
  pipeline.tick(200000);
  assert.equal(pipeline.read().phase, 'return');
  assert.deepEqual(delivered, []);
  pipeline.tick(300000);
  assert.equal(pipeline.read().phase, 'acknowledged');
  assert.deepEqual(delivered, ['one']);
  pipeline.tick(400000);
  assert.equal(pipeline.read().event.id, 'two');
  assert.equal(pipeline.read().phase, 'transfer');
  assert.deepEqual(delivered, ['one']);
});



test('a direct sphere connection begins at processing and still returns once to the architect', () => {
  const delivered = [];
  const pipeline = makePipeline({ onDeliver: event => delivered.push(event.id) });
  pipeline.enqueue({ id: 'direct-sphere', enteredSphere: true }, 0);
  assert.equal(pipeline.read().phase, 'processing');
  pipeline.tick(900);
  assert.equal(pipeline.read().phase, 'return');
  assert.equal(delivered.length, 0);
  pipeline.tick(1500);
  assert.equal(pipeline.read().phase, 'acknowledged');
  assert.deepEqual(delivered, ['direct-sphere']);
});
