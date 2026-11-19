import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function submitProjectPlanningSection() {
  const start = html.indexOf('async function submitProjectPlanningMessage(');
  const end = html.indexOf('function parseRouteHash(', start);
  assert.ok(start >= 0 && end > start, 'submitProjectPlanningMessage');
  return html.slice(start, end);
}

test('submitProjectPlanningMessage passes call origin via and voice from voiceTurn to /api/owl', () => {
  const section = submitProjectPlanningSection();
  assert.match(section, /const voiceTurn=voiceRequestCall&&voiceRequestCall===CHATS_VOICE_CALL\?captureChatsVoiceTurn/);
  const requestLine = section.match(/requestPlanningOwlChat\(\{[^}]+\}\)/s);
  assert.ok(requestLine, 'requestPlanningOwlChat body');
  assert.match(requestLine[0], /via:voiceTurn\?'voice':'chat'/);
  assert.match(requestLine[0], /voice:!!voiceTurn/);
});