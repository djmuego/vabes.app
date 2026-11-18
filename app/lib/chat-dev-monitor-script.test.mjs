import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fs.readFileSync(
  path.join(fileURLToPath(new URL('../..', import.meta.url)), 'tools', 'chat-dev-monitor.ps1'),
  'utf8',
);

test('chat-dev-monitor.ps1 is one hidden-server + same-window tail, no extra consoles', () => {
  assert.match(script, /WindowStyle Hidden/);
  assert.match(script, /tidy-pult\.ps1/);
  assert.match(script, /start-monitor\.ps1/);
  assert.match(script, /loops-monitor-server\.log/);
  assert.match(script, /Get-Content/);
  assert.match(script, /-Wait/);
  assert.doesNotMatch(script, /msedge/i);
  assert.doesNotMatch(script, /start-companion/i);
  assert.doesNotMatch(script, /cmd\.exe/i);
  assert.doesNotMatch(script, /Start-Process\s+powershell/i);
  assert.match(script, /split-pane|Windows Terminal/i);
});
