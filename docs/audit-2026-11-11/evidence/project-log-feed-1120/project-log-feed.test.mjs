import assert from 'node:assert/strict';
import test from 'node:test';
import { projectLogFeed } from './project-log-feed.mjs';

const status = {
  projects: [{ key: 'vabes' }, { key: 'other' }],
  lanes: [
    { n: 16, key: 'vabes', project: 'Vabes' },
    { n: 1002, key: 'vabes', project: 'Vabes' },
    { n: 1, key: 'other', project: 'Vabes' },
  ],
  projectRegistry: { projects: [{ key: 'vabes', cycles: [
    { n: 16, folder: 'D:\\Project\\Vabes\\loop' },
    { n: 1002, folder: 'd:/project/vabes/loop' },
  ] }] },
  feed: [],
};
const sample = { n: 16, t: 100, k: 1, project: 'Vabes', type: 'AUDIT', exit: 0 };

test('empty available feed differs from a missing snapshot or project', () => {
  assert.deepEqual(projectLogFeed(status, 'vabes'), { state: 'available', entries: [] });
  assert.deepEqual(projectLogFeed(status, 'absent'), { state: 'unavailable', entries: [] });
  assert.deepEqual(projectLogFeed({ ...status, feed: null }, 'vabes'), { state: 'unavailable', entries: [] });
});

test('project key and cycle membership isolate same-named projects and omit raw details', () => {
  const feed = [
    { ...sample, n: 1 },
    { ...sample, key: 'other' },
    { ...sample, project: 'Wrong name' },
    { ...sample, t: 0 },
    { ...sample, raw: 'private trace', text: 'private error', item: 'private task' },
  ];
  assert.deepEqual(projectLogFeed({ ...status, feed }, 'vabes').entries, [
    { projectKey: 'vabes', cycle: 16, at: 100, source: 'cycle', kind: 'AUDIT', severity: 'info' },
  ]);
});

test('duplicate registrations yield one event while either cycle can be selected', () => {
  const feed = [sample, { ...sample, n: 1002 }];
  assert.equal(projectLogFeed({ ...status, feed }, 'vabes').entries.length, 1);
  assert.equal(projectLogFeed({ ...status, feed }, 'vabes', { cycle: 1002 }).entries[0].cycle, 1002);
});

test('order and severity filters follow observable events', () => {
  const feed = [
    sample, { ...sample, t: 300, type: 'BLOCKED' },
    { ...sample, t: 200, type: 'opaque private label', timeout: true },
  ];
  assert.deepEqual(projectLogFeed({ ...status, feed }, 'vabes').entries.map(row => row.kind),
    ['BLOCKED', 'OTHER', 'AUDIT']);
  assert.deepEqual(projectLogFeed({ ...status, feed }, 'vabes', { severity: 'error' }).entries.map(row => row.at), [200]);
});
