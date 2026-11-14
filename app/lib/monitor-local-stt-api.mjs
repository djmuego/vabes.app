import { randomUUID } from 'node:crypto';
import { chatRequestAuthorized } from './monitor-chat-api.mjs';
import { createLocalSttSession } from './chats-local-stt.mjs';

const MAX_BODY = 96_000;
const IDLE_MS = 120_000;

function sendJson(res, body, status = 200) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  let size = 0;
  const parts = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Error('body-too-large');
    parts.push(chunk);
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}

/** Private loopback API for PCM16/16 kHz audio; one Vosk process per live tab. */
export function createLocalSttApi({
  token,
  pythonPath = process.env.VABES_STT_PYTHON || 'python',
  modelPaths = { ru: process.env.VABES_STT_MODEL_RU, en: process.env.VABES_STT_MODEL_EN },
  createSession = createLocalSttSession,
  makeId = randomUUID,
  now = Date.now,
} = {}) {
  const sessions = new Map();
  let starting = 0;
  const sweep = setInterval(() => {
    for (const [id, session] of sessions) {
      if (now() - session.touched > IDLE_MS) {
        session.worker.dispose();
        sessions.delete(id);
      }
    }
  }, 30_000);
  sweep.unref?.();

  async function handle(req, res) {
    if (req.method !== 'POST') return sendJson(res, { ok: false, error: 'method-not-allowed' }, 405);
    if (!chatRequestAuthorized(req, token)) return sendJson(res, { ok: false, error: 'forbidden' }, 403);
    let body;
    try { body = await readBody(req); }
    catch { return sendJson(res, { ok: false, error: 'invalid-body' }, 400); }
    if (!body || typeof body !== 'object') return sendJson(res, { ok: false, error: 'invalid-body' }, 400);

    if (body.op === 'start') {
      const language = body.language === 'en' ? 'en' : 'ru';
      const modelPath = modelPaths?.[language];
      if (!modelPath) return sendJson(res, { ok: false, error: 'local-stt-unconfigured' }, 503);
      if (sessions.size + starting >= 2) return sendJson(res, { ok: false, error: 'local-stt-busy' }, 429);
      starting += 1;
      const id = makeId();
      const events = [];
      let resolveReady;
      const ready = new Promise((resolve) => { resolveReady = resolve; });
      let worker;
      try {
        worker = createSession({ pythonPath, modelPath, onEvent(event) {
          if (event?.type === 'ready') resolveReady(true);
          if (event?.type === 'error' || event?.type === 'exit') resolveReady(false);
          if (event && ['partial', 'final', 'error', 'exit'].includes(event.type)) {
            const item = { type: event.type, ...(event.text ? { text: String(event.text).slice(0, 512) } : {}), ...(event.code ? { code: event.code } : {}) };
            if (item.type === 'partial' && events.at(-1)?.type === 'partial') events[events.length - 1] = item;
            else events.push(item);
            if (events.length > 32) events.splice(0, events.length - 32);
          }
        } });
      } catch {
        starting -= 1;
        return sendJson(res, { ok: false, error: 'worker-start-failed' }, 503);
      }
      const timer = setTimeout(() => resolveReady(false), 10_000);
      const started = await ready;
      clearTimeout(timer);
      starting -= 1;
      if (!started) {
        worker.dispose();
        return sendJson(res, { ok: false, error: events.find((event) => event.type === 'error')?.code || 'worker-not-ready' }, 503);
      }
      sessions.set(id, { worker, events, touched: now() });
      return sendJson(res, { ok: true, sessionId: id, format: 'pcm16le', sampleRate: 16000 });
    }

    const session = typeof body.sessionId === 'string' ? sessions.get(body.sessionId) : null;
    if (!session) return sendJson(res, { ok: false, error: 'session-not-found' }, 404);
    session.touched = now();
    if (body.op === 'stop') {
      session.worker.dispose();
      sessions.delete(body.sessionId);
      return sendJson(res, { ok: true });
    }
    if (body.op === 'chunk') {
      if (typeof body.pcm !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.pcm) || body.pcm.length > 86_000) {
        return sendJson(res, { ok: false, error: 'invalid-pcm' }, 400);
      }
      const result = session.worker.sendPcm(Buffer.from(body.pcm, 'base64'));
      if (!result.ok) return sendJson(res, result, 400);
    } else if (body.op !== 'poll') {
      return sendJson(res, { ok: false, error: 'invalid-operation' }, 400);
    }
    const events = session.events.splice(0, 32);
    if (events.some((event) => event.type === 'exit')) {
      session.worker.dispose();
      sessions.delete(body.sessionId);
    }
    return sendJson(res, { ok: true, events });
  }

  return {
    handle,
    close() {
      clearInterval(sweep);
      for (const session of sessions.values()) session.worker.dispose();
      sessions.clear();
    },
  };
}
