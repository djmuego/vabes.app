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
  assert.match(html, /data-sec="home"[\s\S]*?aria-label="Проекты"/);
  assert.doesNotMatch(html, /data-sec="home"[\s\S]*?<span class="lb">Главная<\/span>/);
  assert.match(html, /nv--icon-only/);
  assert.match(html, /id="navHome"/);
  const sideStart = html.indexOf('id="sideMain"');
  const sideEnd = html.indexOf('class="topnav-aside"', sideStart);
  assert.ok(sideStart >= 0 && sideEnd > sideStart, 'top nav block');
  const side = html.slice(sideStart, sideEnd);
  const homeAt = side.indexOf('id="navHome"');
  const hubAt = side.indexOf('id="navHub"');
  assert.ok(homeAt >= 0 && hubAt > homeAt, 'projects icon is first; hub is second');
  assert.ok(side.indexOf('data-hub-link') > hubAt, 'hub uses explicit galaxy link only');
});

test('header clock under brand; system sensors in nav aside', () => {
  const brandStart = html.indexOf('id="brandHome"');
  const brandEnd = html.indexOf('</a>', brandStart);
  const brand = html.slice(brandStart, brandEnd);
  assert.match(brand, /id="clock"/);
  assert.match(brand, /brand-clock/);
  const asideStart = html.indexOf('class="topnav-aside"');
  const asideEnd = html.indexOf('</div>', asideStart);
  const aside = html.slice(asideStart, asideStart + 480);
  assert.match(aside, /id="headerSystemSensors"/);
  assert.doesNotMatch(aside, /id="clock"/);
  assert.match(html, /--header-sensor-accent/);
  assert.match(html, /var\(--header-sensor-accent\)/);
});
