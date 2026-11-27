import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { isVenvPython, readLocalVoiceConfig } from './voice-local-config.mjs';

const tmp = '/tmp/voice-fixture';
const linPy = '/opt/voice/venv/bin/python3';
const linCfg = '/opt/voice/venv/pyvenv.cfg';
const winPy = 'D:\\local-models\\vabes-cpu-pilot\\venv\\Scripts\\python.exe';
const winCfg = 'D:\\local-models\\vabes-cpu-pilot\\venv\\pyvenv.cfg';

function linExists(extra = []) {
  return (p) => [linPy, linCfg, ...extra].includes(p);
}

test('env variables win over files', () => {
  const sttPy = '/opt/stt/venv/bin/python3';
  const sttCfg = '/opt/stt/venv/pyvenv.cfg';
  const cfg = readLocalVoiceConfig({
    tmpDir: tmp,
    platform: 'linux',
    env: {
      VABES_PILOT_PYTHON: linPy,
      VABES_PILOT_MODEL: '/env/model.onnx',
      VABES_STT_PYTHON: sttPy,
      VABES_STT_MODEL_RU: '/env/ru',
    },
    fileExists: (p) =>
      [linPy, linCfg, sttPy, sttCfg, '/env/model.onnx', '/env/model.onnx.json', path.posix.join('/env/ru', 'am', 'final.mdl')].includes(p),
    readFile: () => '{"python":"/file/p.py","model":"/file/m.onnx"}',
  });
  assert.deepEqual(cfg.tts, { python: linPy, model: '/env/model.onnx' });
  assert.deepEqual(cfg.stt, { python: sttPy, modelRu: '/env/ru' });
});

test('tts and stt from json when env unset', () => {
  const py = '/opt/p/venv/bin/python3';
  const pyCfg = '/opt/p/venv/pyvenv.cfg';
  const ttsFile = path.posix.join(tmp, 'voice-local-tts.json');
  const sttFile = path.posix.join(tmp, 'voice-local-stt.json');
  const files = new Map([
    [ttsFile, `{"python":"${py}","model":"/p/voice.onnx"}`],
    [sttFile, `{"python":"${py}","modelRu":"/p/ru","modelEn":"/p/en"}`],
  ]);
  const exists = (p) =>
    [
      ttsFile,
      sttFile,
      py,
      pyCfg,
      '/p/voice.onnx',
      '/p/voice.onnx.json',
      path.posix.join('/p/ru', 'am', 'final.mdl'),
      path.posix.join('/p/en', 'am', 'final.mdl'),
    ].includes(p);
  const cfg = readLocalVoiceConfig({ tmpDir: tmp, platform: 'linux', env: {}, fileExists: exists, readFile: (p) => files.get(p) });
  assert.deepEqual(cfg.tts, { python: py, model: '/p/voice.onnx' });
  assert.deepEqual(cfg.stt, { python: py, modelRu: '/p/ru', modelEn: '/p/en' });
});

test('missing files and broken json yield null without paths in logs', () => {
  const logs = [];
  const cfg = readLocalVoiceConfig({
    tmpDir: tmp,
    env: {},
    platform: 'linux',
    fileExists: (p) => p === path.posix.join(tmp, 'voice-local-tts.json'),
    readFile: () => '{',
    log: (line) => logs.push(line),
  });
  assert.equal(cfg.tts, null);
  assert.equal(cfg.stt, null);
  assert.equal(logs.length, 1);
  assert.match(logs[0], /voice-local-tts\.json/);
  assert.doesNotMatch(logs[0], /[A-Z]:\\/);
});

