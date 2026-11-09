import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html'), 'utf8');

test('dashboard home stays on tablo — hub is explicit only', () => {
  assert.match(html, /function goDashboardHome\(\)/);
  assert.match(html, /function normalizeNavSec\(v\)/);
  assert.doesNotMatch(html, /if\(v==='home'\)\{openHubGalaxy\(\);return;\}/);
  assert.doesNotMatch(html, /if\(sec==='home'\)\{openHubGalaxy\(\);return;\}/);
  assert.match(html, /data-hub-link/);
  assert.match(html, /data-nav-aliases="home,project"/);
  assert.match(html, /href="#project"/);
  assert.match(html, /exitProjectToHome\(\)\{clearProjectDrilldownState\(\);goDashboardHome\(\);\}/);
});
