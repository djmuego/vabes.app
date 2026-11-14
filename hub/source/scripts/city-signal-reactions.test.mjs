import assert from 'node:assert/strict';
import test from 'node:test';
import { citySignalReaction } from '../src/live/citySignalReactions.ts';
import { ACTIONS } from '../src/components/groundCrewMotion.ts';

const heroes = ['01-vabes', '02-bid', '03-ada', '04-ori', '05-evi', '06-sofa', '07-pip', '08-patch', '09-adam'];
const kinds = ['work', 'alert', 'decision', 'progress', 'complete', 'handoff', 'fixed', 'deployed'];

test('real project signals select playable actions for every hero and crew size', () => {
  for (const hero of heroes) for (const kind of kinds) for (const paired of [false, true]) {
    const reaction = citySignalReaction(kind, hero, paired, 'hammer');
    assert.ok(ACTIONS[reaction.action], `${hero}/${kind}/${paired}`);
    assert.equal(reaction.paired && !paired, false);
  }
});

test('completion gives nine distinct pair responses but never requires an unavailable partner', () => {
  const celebrations = heroes.map(hero => citySignalReaction('complete', hero, true, 'hammer'));
  assert.equal(new Set(celebrations.map(reaction => reaction.action)).size, heroes.length);
  assert.ok(celebrations.every(reaction => reaction.paired));
  assert.ok(heroes.every(hero => !citySignalReaction('complete', hero, false, 'hammer').paired));
  assert.ok(heroes.every(hero => citySignalReaction('complete', hero, true, 'hammer', true).action === 'teamCheer'));
});

test('alerts stay protective and a new work signal uses actual assigned work', () => {
  assert.deepEqual(citySignalReaction('alert', '03-ada', true, 'hammer'), { action: 'siteShield', paired: true });
  assert.deepEqual(citySignalReaction('alert', '03-ada', false, 'hammer'), { action: 'inspect', paired: false });
  assert.deepEqual(citySignalReaction('work', '03-ada', false, 'hammer'), { action: 'hammer', paired: false });
  assert.deepEqual(citySignalReaction('work', '03-ada', true, 'hammer'), { action: 'pairCode', paired: true });
});
