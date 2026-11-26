import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { readLocalVoiceConfig } from './voice-local-config.mjs';

const tmp = '/tmp/voice-fixture';

test('env variables win over files', () => {
  const exists = (p) => [
    '/env/python.exe',
    '/env/model.onnx',
    '/env/model.onnx.json',
    '/env/stt.exe',
    path.join('/env/ru', 'am', 'final.mdl'),
  ].includes(p);
  const cfg = readLocalVoiceConfig({
    tmpDir: tmp,
    env: {
      VABES_PILOT_PYTHON: '/env/python.exe',
      VABES_PILOT_MODEL: '/env/model.onnx',
      VABES_STT_PYTHON: '/env/stt.exe',
      VABES_STT_MODEL_RU: '/env/ru',
    },
    fileExists: exists,
    readFile: () => '{"python":"/file/p.py","model":"/file/m.onnx"}',
  });
  assert.deepEqual(cfg.tts, { python: '/env/python.exe', model: '/env/model.onnx' });
  assert.deepEqual(cfg.stt, { python: '/env/stt.exe', modelRu: '/env/ru' });
});

test('tts and stt from json when env unset', () => {
  const files = new Map([
    [path.join(tmp, 'voice-local-tts.json'), '{"python":"/p/py.exe","model":"/p/voice.onnx"}'],
    [path.join(tmp, 'voice-local-stt.json'), '{"python":"/p/stt.exe","modelRu":"/p/ru","modelEn":"/p/en"}'],
  ]);
  const exists = (p) => [
    path.join(tmp, 'voice-local-tts.json'),
    path.join(tmp, 'voice-local-stt.json'),
    '/p/py.exe',
    '/p/voice.onnx',
    '/p/voice.onnx.json',
    '/p/stt.exe',
    path.join('/p/ru', 'am', 'final.mdl'),
    path.join('/p/en', 'am', 'final.mdl'),
  ].includes(p);
  const cfg = readLocalVoiceConfig({ tmpDir: tmp, env: {}, fileExists: exists, readFile: (p) => files.get(p) });
  assert.deepEqual(cfg.tts, { python: '/p/py.exe', model: '/p/voice.onnx' });
  assert.deepEqual(cfg.stt, { python: '/p/stt.exe', modelRu: '/p/ru', modelEn: '/p/en' });
});

test('missing files and broken json yield null without paths in logs', () => {
  const logs = [];
  const cfg = readLocalVoiceConfig({
    tmpDir: tmp,
    env: {},
    fileExists: (p) => p === path.join(tmp, 'voice-local-tts.json'),
    readFile: () => '{',
    log: (line) => logs.push(line),
  });
  assert.equal(cfg.tts, null);
  assert.equal(cfg.stt, null);
  assert.equal(logs.length, 1);
  assert.match(logs[0], /voice-local-tts\.json/);
  assert.doesNotMatch(logs[0], /[A-Z]:\\/);
});