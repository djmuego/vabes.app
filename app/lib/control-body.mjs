// /api/control request body: an explicit 413 message instead of a dropped connection.
// herdr-prompt carries up to 3000 text chars, which JSON escaping of newlines, quotes and backslashes can double;
// every other action keeps the old 4000-char cap.
export const CONTROL_BODY_MAX = 4000;
export const CONTROL_BODY_MAX_BY_ACTION = { 'herdr-prompt': 16000 };
const HARD_MAX = Math.max(CONTROL_BODY_MAX, ...Object.values(CONTROL_BODY_MAX_BY_ACTION));
const tooLarge = (max) => ({ status: 413, error: `Слишком большой запрос: больше ${max} знаков — сократи текст` });

// Resolves { body } or { status, error }; never rejects.
// shortcut: an over-limit upload is drained (not buffered) until it ends; the route is loopback-only behind the page token.
export function readControlBody(req) {
  return new Promise((resolve) => {
    let raw = '', over = false;
    req.setEncoding('utf8');
    req.on('data', (c) => { if (over) return; raw += c; if (raw.length > HARD_MAX) { over = true; raw = ''; } });
    req.on('error', (e) => resolve({ status: 400, error: e.message }));
    req.on('end', () => {
      if (over) return resolve(tooLarge(HARD_MAX));
      let body; try { body = JSON.parse(raw || '{}'); } catch (e) { return resolve({ status: 400, error: e.message }); }
      const max = Object.hasOwn(CONTROL_BODY_MAX_BY_ACTION, String(body?.action)) ? CONTROL_BODY_MAX_BY_ACTION[body.action] : CONTROL_BODY_MAX;
      resolve(raw.length > max ? tooLarge(max) : { body });
    });
  });
}
