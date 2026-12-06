import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';
import {
  normalizeLibraryQuery, searchLibraryApprovedView, buildLibrarySearchContext,
  LIBRARY_EXCERPT_LIMIT, LIBRARY_PACKET_LIMIT,
} from './library-search-context.mjs';

const entry = (id, extra = {}) => ({
  id, pinnedRef: 'v1.2.3', title: 'Local library', purpose: 'Build a project',
  description: 'Approved reference metadata', type: 'method',
  sourceUrl: 'https://example.invalid/reference', license: 'MIT', ...extra,
});
const view = (entries) => ({ audience: 'learners', entries, stacks: [], empty: !entries.length });
const refs = (records) => records.map(({ id, pinnedRef }) => ({ id, pinnedRef }));
const search = (entries, query) => searchLibraryApprovedView({ view: view(entries), query });
const context = (entries, options = {}) => buildLibrarySearchContext({ view: view(entries), query: 'library', ...options });

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

function assertBudget(packet) {
  const serialized = JSON.stringify(packet);
  assert.equal(packet.manifest.characters, serialized.length);
  assert.equal(packet.manifest.estimatedTokens, Math.ceil(serialized.length / 4));
  assert.match(packet.manifest.tokenEstimateMethod, /not exact/);
  assert.ok(serialized.length <= packet.manifest.limits.packetCharacters);
  const metadataSize = packet.entries.reduce((sum, row) => sum + Object.values(row.metadata).reduce((n, value) => n + value.length, 0), 0);
  assert.equal(packet.manifest.excerptCharacters, metadataSize);
  assert.ok(metadataSize <= packet.manifest.limits.excerptCharacters);
  assert.deepEqual(refs(packet.manifest.included), refs(packet.entries));
  packet.entries.forEach((row, i) => assert.deepEqual(packet.manifest.included[i].fields, Object.keys(row.metadata)));
}

test('exact ID outranks exact title and token coverage with explicit match reasons', () => {
  const rows = [
    entry('z', { title: 'alpha', description: 'alpha alpha' }),
    entry('alpha', { title: 'Other title' }),
    entry('a', { title: 'alpha reference', description: 'alpha' }),
  ];
  const result = search(rows, 'ALPHA');
  assert.deepEqual(result.map((row) => row.id), ['alpha', 'z', 'a']);
  assert.deepEqual(result[0].reasons, ['exact-id', 'token-match']);
  assert.deepEqual(result[1].reasons, ['exact-title', 'token-match']);
  assert.deepEqual(result[2].matchedFields, ['title', 'description']);
});

test('normalization covers Unicode, case, whitespace and Russian yo without rewriting display', () => {
  const title = 'Ёлка и cafe\u0301';
  assert.equal(normalizeLibraryQuery('  Е\u0308ЛКА\tИ\nＣＡＦÉ  '), 'елка и café');
  const result = search([entry('unchanged-ID', { title, pinnedRef: 'Release-Ё-1.0+Build' })], 'ЕЛКА И CAFÉ');
  assert.equal(result.length, 1);
  assert.equal(result[0].title, title);
  assert.equal(result[0].pinnedRef, 'Release-Ё-1.0+Build');
  assert.ok(result[0].reasons.includes('exact-title'));
});

test('token coverage outranks partial matches; punctuation and duplicate tokens are stable', () => {
  const result = search([
    entry('a', { title: 'menu', purpose: 'Build navigation' }),
    entry('b', { title: 'menu project' }),
    entry('c', { title: 'irrelevant' }),
  ], 'menu, project menu');
  assert.deepEqual(result.map((row) => row.id), ['b', 'a', 'c']);
  assert.equal(result[0].tokenMatches, 2);
  assert.deepEqual(result[0].matchedTokens, ['menu', 'project']);
  assert.equal(search([entry('pkg/name-1.2')], 'pkg/name-1.2')[0].reasons[0], 'exact-id');
});

test('ties are independent of source order and preserve distinct pinned versions', () => {
  const rows = [entry('b'), entry('a', { pinnedRef: 'v2' }), entry('a', { pinnedRef: 'v1' })];
  const forward = search(rows, 'library');
  assert.deepEqual(forward, search([...rows].reverse(), 'library'));
  assert.deepEqual(refs(forward), [
    { id: 'a', pinnedRef: 'v1' }, { id: 'a', pinnedRef: 'v2' }, { id: 'b', pinnedRef: 'v1.2.3' },
  ]);
  const packet = context(rows);
  assert.deepEqual(refs(packet.entries), refs(forward));
  assertBudget(packet);
});

