import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { projectConnectorStatus } from './connector-status-projection.mjs';

const index = fs.readFileSync(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');
const source = index.match(/function renderHeaderConnectorStatusHTML\(\)\{[\s\S]*?\r?\n\}\r?\nfunction refreshHeaderPowerMetrics\(/)?.[0]
  .replace(/\r?\nfunction refreshHeaderPowerMetrics\($/, '');
assert.ok(source, 'Power connector renderer exists in the dashboard');

function render(connectorStatus, mcp) {
  const context = { D: { connectorStatus, mcp }, esc: (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;') };
  vm.runInNewContext(`${source}; globalThis.render = renderHeaderConnectorStatusHTML`, context);
  return context.render();
}

test('Power reports discovered tool mismatch without claiming a successful board read', () => {
  const status = projectConnectorStatus({ mcp: { enabled: true, servers: [{ id: 'vibes-app', label: 'Vabes', locality: 'builtin', state: 'running', toolCount: 7 }] } });
  const html = render(status);
  assert.match(html, /MCP · 7\/9 инструментов/);
  assert.match(html, /чтение табло не проверено/);
  assert.match(html, /CLI · без проверки авторизации и лимитов/);
  assert.ok(index.includes('${renderHeaderConnectorStatusHTML()}'), 'Power contains the status section');
});

test('Power can show the existing MCP snapshot before the monitor exposes the new projection', () => {
  const html = render(undefined, { enabled: true, servers: [{ id: 'vibes-app', label: 'Vabes', locality: 'builtin', state: 'running', toolCount: 7 }] });
  assert.match(html, /MCP · 7\/9 инструментов/);
  assert.match(html, /чтение табло не проверено/);
});

test('Power escapes connector labels and does not turn missing data green', () => {
  const status = projectConnectorStatus({ mcp: { enabled: false, servers: [{ id: 'vibes-app', label: '<script>', state: 'running', toolCount: 9 }] } });
  const html = render(status);
  assert.match(html, /MCP · выключен/);
  assert.match(html, /&lt;script>/);
  assert.doesNotMatch(html, /<script>/);
});
