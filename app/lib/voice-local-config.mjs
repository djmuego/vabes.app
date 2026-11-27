import path from 'node:path';

const win = (platform) => platform === 'win32';
const pathApi = (platform) => (win(platform) ? path.win32 : path.posix);

function isAllowedAbsoluteLocal(file, platform) {
  if (typeof file !== 'string' || file.length === 0 || file.length > 1024 || file.includes('\0')) {
    return false;
  }
  if (win(platform)) {
    if (file.startsWith('\\\\')) return false;
    if (!/^[A-Za-z]:[\\/]/.test(file)) return false;
    if (file.slice(2).includes(':')) return false;
  } else if (!file.startsWith('/')) {
    return false;
  }
  if (file.split(/[\\/]/).some((seg) => seg === '..')) return false;
  const p = pathApi(platform);
  const normalized = p.normalize(file);
  return p.isAbsolute(normalized);
}

function trimTrailSeps(s) {
  return s.replace(/[/\\]+$/, '');
}

function underTmp(normalized, tmpDir, platform) {
  if (!tmpDir) return false;
  const p = pathApi(platform);
  const normTmp = trimTrailSeps(p.normalize(tmpDir));
  if (win(platform)) {
    const low = normalized.toLowerCase();
    const lowTmp = normTmp.toLowerCase();
    const sep = p.sep;
    return low === lowTmp || low.startsWith(`${lowTmp}${sep}`);
  }
  const rel = p.relative(normTmp, normalized);
  return rel !== '' && !rel.startsWith('..') && !p.isAbsolute(rel);
}

/** True only when `file` is the interpreter of a venv outside `tmpDir`. */
export function isVenvPython(file, { fileExists = () => false, tmpDir, platform = process.platform } = {}) {
  if (!isAllowedAbsoluteLocal(file, platform)) return false;
  const p = pathApi(platform);
  const normalized = p.normalize(file);
  const base = p.basename(normalized);
  if (win(platform)) {
    if (base.toLowerCase() !== 'python.exe') return false;
  } else if (base !== 'python' && base !== 'python3') {
    return false;
  }
  const binDir = p.dirname(normalized);
  const binName = p.basename(binDir);
  if (win(platform)) {
    if (binName.toLowerCase() !== 'scripts') return false;
  } else if (binName !== 'bin') {
    return false;
  }
  const venvRoot = p.dirname(binDir);
  if (!fileExists(p.join(venvRoot, 'pyvenv.cfg'))) return false;
  if (underTmp(normalized, tmpDir, platform)) return false;
  return true;
}

function isAllowedModelPath(model, platform, { speech = false } = {}) {
  if (!isAllowedAbsoluteLocal(model, platform)) return false;
  if (speech && !model.toLowerCase().endsWith('.onnx')) return false;
  return true;
}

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

function validTts(python, model, fileExists, ctx) {
  const { tmpDir, platform, log } = ctx;
  if (!python || !model) return null;
  if (!isVenvPython(python, { fileExists, tmpDir, platform })) {
    log?.(`voice config: python of ${ctx.source} is not a virtual environment`);
    return 'reject';
  }
  if (!isAllowedModelPath(model, platform, { speech: true })) {
    log?.(`voice config: model path of ${ctx.source} is not allowed`);
    return 'reject';
  }
  if (!fileExists(python) || !fileExists(model)) return null;
  const sidecar = `${model}.json`;
  if (!fileExists(sidecar)) return null;
  return { python, model };
}

function validStt(python, modelRu, modelEn, fileExists, ctx) {
  const { tmpDir, platform, log } = ctx;
  const p = pathApi(platform);
  if (!python || !modelRu) return null;
  if (!isVenvPython(python, { fileExists, tmpDir, platform })) {
    log?.(`voice config: python of ${ctx.source} is not a virtual environment`);
    return 'reject';
  }
  if (!isAllowedModelPath(modelRu, platform)) {
    log?.(`voice config: model path of ${ctx.source} is not allowed`);
    return 'reject';
  }
  if (modelEn && !isAllowedModelPath(modelEn, platform)) {
    log?.(`voice config: model path of ${ctx.source} is not allowed`);
    return 'reject';
  }
  if (!fileExists(python)) return null;
  if (!fileExists(p.join(modelRu, 'am', 'final.mdl'))) return null;
  if (modelEn && !fileExists(p.join(modelEn, 'am', 'final.mdl'))) return null;
  return { python, modelRu, ...(modelEn ? { modelEn } : {}) };
}

/** Resolves machine-local Piper and Vosk paths from env or tmp JSON; never exposes paths publicly. */
export function readLocalVoiceConfig({
  tmpDir,
  env = {},
  fileExists = () => false,
  readFile = () => '',
  log,
  platform = process.platform,
} = {}) {
  const p = pathApi(platform);
  const baseCtx = { tmpDir, platform, log };
  let tts = null;
  if (env.VABES_PILOT_PYTHON && env.VABES_PILOT_MODEL) {
    const raw = validTts(env.VABES_PILOT_PYTHON, env.VABES_PILOT_MODEL, fileExists, { ...baseCtx, source: 'VABES_PILOT env' });
    tts = raw === 'reject' ? null : raw;
    if (!tts && raw !== 'reject') log?.('voice config: invalid VABES_PILOT env');
  } else {
    const file = p.join(tmpDir, 'voice-local-tts.json');
    if (fileExists(file)) {
      const body = parseJsonObject(readFile(file), 'voice-local-tts.json', log);
      if (body) {
        const raw = validTts(body.python, body.model, fileExists, { ...baseCtx, source: 'voice-local-tts.json' });
        tts = raw === 'reject' ? null : raw;
      }
      if (body && !tts) log?.('voice config: invalid voice-local-tts.json');
    }
  }

  let stt = null;
  if (env.VABES_STT_PYTHON && env.VABES_STT_MODEL_RU) {
    const raw = validStt(env.VABES_STT_PYTHON, env.VABES_STT_MODEL_RU, env.VABES_STT_MODEL_EN, fileExists, {
      ...baseCtx,
      source: 'VABES_STT env',
    });
    stt = raw === 'reject' ? null : raw;
    if (!stt && raw !== 'reject') log?.('voice config: invalid VABES_STT env');
  } else {
    const file = p.join(tmpDir, 'voice-local-stt.json');
    if (fileExists(file)) {
      const body = parseJsonObject(readFile(file), 'voice-local-stt.json', log);
      if (body) {
        const raw = validStt(body.python, body.modelRu, body.modelEn, fileExists, { ...baseCtx, source: 'voice-local-stt.json' });
        stt = raw === 'reject' ? null : raw;
      }
      if (body && !stt) log?.('voice config: invalid voice-local-stt.json');
    }
  }

  return { tts, stt };
}