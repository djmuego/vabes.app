/* Browser conversation client (AUD-08 scope 1). Fetch + stream reader; no inline store in index.html. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.VabesChatsConvClient = Object.freeze(api);
})(typeof globalThis !== 'undefined' ? globalThis : null, () => {
  const DEFAULT_BACKOFF = [500, 1000, 2000, 4000, 8000, 16000];

  function parseSseMessages(chunk, carry) {
    const buf = (carry || '') + chunk;
    const events = [];
    const parts = buf.split('\n\n');
    const rest = parts.pop() || '';
    for (const part of parts) {
      const lines = part.split('\n').map((l) => l.trimEnd());
      const dataLines = lines.filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim());
      if (!dataLines.length) continue;
      const payload = dataLines.join('\n');
      if (!payload) continue;
      try {
        events.push(JSON.parse(payload));
      } catch {
        /* ignore malformed sse payload */
      }
    }
    return { events, carry: rest };
  }

  function createConversationStore() {
    /** @type {Map<string, { busy: boolean, phase: string|null, lastSeq: number, unread: boolean }>} */
    const byId = new Map();
    const listeners = new Set();

    function snapshot(conversationId) {
      const row = byId.get(conversationId);
      return row ? { ...row } : { busy: false, phase: null, lastSeq: 0, unread: false };
    }

    function notify(conversationId) {
      const view = snapshot(conversationId);
      for (const fn of listeners) {
        try {
          fn(conversationId, view);
        } catch {
          /* listener */
        }
      }
    }

    function applyEvent(conversationId, evt, { activeConversationId } = {}) {
      if (!conversationId) return false;
      let row = byId.get(conversationId);
      if (!row) {
        row = { busy: false, phase: null, lastSeq: 0, unread: false };
        byId.set(conversationId, row);
      }

      const seq = Number(evt?.seq);
      if (Number.isFinite(seq) && seq > 0) {
        if (seq <= row.lastSeq) return false;
        if (seq !== row.lastSeq + 1) return false;
        row.lastSeq = seq;
      }

      const type = String(evt?.type || '');
      if (type === 'job.started') {
        row.busy = true;
        row.phase = evt?.phase || 'running';
      } else if (type === 'job.status' && evt?.phase) {
        row.phase = String(evt.phase);
      } else if (type === 'job.finished' || type === 'job.failed' || type === 'job.interrupted') {
        row.busy = false;
        row.phase = null;
      } else if (type === 'user.message' && conversationId !== activeConversationId) {
        row.unread = true;
      } else if (type === 'assistant.message' || type === 'job.finished') {
        if (conversationId !== activeConversationId) row.unread = true;
      }

      notify(conversationId);
      return true;
    }

    function setActive(conversationId) {
      if (!conversationId) return;
      const row = byId.get(conversationId);
      if (row) {
        row.unread = false;
        notify(conversationId);
      }
    }

    return { applyEvent, snapshot, setActive, subscribeStore: (fn) => listeners.add(fn) };
  }

  /**
   * @param {{ fetch?: typeof fetch, getToken?: () => string, origin?: string, backoffMs?: number[] }} opts
   */
  function createChatsConvClient(opts = {}) {
    const fetchFn = opts.fetch || globalThis.fetch;
    if (typeof fetchFn !== 'function') throw new Error('fetch-unavailable');
    const getToken = opts.getToken || (() => '');
    const origin = String(opts.origin || 'http://127.0.0.1:7090').replace(/\/$/, '');
    const backoffMs = Array.isArray(opts.backoffMs) ? opts.backoffMs : DEFAULT_BACKOFF;
    const store = createConversationStore();
    /** @type {Map<string, { stopped: boolean, carry: string, attempt: number, lastAfter: number }>} */
    const streams = new Map();

    function authHeaders() {
      const headers = { accept: 'application/json' };
      const token = String(getToken() || '').trim();
      if (token) headers['x-vabes-page-token'] = token;
      return headers;
    }

    async function send(body) {
      const res = await fetchFn(`${origin}/api/conv/send`, {
        method: 'POST',
        headers: { ...authHeaders(), 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.ok === false) {
        throw Object.assign(new Error(String(json.error || res.status)), { status: res.status, body: json });
      }
      return json;
    }

    async function cancel(body) {
      const res = await fetchFn(`${origin}/api/conv/cancel`, {
        method: 'POST',
        headers: { ...authHeaders(), 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      return res.json().catch(() => ({}));
    }

    async function history(query) {
      const url = new URL(`${origin}/api/conv/history`);
      for (const [key, val] of Object.entries(query || {})) {
        if (val !== undefined && val !== null) url.searchParams.set(key, String(val));
      }
      const res = await fetchFn(url, { headers: authHeaders() });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.ok === false) throw Object.assign(new Error(String(json.error || res.status)), { status: res.status });
      return json;
    }

    function sleep(ms) {
      return new Promise((resolve) => {
        setTimeout(resolve, ms);
      });
    }

    async function pumpStream(key, conversationId, after, onEvent) {
      const state = streams.get(key);
      if (!state || state.stopped) return;
      const url = new URL(`${origin}/api/conv/events`);
      url.searchParams.set('conversationId', conversationId);
      url.searchParams.set('project', state.project);
      url.searchParams.set('after', String(after));
      let res;
      try {
        res = await fetchFn(url, { headers: { ...authHeaders(), accept: 'text/event-stream' } });
      } catch {
        res = null;
      }
      if (!res || !res.ok || !res.body) {
        const wait = backoffMs[Math.min(state.attempt, backoffMs.length - 1)];
        state.attempt += 1;
        await sleep(wait);
        if (!state.stopped) return pumpStream(key, conversationId, state.lastAfter, onEvent);
        return;
      }
      state.attempt = 0;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          const parsed = parseSseMessages(decoder.decode(value, { stream: true }), state.carry);
          state.carry = parsed.carry;
          for (const evt of parsed.events) {
            store.applyEvent(conversationId, evt, { activeConversationId: state.activeConversationId });
            if (Number(evt?.seq) > state.lastAfter) state.lastAfter = Number(evt.seq);
            onEvent(evt);
          }
        }
      } catch {
        /* stream reset */
      }
      const wait = backoffMs[Math.min(state.attempt, backoffMs.length - 1)];
      state.attempt += 1;
      await sleep(wait);
      if (!state.stopped) return pumpStream(key, conversationId, state.lastAfter, onEvent);
    }

    function subscribe({ project, conversationId, after = 0, activeConversationId, onEvent }) {
      const key = `${project}::${conversationId}`;
      const prev = streams.get(key);
      if (prev) prev.stopped = true;
      const state = {
        project,
        stopped: false,
        carry: '',
        attempt: 0,
        lastAfter: Number(after) || 0,
        activeConversationId: activeConversationId || conversationId,
      };
      streams.set(key, state);
      void pumpStream(key, conversationId, state.lastAfter, onEvent || (() => {}));
      return () => {
        state.stopped = true;
        streams.delete(key);
      };
    }

    return {
      send,
      cancel,
      history,
      subscribe,
      store,
      _parseSseMessages: parseSseMessages,
    };
  }

  return { createChatsConvClient, createConversationStore, parseSseMessages };
});