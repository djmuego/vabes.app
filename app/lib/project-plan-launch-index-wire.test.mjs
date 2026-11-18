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
  assert.match(html, /data-nav-aliases="home,project"/);
  assert.doesNotMatch(html, /<a\b[^>]*\bdata-sec="project"/);
  assert.match(html, /function renderProjectPage/);
  assert.match(html, /function openProjectWorkspace/);
  assert.match(html, /data-project-open/);
  assert.match(html, /\[data-project-select\]/);
});

test('index includes tablet breakpoint styles for project workspace', () => {
  assert.match(html, /@media\(max-width:1024px\)\{[\s\S]*\.ppl-workspace-layout,body\.project-drilldown \.ppl-workspace-layout/);
  assert.match(html, /\.ppl-planning:not\(\.ppl-planning--chats-vsc\) \.ppl-planning-layout\{grid-template-columns:minmax\(0,1fr\)/);
});

test('project hub plan loader does not recurse into renderProjectPage unconditionally', () => {
  assert.match(html, /function projectListPlansPending/);
  assert.doesNotMatch(
    html,
    /async function loadProjectListPlans\(\)\{[\s\S]*?if\(SEC==='project'&&!PROJECT_FOCUS_KEY\)renderProjectPage\(\);\s*\}/,
    'loadProjectListPlans must not always call renderProjectPage at the end',
  );
  assert.match(html, /if\(updated&&SEC==='project'&&!PROJECT_FOCUS_KEY\)renderProjectPage\(\)/);
  assert.match(html, /if\(projectListPlansPending\(\)\)void loadProjectListPlans\(\)/);
  assert.match(html, /function projectListPlanFetched/);
  assert.match(html, /if\(projectListPlanFetched\(k\)\)return/);
});
