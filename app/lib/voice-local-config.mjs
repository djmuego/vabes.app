import path from 'node:path';

function parseJsonObject(text, label, log) {
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      log?.(`voice config: invalid ${label}`);
      return null;
    }
    return value;
  } catch {
    log?.(`voice config: unreadable ${label}`);
    return null;
  }
}

function validTts(python, model, fileExists) {
  if (!python || !model) return null;
  if (!fileExists(python) || !fileExists(model)) return null;
  const sidecar = `${model}.json`;
  if (!fileExists(sidecar)) return null;
  return { python, model };
}

function validStt(python, modelRu, modelEn, fileExists) {
  if (!python || !modelRu) return null;
  if (!fileExists(python)) return null;
  if (!fileExists(path.join(modelRu, 'am', 'final.mdl'))) return null;
  if (modelEn && !fileExists(path.join(modelEn, 'am', 'final.mdl'))) return null;
  return { python, modelRu, ...(modelEn ? { modelEn } : {}) };
}

/** Resolves machine-local Piper and Vosk paths from env or tmp JSON; never exposes paths publicly. */
export function readLocalVoiceConfig({
  tmpDir,
  env = {},
  fileExists = () => false,
  readFile = () => '',
  log,
} = {}) {
  let tts = null;
  if (env.VABES_PILOT_PYTHON && env.VABES_PILOT_MODEL) {
    tts = validTts(env.VABES_PILOT_PYTHON, env.VABES_PILOT_MODEL, fileExists);
    if (!tts) log?.('voice config: invalid VABES_PILOT env');
  } else {
    const file = path.join(tmpDir, 'voice-local-tts.json');
    if (fileExists(file)) {
      const body = parseJsonObject(readFile(file), 'voice-local-tts.json', log);
      if (body) tts = validTts(body.python, body.model, fileExists);
      if (body && !tts) log?.('voice config: invalid voice-local-tts.json');
    }
  }

  let stt = null;
  if (env.VABES_STT_PYTHON && env.VABES_STT_MODEL_RU) {
    stt = validStt(env.VABES_STT_PYTHON, env.VABES_STT_MODEL_RU, env.VABES_STT_MODEL_EN, fileExists);
    if (!stt) log?.('voice config: invalid VABES_STT env');
  } else {
    const file = path.join(tmpDir, 'voice-local-stt.json');
    if (fileExists(file)) {
      const body = parseJsonObject(readFile(file), 'voice-local-stt.json', log);
      if (body) stt = validStt(body.python, body.modelRu, body.modelEn, fileExists);
      if (body && !stt) log?.('voice config: invalid voice-local-stt.json');
    }
  }

  return { tts, stt };
}