test('empty view, blank query and no matches produce honest empty packets', () => {
  for (const [rows, query] of [[[], 'library'], [[entry('a')], '   '], [[entry('a')], 'missing']]) {
    assert.deepEqual(search(rows, query), []);
    const packet = context(rows, { query });
    assert.deepEqual(packet.entries, []);
    assert.deepEqual(packet.manifest.omitted, []);
    assertBudget(packet);
  }
});

test('only approved-view entries are eligible; selection cannot inject absent or stale records', () => {
  const approved = entry('public');
  const rejected = entry('rejected', { status: 'quarantine', description: 'private-body-marker' });
  const snapshot = { ...view([approved, rejected]), rejected: [entry('outside')] };
  assert.deepEqual(searchLibraryApprovedView({ view: snapshot, query: 'library' }).map((row) => row.id), ['public']);
  const packet = buildLibrarySearchContext({ view: snapshot, query: 'library', selected: [
    { id: 'public', pinnedRef: 'v1.2.3', description: 'injected-body-marker' },
    { id: 'rejected', pinnedRef: 'v1.2.3' },
    { id: 'outside', pinnedRef: 'v1.2.3' },
    { id: 'public', pinnedRef: 'old' },
  ] });
  assert.deepEqual(refs(packet.entries), refs([approved]));
  assert.equal(packet.manifest.omitted.length, 3);
  assert.ok(packet.manifest.omitted.every((row) => row.reason === 'not-in-approved-view'));
  assert.doesNotMatch(JSON.stringify(packet), /private-body-marker|injected-body-marker/);
  assertBudget(packet);
});

test('selection is pinned, deduplicated and ranked; unmatched and unselected rows are explicit', () => {
  const rows = [entry('b'), entry('a'), entry('c', { title: 'unrelated' })];
  const packet = context(rows, { selected: [refs(rows)[0], refs(rows)[0], refs(rows)[2]] });
  assert.deepEqual(packet.entries.map((row) => row.id), ['b']);
  assert.deepEqual(packet.manifest.omitted, [
    { ...refs(rows)[2], reason: 'not-matched' }, { ...refs(rows)[1], reason: 'not-selected' },
  ]);
  const empty = context(rows, { selected: [] });
  assert.deepEqual(empty.entries, []);
  assert.deepEqual(empty.manifest.omitted.map((row) => row.reason), ['not-selected', 'not-selected']);
});

test('public field allowlist excludes raw, audit and executable metadata', () => {
  const packet = context([entry('a', {
    audit: 'private-audit-marker', body: 'raw-body-marker', filePath: 'local-path-marker',
    disableCommand: 'executable-marker', nested: { value: 'nested-marker' },
  })]);
  assert.doesNotMatch(JSON.stringify(packet), /private-audit-marker|raw-body-marker|local-path-marker|executable-marker|nested-marker/);
  assert.equal(packet.contentTrust, 'untrusted-library-metadata');
  assertBudget(packet);
});

test('aggregate metadata is capped at 8000 with per-field truncation and omitted records', () => {
  const packet = context([entry('a', { description: 'я'.repeat(10_000) }), entry('b')]);
  assert.equal(packet.manifest.excerptCharacters, LIBRARY_EXCERPT_LIMIT);
  assert.equal(packet.entries.length, 1);
  const truncation = packet.manifest.included[0].truncated.find((row) => row.field === 'description');
  assert.equal(truncation.originalCharacters, 10_000);
  assert.equal(truncation.includedCharacters, packet.entries[0].metadata.description.length);
  assert.deepEqual(packet.manifest.omitted, [{ id: 'b', pinnedRef: 'v1.2.3', reason: 'excerpt-budget' }]);
  assertBudget(packet);
});

test('smaller excerpt budgets and surrogate pairs never yield broken text', () => {
  const packet = context([entry('a', { title: '😀😀', description: 'library' })], { maxExcerptChars: 3 });
  assert.equal(packet.entries[0].metadata.title, '😀');
  assertBudget(packet);
  const zero = context([entry('a')], { maxExcerptChars: 0 });
  assert.deepEqual(zero.entries, []);
  assert.equal(zero.manifest.omitted[0].reason, 'excerpt-budget');
  assertBudget(zero);
});