test('isVenvPython accepts install-shaped paths', () => {
  const exists = (p) => p.toLowerCase() === winCfg.toLowerCase() || p === linCfg;
  assert.equal(isVenvPython(winPy, { fileExists: exists, platform: 'win32' }), true);
  assert.equal(isVenvPython('d:\\local-models\\vabes-cpu-pilot\\venv\\scripts\\PYTHON.EXE', { fileExists: exists, platform: 'win32' }), true);
  assert.equal(isVenvPython(linPy, { fileExists: exists, platform: 'linux' }), true);
  assert.equal(isVenvPython('/opt/voice/venv/bin/python', { fileExists: exists, platform: 'linux' }), true);
});

test('isVenvPython refuses bad paths', () => {
  const goodCfg = (p) => p.endsWith('pyvenv.cfg');
  assert.equal(isVenvPython('C:\\Windows\\System32\\cmd.exe', { fileExists: goodCfg, platform: 'win32' }), false);
  assert.equal(isVenvPython('C:\\Python312\\python.exe', { fileExists: goodCfg, platform: 'win32' }), false);
  assert.equal(isVenvPython(winPy, { fileExists: () => false, platform: 'win32' }), false);
  assert.equal(isVenvPython('D:\\venv\\Scripts\\pythonw.exe', { fileExists: goodCfg, platform: 'win32' }), false);
  assert.equal(isVenvPython('\\\\server\\share\\venv\\Scripts\\python.exe', { fileExists: goodCfg, platform: 'win32' }), false);
  assert.equal(isVenvPython('venv\\Scripts\\python.exe', { fileExists: goodCfg, platform: 'win32' }), false);
  assert.equal(
    isVenvPython('D:\\a\\..\\venv\\Scripts\\python.exe', { fileExists: goodCfg, platform: 'win32' }),
    false,
  );
  assert.equal(
    isVenvPython('/opt/../v/bin/python3', { fileExists: goodCfg, platform: 'linux' }),
    false,
  );
  assert.equal(
    isVenvPython('D:\\scratch\\venv\\Scripts\\python.exe', { fileExists: goodCfg, tmpDir: 'D:\\scratch', platform: 'win32' }),
    false,
  );
  assert.equal(
    isVenvPython('D:\\tmp\\v\\Scripts\\python.exe', { fileExists: goodCfg, tmpDir: 'D:\\tmp\\', platform: 'win32' }),
    false,
  );
  assert.equal(isVenvPython(123, { fileExists: goodCfg, platform: 'win32' }), false);
  assert.equal(isVenvPython(`${'x'.repeat(1025)}`, { fileExists: goodCfg, platform: 'linux' }), false);
  assert.equal(isVenvPython('a\u0000b', { fileExists: goodCfg, platform: 'linux' }), false);
});

test('readLocalVoiceConfig rejects non-venv python and bad models', () => {
  const logs = [];
  const log = (line) => logs.push(line);
  const cfg = readLocalVoiceConfig({
    tmpDir: tmp,
    platform: 'win32',
    env: { VABES_PILOT_PYTHON: 'C:\\Python312\\python.exe', VABES_PILOT_MODEL: 'C:\\m\\voice.onnx' },
    fileExists: (p) => p.endsWith('pyvenv.cfg') || p.endsWith('.onnx') || p.endsWith('.onnx.json'),
    log,
  });
  assert.equal(cfg.tts, null);
  assert.match(logs[0], /python of VABES_PILOT env is not a virtual environment/);
  assert.ok(logs.every((l) => !l.includes('Python312')));

  logs.length = 0;
  const cfg2 = readLocalVoiceConfig({
    tmpDir: tmp,
    platform: 'linux',
    env: { VABES_PILOT_PYTHON: linPy, VABES_PILOT_MODEL: '/m/voice.pt' },
    fileExists: (p) => p === linCfg,
    log,
  });
  assert.equal(cfg2.tts, null);
  assert.match(logs[0], /model path of VABES_PILOT env is not allowed/);
});

test('mutation: accepting cmd.exe name fails', () => {
  assert.equal(isVenvPython('D:\\venv\\Scripts\\cmd.exe', { fileExists: () => true, platform: 'win32' }), false);
});