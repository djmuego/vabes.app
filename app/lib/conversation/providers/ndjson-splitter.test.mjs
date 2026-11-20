import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createNdjsonSplitter } from './ndjson-splitter.mjs';

describe('ndjson splitter', () => {
  it('emits complete lines across chunks', () => {
    const lines = [];
    const split = createNdjsonSplitter((l) => lines.push(l));
    split.push('{"a":1}\n{"b":');
    split.push('2}\n');
    assert.deepEqual(lines, ['{"a":1}', '{"b":2}']);
  });

  it('keeps trailing partial until flush', () => {
    const lines = [];
    const split = createNdjsonSplitter((l) => lines.push(l));
    split.push('{"x":');
    assert.equal(lines.length, 0);
    assert.ok(split.pending());
    split.flush();
    assert.deepEqual(lines, ['{"x":']);
  });
});