test('20000 ceiling counts JSON escaping, query, refs and manifest; overflow remains explicit', () => {
  const packet = context([entry('a', { description: '\u0000'.repeat(8_000) })]);
  assert.deepEqual(packet.entries, []);
  assert.deepEqual(packet.manifest.omitted, [{ id: 'a', pinnedRef: 'v1.2.3', reason: 'packet-budget' }]);
  assert.ok(JSON.stringify(packet).length <= LIBRARY_PACKET_LIMIT);
  assertBudget(packet);
  const rows = Array.from({ length: 30 }, (_, i) => entry(`row-${i}`));
  const small = context(rows, { maxPacketChars: 4_000 });
  assert.ok(small.entries.length > 0 && small.entries.length < rows.length);
  assert.equal(small.entries.length + small.manifest.omitted.length, rows.length);
  assertBudget(small);
});

test('oversized query or omission ledger fails explicitly instead of violating the cap', () => {
  assert.throws(() => context([], { query: 'q'.repeat(20_000) }), /packet budget/);
  assert.throws(() => context([], { selected: [{ id: 'x'.repeat(20_000), pinnedRef: 'v1' }] }), /packet budget/);
  assert.throws(() => context([], { maxPacketChars: 0 }), /packet budget/);
  for (const maxExcerptChars of [-1, 8_001, NaN, Infinity, 1.5]) {
    assert.throws(() => context([], { maxExcerptChars }), RangeError);
  }
  assert.throws(() => context([], { maxPacketChars: 20_001 }), RangeError);
});

test('missing pins, duplicate identities and malformed inputs fail closed', () => {
  assert.throws(() => search([entry('a', { pinnedRef: '' })], 'library'), /stable IDs/);
  assert.throws(() => search([entry('a'), entry('a')], 'library'), /Duplicate/);
  assert.throws(() => searchLibraryApprovedView({ view: { entries: [] }, query: 'library' }), /approved Library view/);
  assert.throws(() => normalizeLibraryQuery(null), TypeError);
  assert.throws(() => search([entry('a', { title: {} })], 'library'), /metadata field/);
  assert.throws(() => context([], { selected: {} }), /selected/);
  assert.throws(() => context([], { selected: [{ id: 'a' }] }), /pinned ref/);
});

test('frozen source snapshots and selections remain unchanged; results share no mutable source objects', () => {
  const snapshot = freeze(view([entry('b'), entry('a', { description: 'x'.repeat(9_000) })]));
  const selection = freeze(refs(snapshot.entries));
  const before = JSON.stringify(snapshot);
  const first = buildLibrarySearchContext({ view: snapshot, query: 'library', selected: selection });
  assert.equal(JSON.stringify(snapshot), before);
  assert.deepEqual(first, buildLibrarySearchContext({ view: snapshot, query: 'library', selected: selection }));
  first.entries[0].metadata.title = 'changed';
  assert.equal(JSON.stringify(snapshot), before);
});

test('pure module executes without filesystem, network, process, loader or timer capabilities', () => {
  // Reading the module is test setup only. Production functions execute inside
  // a capability-free VM, with explicit traps for accidental I/O attempts.
  const source = readFileSync(new URL('./library-search-context.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /\bimport\s*(?:[({*]|['"])/u);
  let attempts = 0;
  const denied = () => { attempts++; throw new Error('I/O forbidden'); };
  const sandbox = {
    fetch: denied, require: denied, XMLHttpRequest: denied, WebSocket: denied,
    setTimeout: denied, setInterval: denied,
    fs: new Proxy({}, { get: denied }), process: new Proxy({}, { get: denied }),
    input: freeze(view([entry('a')])),
  };
  const result = vm.runInNewContext(source.replace(/^export /gm, '') +
    '\nJSON.stringify(buildLibrarySearchContext({view: input, query: "library"}));',
  sandbox, { timeout: 1_000, contextCodeGeneration: { strings: false, wasm: false } });
  assert.equal(attempts, 0);
  const packet = JSON.parse(result);
  assert.equal(packet.entries[0].id, 'a');
  assertBudget(packet);
});
