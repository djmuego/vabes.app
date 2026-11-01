import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCyberVabesMascotAsset } from './mascot-cyber-vabes-delivery.mjs';

test('resolveCyberVabesMascotAsset allows rig, engine and parts webp only', () => {
  assert.deepEqual(resolveCyberVabesMascotAsset('/mascot/cyber/vabes/rig.json'), {
    relPath: 'app/mascot/cyber/vabes/rig.json',
    contentType: 'application/json; charset=utf-8',
  });
  assert.deepEqual(resolveCyberVabesMascotAsset('/mascot/cyber/vabes/vabes-puppet.js'), {
    relPath: 'app/mascot/cyber/vabes/vabes-puppet.js',
    contentType: 'text/javascript; charset=utf-8',
  });
  assert.deepEqual(resolveCyberVabesMascotAsset('/mascot/cyber/vabes/parts/head.webp'), {
    relPath: 'app/mascot/cyber/vabes/parts/head.webp',
    contentType: 'image/webp',
  });
});

test('resolveCyberVabesMascotAsset rejects traversal and non-allowlisted paths', () => {
  for (const pathname of [
    '/mascot/cyber/vabes/../rig.json',
    '/mascot/cyber/vabes/parts/../rig.json',
    '/mascot/cyber/vabes/preview.html',
    '/mascot/cyber/vabes/parts/head.png',
    '/mascot/cyber/other/rig.json',
    '/mascot/cyber/vabes/parts/',
  ]) assert.equal(resolveCyberVabesMascotAsset(pathname), null);
});

test('deliberate mutation: parts png must stay blocked', () => {
  assert.equal(resolveCyberVabesMascotAsset('/mascot/cyber/vabes/parts/head.png'), null);
});
