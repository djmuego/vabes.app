import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceCyberStatusFeed,
  cyberStatusFeedRowKey,
  diffCyberStatusFeed,
} from './cyber-vabes-status-feed.mjs';

test('diffCyberStatusFeed emits only unseen rows', () => {
  const feed = [
    { t: 1, n: 1002, type: 'IMPLEMENT', text: 'CLAIM K W91 files: a.mjs' },
    { t: 2, n: 1002, type: 'IMPLEMENT', text: 'READY FOR REVIEW cursor/W91 abc reviewer: Codex' },
  ];
  const first = diffCyberStatusFeed({ feed, seenKeys: new Set() });
  assert.equal(first.emits.length, 2);
  const second = diffCyberStatusFeed({ feed, seenKeys: first.seenKeys });
  assert.equal(second.emits.length, 0);
});

test('cyberStatusFeedRowKey is stable for duplicate detection', () => {
  const row = { t: 5, n: 1, type: 'REVIEW', text: 'ARCHITECT DECISION: GO' };
  assert.equal(cyberStatusFeedRowKey(row), cyberStatusFeedRowKey({ ...row }));
});

test('advanceCyberStatusFeed baselines first non-empty snapshot silently', () => {
  const feed = [
    { t: 1, n: 1002, type: 'IMPLEMENT', text: 'npm test 406/406 passed' },
    { t: 2, n: 1002, type: 'REVIEW', text: 'ARCHITECT DECISION W91: GO' },
  ];
  const first = advanceCyberStatusFeed({ feed, seenKeys: new Set(), baselined: false });
  assert.equal(first.emits.length, 0);
  assert.equal(first.baselined, true);
  assert.equal(first.seenKeys.size, 2);
  const second = advanceCyberStatusFeed({
    feed: [...feed, { t: 3, n: 1002, type: 'IDLE', text: 'CLAIM K W91 files: a.mjs' }],
    seenKeys: first.seenKeys,
    baselined: first.baselined,
  });
  assert.equal(second.emits.length, 1);
  assert.equal(second.emits[0].line, 'CLAIM K W91 files: a.mjs');
});

test('advanceCyberStatusFeed ignores empty feed until first non-empty baseline', () => {
  const empty = advanceCyberStatusFeed({ feed: [], seenKeys: new Set(), baselined: false });
  assert.equal(empty.baselined, false);
  const baseline = advanceCyberStatusFeed({
    feed: [{ t: 1, n: 1, type: 'REVIEW', text: 'ARCHITECT DECISION: GO' }],
    seenKeys: empty.seenKeys,
    baselined: empty.baselined,
  });
  assert.equal(baseline.emits.length, 0);
  assert.equal(baseline.baselined, true);
});

test('deliberate mutation: empty text rows must not emit', () => {
  const { emits } = diffCyberStatusFeed({
    feed: [{ t: 1, n: 1, type: 'IDLE', text: '   ' }],
    seenKeys: new Set(),
  });
  assert.equal(emits.length, 0);
});
