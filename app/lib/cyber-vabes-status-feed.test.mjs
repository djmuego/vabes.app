import test from 'node:test';
import assert from 'node:assert/strict';
import {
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

test('deliberate mutation: empty text rows must not emit', () => {
  const { emits } = diffCyberStatusFeed({
    feed: [{ t: 1, n: 1, type: 'IDLE', text: '   ' }],
    seenKeys: new Set(),
  });
  assert.equal(emits.length, 0);
});
