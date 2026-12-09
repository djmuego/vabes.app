import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bundleMainMascot, stripMainBundle } from '../../tools/bundle-main-mascot.mjs';

const read = (name) => fs.readFileSync(new URL(name, import.meta.url), 'utf8');
const registry = JSON.parse(read('../../brand/agents/team-registry-v01.json'));

test('appearance settings bundle includes nine-hero roster UI and drops owl theme grid', () => {
  const bundled = read('theme-settings.js');
  assert.ok(bundled.includes('vmt-hero-roster'));
  assert.ok(bundled.includes("tr('Герой на табло','Dashboard hero')") || bundled.includes("tr('Герой на табло', 'Dashboard hero')"));
  assert.ok(!bundled.includes('vmt-options'));
  assert.ok(!bundled.includes('Образ совы'));
  assert.equal(bundleMainMascot({ check: true }).changed, false);
});

test('appearance UI source tracks the nine-hero registry roster', () => {
  const ui = read('theme-settings-ui.js');
  assert.ok(ui.includes("roster.dataset.roster = 'nine'"));
  assert.ok(ui.includes('paintHeroThumb'));
  assert.equal(
    [...ui.matchAll(/settings-thumb-/g)].length >= 1,
    true
  );
  assert.deepEqual(
    registry.characters.map((hero) => hero.id).sort(),
    [
      '01-vabes',
      '02-bid',
      '03-ada',
      '04-ori',
      '05-evi',
      '06-sofa',
      '07-pip',
      '08-patch',
      '09-adam',
    ].sort()
  );
  assert.ok(stripMainBundle(read('theme-settings.js')).length === 0);
});
