import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const htmlPath = path.join(process.cwd(), 'app', 'index.html');
const start = '<!-- VABES_PROJECT_PLAN_LAUNCH_START -->';
const end = '<!-- VABES_PROJECT_PLAN_LAUNCH_END -->';

test('embedded project plan bundle defines planning compose constants', () => {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const i0 = html.indexOf(start);
  const i1 = html.indexOf(end);
  assert.ok(i0 >= 0 && i1 > i0, 'embed markers missing');
  const chunk = html.slice(i0, i1);
  for (const sym of [
    'PLANNING_SUPERHEROES',
    'PLANNING_ARCHITECT_CHANNELS',
    'PLANNING_EXECUTOR_POWER',
    'PLANNING_DEFAULT_HERO_ID',
    'renderPlanningPanel',
  ]) {
    assert.match(chunk, new RegExp(`\\b${sym}\\b`), `missing ${sym} in embed`);
  }
});
