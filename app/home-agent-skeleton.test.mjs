import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const skeletonSource = await readFile(new URL('./home-agent-skeleton.js', import.meta.url), 'utf8');
const linkSource = await readFile(new URL('./home-link-anim.js', import.meta.url), 'utf8');

function load() {
  const context = vm.createContext({ globalThis: {} });
  context.globalThis = context;
  vm.runInContext(skeletonSource, context);
  vm.runInContext(linkSource, context);
  return context.globalThis;
}

test('skeleton owns actions; skins are a separate contract', () => {
  const root = load();
  const sk = root.VabesAgentSkeleton;
  assert.equal(sk.action('argue').cue, 'boxing');
  assert.deepEqual([...sk.social], ['argue', 'fun', 'tease', 'dance']);
  assert.ok(sk.skeletonOwns.includes('action'));
  assert.ok(sk.skinOwns.includes('svg'));
  assert.equal(sk.skinSafePose('dance').actionId, 'dance');
  assert.equal(sk.skinSafePose('nope'), null);
});

test('link anim kinds come from skeleton social verbs', () => {
  const root = load();
  assert.equal(root.VabesHomeLinkAnim.normalizeKind('tease').id, 'tease');
  assert.equal(root.VabesHomeLinkAnim.normalizeKind('ghost'), null);
  assert.ok(root.VabesHomeLinkAnim.kindIds.includes('fun'));
});
