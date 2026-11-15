import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLayout, SIZE } from '../src/layout/galaxyLayout.ts';

const projects = ['luna', 'redhub', 'pulsatoria', 'webmoon'].map((key, index) => ({
  id: `project:${key}`,
  key,
  laneIds: [`lane:${index * 2 + 1}`, `lane:${index * 2 + 2}`],
}));
const view = {
  hub: { laneIds: [] },
  projects,
  lanes: projects.flatMap((project) => project.laneIds.map((id) => ({ id }))),
};

for (const compact of [false, true]) {
  test(`project teams start 16px below their own cards (${compact ? 'compact' : 'desktop'})`, () => {
    const positions = computeLayout(view, new Set(projects.map((project) => project.id)), compact);
    for (const project of projects) {
      const first = positions[project.laneIds[0]];
      const second = positions[project.laneIds[1]];
      assert.equal(first.x, positions[project.id].x);
      assert.equal(first.y - (positions[project.id].y + SIZE.project.h), 16);
      assert.equal(second.y - (first.y + SIZE.lane.h), 10);
    }
  });
}
