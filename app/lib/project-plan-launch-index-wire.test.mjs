import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html'), 'utf8');

test('index embeds project plan launch bundle and project page', () => {
  assert.match(html, /VABES_PROJECT_PLAN_LAUNCH_START/);
  assert.match(html, /VabesProjectPlanLaunch/);
  assert.match(html, /id="s-project"/);
  assert.match(html, /id="projectWorkspace"/);
  assert.match(html, /data-sec="project"/);
  assert.match(html, /function renderProjectPage/);
});
