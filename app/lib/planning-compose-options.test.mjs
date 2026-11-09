import test from 'node:test';
import assert from 'node:assert/strict';
import {
  loadPlanningHeroes,
  resolveProjectPlanningHeroId,
  PROJECT_ARCHITECT_THREAD_ID,
} from './planning-compose-options.mjs';

test('resolveProjectPlanningHeroId prefers modules.json planningHero', () => {
  assert.equal(
    resolveProjectPlanningHeroId({
      projectKey: 'demo',
      modules: { planningHero: '05-evi' },
    }),
    '05-evi',
  );
});

test('resolveProjectPlanningHeroId falls back to project key alias', () => {
  assert.equal(resolveProjectPlanningHeroId({ projectKey: 'luna' }), '06-sofa');
  assert.equal(resolveProjectPlanningHeroId({ projectKey: 'webmoon' }), '03-ada');
});

test('loadPlanningHeroes returns project hero only without extra saved threads', () => {
  const heroes = loadPlanningHeroes({
    projectKey: 'vabes',
    focusKey: 'vabes',
    saved: [
      { id: '05-evi', heroId: '05-evi' },
      { id: PROJECT_ARCHITECT_THREAD_ID, heroId: '01-vabes' },
    ],
  });
  assert.deepEqual(
    heroes.map((h) => h.id),
    ['01-vabes'],
  );
});

test('loadPlanningHeroes ignores legacy extra saved threads', () => {
  const heroes = loadPlanningHeroes({
    projectKey: 'webmoon',
    saved: [
      { id: 'custom-task', heroId: '01-vabes', userCreated: true },
      { id: PROJECT_ARCHITECT_THREAD_ID, heroId: '03-ada' },
    ],
  });
  assert.deepEqual(heroes.map((h) => h.id), ['03-ada']);
});
